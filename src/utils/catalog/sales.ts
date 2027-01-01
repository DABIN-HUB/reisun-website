import { z } from 'astro/zod';
import options from '../../data/catalog/storefront-options.json' with { type: 'json' };
import { startingPrice, type ModelId } from '../../data/catalog/starting-prices.ts';
import { SHOP_URL } from './links.ts';
import { tierLabels, type Tier } from './tiers.ts';

const shopItemId = z.string().regex(/^sc-[0-9]{2,}$/);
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
  legacyIds: z.array(shopItemId).max(3),
});
const catalogue = z.array(saleRow).min(1).max(500).parse(options);
const legacyIds = catalogue.flatMap((row) => row.legacyIds);
if (new Set(catalogue.map((row) => row.id)).size !== catalogue.length || new Set(legacyIds).size !== legacyIds.length) {
  throw new Error('Duplicate storefront option or legacy anchor');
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
export type SaleItem = SaleRow & {
  readonly modelId: ModelId;
  readonly source: typeof SHOP_URL;
  readonly priceMinor: number;
  readonly title: string;
  readonly detailHref: string;
};

/** Only the model determines its reference price. Regions describe eligibility, never discounts. */
export function optionPrice(row: SaleRow) {
  if (row.tier === 'codex') {
    if (
      row.months !== null ||
      !row.points ||
      row.eligibility !== 'paid' ||
      !new RegExp(`^codex-${row.points}(?:-|$)`).test(row.id)
    )
      return undefined;
    return startingPrice(`codex-${row.points}`);
  }
  if (row.months !== 1 || row.points !== null || row.eligibility === 'paid') return undefined;
  if (row.tier === 'gemini-ultra') return startingPrice(row.id);
  return row.variant ? undefined : startingPrice(row.tier);
}

export function saleCatalog(): SaleItem[] {
  return catalogue.flatMap((row): SaleItem[] => {
    const price = optionPrice(row);
    if (!price) return [];
    const slug = topicByTier[row.tier];
    return [
      {
        ...row,
        ...price,
        source: SHOP_URL,
        title: [tierLabels[row.tier], row.variant].filter(Boolean).join(' · '),
        detailHref: `${slug ? `/ai/${slug}` : '/ai/products'}#sale-${row.id}`,
      },
    ];
  });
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
export const saleAmount = (minor: number) => currency.format(minor / 100).replace(/\.00$/, '');
export const salePrice = (minor: number) => `${saleAmount(minor)} 起`;
export const productHref = (item: SaleItem) =>
  item.detailHref.startsWith('/ai/products#') ? item.detailHref : item.detailHref.split('#')[0];

/** Preserve bookmarked sale anchors without displaying stale amounts or purchase actions. */
export function formerSales(items: readonly SaleItem[], slug?: string) {
  const ids = new Set(items.map((i) => i.id));
  const scope = slug ? topicSales(slug, catalogue) : catalogue;
  return scope
    .filter((i) => !ids.has(i.id))
    .map((i) => ({ ...i, title: [tierLabels[i.tier], i.variant].filter(Boolean).join(' · ') }));
}
