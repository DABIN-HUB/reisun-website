import { z } from 'astro/zod';
import { checkDetailLink, SHOP_URL } from './links.ts';

const id = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(80);
const text = z.string().trim().min(1).max(1200);
const uniqueIds = z.array(id).refine((values) => new Set(values).size === values.length, 'duplicate ID');
export const timestamp = z.iso.datetime({ offset: true }).refine((value) => Number.isFinite(Date.parse(value)));
const https = z.url({ protocol: /^https$/ });
const amount = z.number().int().positive().max(100_000_000).nullable();
const currency = z.enum(['CNY', 'USD', 'PHP']);
const stock = z.enum(['in_stock', 'out', 'unknown']);
const region = z.enum(['PH', 'US', 'OTHER', 'UNKNOWN']);
const qualification = z.enum(['new', 'expired', 'active', 'discount', 'unknown']);

export const catalogSchema = z.strictObject({
  categories: z.array(
    z.strictObject({
      id,
      slug: id,
      label: text,
      dimension: z.enum(['region', 'tier']),
      value: text,
      sort: z.number().int().nonnegative(),
      enabled: z.boolean(),
      description: text,
    })
  ),
  products: z.array(
    z.strictObject({
      id,
      slug: id,
      provider: text,
      name: text,
      categoryIds: uniqueIds,
      summary: text,
      status: z.enum(['draft', 'reviewed', 'paused', 'retired']),
      updatedAt: timestamp,
    })
  ),
  plans: z.array(
    z.strictObject({
      id,
      productId: id,
      tier: text,
      region,
      termMonths: z.number().int().min(1).max(60),
      eligibility: z.array(qualification).min(1),
      delivery: text,
      restrictions: text,
      support: text,
    })
  ),
  sources: z.array(
    z.strictObject({
      id,
      kind: z.literal('16688'),
      displayName: text,
      sourceUrl: https,
      verifiedAt: timestamp,
      saleApproved: z.boolean(),
    })
  ),
  offers: z.array(
    z.strictObject({
      id,
      planId: id,
      sourceId: id,
      externalItemId: z
        .string()
        .regex(/^G[0-9]{6,14}$/)
        .nullable(),
      purchaseUrl: https.nullable(),
      priceMinor: amount,
      currency,
      feeBasis: z.enum(['total', 'excludes_fees', 'unknown']),
      stock,
      observedAt: timestamp,
      expiresAt: timestamp.nullable(),
      state: z.enum(['candidate', 'approved', 'expired', 'paused', 'retired']),
      reviewedAt: timestamp.nullable(),
    })
  ),
  observations: z.array(
    z.strictObject({
      offerId: id,
      observationId: id,
      observedAt: timestamp,
      priceMinor: amount,
      currency,
      stock,
      evidenceRef: id,
      correctionReason: text.optional(),
    })
  ),
});

export const guideSchema = z.strictObject({
  slug: id,
  title: text,
  summary: text,
  relatedProductIds: uniqueIds,
  sources: z.array(z.strictObject({ title: text, url: https, checkedAt: timestamp })).min(1),
  publishedAt: timestamp,
  updatedAt: timestamp,
  draft: z.boolean(),
  reviewed: z.boolean(),
});
export type Catalog = z.infer<typeof catalogSchema>;
export type GuideMeta = z.infer<typeof guideSchema>;
export type Plan = Catalog['plans'][number];
export type Offer = Catalog['offers'][number];
export type Product = Catalog['products'][number];
export type Qualification = z.infer<typeof qualification>;
export type Region = z.infer<typeof region>;
export type Category = Catalog['categories'][number];
export type Observation = Catalog['observations'][number];

export function validateCatalog(input: unknown, now: Date, filename = 'src/data/catalog/catalog.json'): Catalog {
  const parsed = catalogSchema.safeParse(input);
  if (!parsed.success)
    throw new Error(
      parsed.error.issues.map((issue) => `${filename}:${issue.path.join('.')}: ${issue.message}`).join('\n')
    );
  if (!Number.isFinite(+now)) throw new Error('Invalid catalog build time');
  const c = parsed.data;
  const fail = (kind: string, key: string, reason: string): never => {
    throw new Error(`${filename}:${kind}:${key}: ${reason}`);
  };
  for (const kind of ['categories', 'products', 'plans', 'sources', 'offers'] as const) {
    const ids = new Set();
    const slugs = new Set();
    for (const row of c[kind]) {
      if (ids.has(row.id)) fail(kind, row.id, 'duplicate ID');
      ids.add(row.id);
      if ('slug' in row) {
        if (slugs.has(row.slug)) fail(kind, row.id, 'duplicate slug');
        slugs.add(row.slug);
      }
    }
  }
  const categories = new Map(c.categories.map((v) => [v.id, v]));
  const products = new Set(c.products.map((v) => v.id));
  const plans = new Set(c.plans.map((v) => v.id));
  const sources = new Map(c.sources.map((v) => [v.id, v]));
  const offers = new Map(c.offers.map((v) => [v.id, v]));
  for (const row of c.categories)
    if (row.dimension === 'region' && !region.safeParse(row.value).success)
      fail('categories', row.id, 'invalid region');
  for (const row of c.products) {
    if (+new Date(row.updatedAt) > +now) fail('products', row.id, 'future updatedAt');
    if (row.categoryIds.some((v) => !categories.has(v))) fail('products', row.id, 'unknown category');
  }
  for (const row of c.plans) {
    if (!products.has(row.productId)) fail('plans', row.id, 'unknown product');
    if (
      new Set(row.eligibility).size !== row.eligibility.length ||
      (row.eligibility.includes('unknown') && row.eligibility.length !== 1)
    )
      fail('plans', row.id, 'ambiguous eligibility');
  }
  for (const row of c.sources) {
    if (Date.parse(row.verifiedAt) > +now) fail('sources', row.id, 'future verification');
    if (row.sourceUrl !== SHOP_URL) fail('sources', row.id, 'unverified shop URL');
  }
  for (const row of c.offers) {
    const { observedAt, expiresAt, reviewedAt } = row;
    const source = sources.get(row.sourceId);
    if (!plans.has(row.planId) || !source) fail('offers', row.id, 'unknown plan or source');
    if (row.purchaseUrl && !checkDetailLink(source?.sourceUrl ?? '', row.purchaseUrl, row.externalItemId))
      fail('offers', row.id, 'unverified detail URL');
    if (Date.parse(observedAt) > +now || (reviewedAt && Date.parse(reviewedAt) > +now))
      fail('offers', row.id, 'future observation/review');
    if (
      (expiresAt && Date.parse(expiresAt) <= Date.parse(observedAt)) ||
      (reviewedAt && Date.parse(reviewedAt) < Date.parse(observedAt))
    )
      fail('offers', row.id, 'invalid time ordering');
    if (
      row.state === 'approved' &&
      (!source?.saleApproved ||
        !reviewedAt ||
        Date.parse(reviewedAt) < Date.parse(source.verifiedAt) ||
        !expiresAt ||
        Date.parse(expiresAt) <= Date.parse(reviewedAt))
    )
      fail('offers', row.id, 'approval lacks verified source or valid review');
  }
  const seen = new Set<string>();
  for (const row of c.observations) {
    const key = `${row.offerId}/${row.observationId}`;
    if (seen.has(key)) fail('observations', key, 'duplicate observation');
    seen.add(key);
    if (Date.parse(row.observedAt) > +now) fail('observations', key, 'future observation');
    if (offers.get(row.offerId)?.currency !== row.currency)
      fail('observations', key, 'unknown offer or mismatched currency');
  }
  return c;
}
