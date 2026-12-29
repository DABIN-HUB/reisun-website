import { readFileSync } from 'node:fs';
import { z } from 'astro/zod';
import snapshot from '../../data/catalog/storefront-sales.json' with { type: 'json' };
import { SHOP_URL } from './links.ts';
import { timestamp } from './schema.ts';
import { shopItemId } from './shop-snapshot.ts';
import { shopItems, tierLabels, type Tier } from './shop-view.ts';

const label = z.string().trim().min(1).max(180);
const positiveInt = z.number().int().positive().max(100_000_000);
const tier = z.enum(Object.keys(tierLabels) as [Tier, ...Tier[]]);
const saleRow = z.strictObject({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  tier,
  region: label,
  months: z.number().int().min(1).max(36).nullable(),
  points: positiveInt.nullable(),
  variant: label.optional(),
  delivery: label,
  eligibility: z.enum(['standard', 'new', 'expired', 'active', 'discount', 'paid']),
  condition: label,
  priceMinor: positiveInt.nullable(),
  availability: z.enum(['IN_STOCK', 'OUT_OF_STOCK', 'DISCONTINUED', 'UNKNOWN']),
  legacyIds: z.array(shopItemId).max(3),
});

const checkedAt = z.strictObject({
  source: z.literal(SHOP_URL),
  observedAt: timestamp,
  validUntil: timestamp,
});
const catalogue = checkedAt
  .extend({ items: z.array(saleRow).max(500) })
  .parse(process.env.REISUN_QUOTES ? JSON.parse(readFileSync(process.env.REISUN_QUOTES, 'utf8')) : snapshot);
const legacyIds = catalogue.items.flatMap((item) => item.legacyIds);
const historicalTiers = new Map(shopItems.map(({ id, tier }) => [id, tier]));
if (
  new Set(catalogue.items.map(({ id }) => id)).size !== catalogue.items.length ||
  new Set(legacyIds).size !== legacyIds.length ||
  catalogue.items.some(({ tier, legacyIds }) => legacyIds.some((id) => historicalTiers.get(id) !== tier)) ||
  Date.parse(catalogue.validUntil) <= Date.parse(catalogue.observedAt)
) {
  throw new Error('Invalid storefront snapshot identity or observation window');
}

const topicByTier: Partial<Record<Tier, string>> = {
  plus: 'chatgpt-plus',
  pro100: 'chatgpt-pro-100',
  pro200: 'chatgpt-pro-200',
  pro500: 'chatgpt-pro-500',
  go: 'chatgpt-go',
  codex: 'codex-credits',
  'gemini-pro': 'gemini-pro',
  'gemini-ultra': 'gemini-ultra',
};

type SaleRow = z.infer<typeof saleRow>;
type Observation = z.infer<typeof checkedAt>;
export type SaleItem = Omit<SaleRow, 'priceMinor'> &
  Observation & {
    readonly priceMinor: number;
    readonly title: string;
    readonly detailHref: string;
  };

/** Publication rejects future readings, expired snapshots and incomplete sale records. */
export function selectSales(rows: readonly SaleRow[], observation: Observation, at: Date): SaleItem[] {
  const when = +at;
  const observed = Date.parse(observation.observedAt);
  const expires = Date.parse(observation.validUntil);
  if (
    observation.source !== SHOP_URL ||
    !Number.isFinite(when) ||
    !Number.isFinite(observed) ||
    !Number.isFinite(expires) ||
    when < observed ||
    when >= expires
  ) {
    return [];
  }
  return rows.flatMap((row) => {
    if (
      !row.priceMinor ||
      !Number.isSafeInteger(row.priceMinor) ||
      row.priceMinor < 1 ||
      row.availability !== 'IN_STOCK' ||
      (row.months === null) === (row.points === null) ||
      (row.tier === 'codex') !== (row.points !== null) ||
      (row.eligibility === 'paid') !== (row.points !== null)
    ) {
      return [];
    }
    const slug = topicByTier[row.tier];
    return [
      {
        ...row,
        ...observation,
        priceMinor: row.priceMinor,
        title: [tierLabels[row.tier], row.variant].filter(Boolean).join(' · '),
        detailHref: `${slug ? `/ai/${slug}` : '/ai/products'}#sale-${row.id}`,
      },
    ];
  });
}

export function saleCatalog(at: Date, { preview = false }: { preview?: boolean } = {}): SaleItem[] {
  if (process.env.REISUN_SHELL === '1') return [];
  const { items, ...observation } = catalogue;
  const sales = selectSales(items, observation, at);
  // An explicit public/production SITE_ENV overrides even an accidentally supplied preview flag.
  if (!preview || import.meta.env?.MODE !== 'preview' || process.env.SITE_ENV === 'production') return sales;
  return sales.map((item) => (item.id === 'plus-ph-account' ? { ...item, priceMinor: 11000 } : item));
}

const comparableUnit = ({ tier, months, points, variant, eligibility }: SaleItem) =>
  [tier, months, points, variant ?? '', eligibility].join('|');

/** Keep the original order of distinct models, terms and account requirements. */
export function directoryOrder(items: readonly SaleItem[]): SaleItem[] {
  return Array.from(Map.groupBy(items, comparableUnit).values()).flatMap((group) =>
    group.sort((a, b) => a.priceMinor - b.priceMinor)
  );
}

/** Callers select the region/eligibility scope first; different terms cannot form a single minimum. */
export function lowestSale(items: readonly SaleItem[]): SaleItem | undefined {
  const first = items[0];
  if (!first || !items.every((item) => comparableUnit(item) === comparableUnit(first))) return undefined;
  return items.reduce((lowest, item) => (item.priceMinor < lowest.priceMinor ? item : lowest), first);
}

export function topicSales<T extends SaleRow>(slug: string, items: readonly T[]): T[] {
  if (slug === 'chatgpt-price')
    return items.filter((item) => ['plus', 'pro100', 'pro200', 'pro500', 'go'].includes(item.tier));
  if (slug === 'chatgpt-plus-ph' || slug === 'chatgpt-plus-us') {
    const region = slug === 'chatgpt-plus-ph' ? '菲律宾' : '美国';
    return items.filter((item) => item.tier === 'plus' && item.region === region && item.eligibility !== 'active');
  }
  if (slug === 'chatgpt-plus-renew') {
    return items.filter((item) => item.tier === 'plus' && ['expired', 'active'].includes(item.eligibility));
  }
  return items.filter(({ tier }) => topicByTier[tier] === slug);
}

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'CNY',
  currencyDisplay: 'narrowSymbol',
});
export const salePrice = (minor: number) => currency.format(minor / 100);
export const saleWindow = { start: catalogue.observedAt, end: catalogue.validUntil };
export const productHref = (item: SaleItem) =>
  item.detailHref.startsWith('/ai/products#') ? item.detailHref : item.detailHref.split('#')[0];

/** Preserve bookmarked sale anchors without displaying stale amounts or purchase actions. */
export function formerSales(items: readonly SaleItem[], slug?: string) {
  const ids = new Set(items.map((i) => i.id));
  const scope = slug ? topicSales(slug, catalogue.items) : catalogue.items;
  return scope
    .filter((i) => !ids.has(i.id))
    .map((i) => ({ ...i, title: [tierLabels[i.tier], i.variant].filter(Boolean).join(' · ') }));
}
