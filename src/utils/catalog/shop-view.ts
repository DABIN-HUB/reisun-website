import { z } from 'astro/zod';
import mapping from '../../data/catalog/shop-presentation.json' with { type: 'json' };
import { blocksShopPurchase, shopItemId, shopSnapshot } from './shop-snapshot.ts';
import { calendarDay, formatPrice } from './prices.ts';
import { shopQuoteExpired } from './shop-freshness.ts';

export const tierLabels = {
  plus: 'ChatGPT Plus',
  pro100: 'ChatGPT Pro 100',
  pro200: 'ChatGPT Pro 200',
  pro500: 'ChatGPT Pro 500',
  go: 'ChatGPT Go',
  codex: 'Codex 点数',
  'gemini-pro': 'Gemini Pro',
  'gemini-ultra': 'Gemini Ultra',
  'gro-plus': 'Gro Plus',
  'gro-premium': 'Gro Premium',
} as const;
export type Tier = keyof typeof tierLabels;
const label = z.string().min(1).max(150);
const rowSchema = z.strictObject({
  id: shopItemId,
  originalName: z.string(),
  categoryId: z.string(),
  tier: z.enum(Object.keys(tierLabels) as [Tier, ...Tier[]]),
  region: label.optional(),
  duration: label.optional(),
  delivery: label.optional(),
  eligibility: z.enum(['standard', 'discount', 'new', 'expired', 'active']).optional(),
  credits: z.number().int().positive().optional(),
  note: label.optional(),
});
const rows = z.array(rowSchema).parse(mapping);
const byId = new Map(rows.map((row) => [row.id, row]));
if (byId.size !== rows.length || rows.length !== shopSnapshot.items.length)
  throw new Error('Invalid storefront display mapping cardinality');

export const eligibilityLabels = {
  standard: '正价；买前请确认首购或续费条件',
  discount: '仅限半价优惠资格账号',
  new: '仅限首次开通',
  expired: '仅限到期续费',
  active: '仅限未到期续费',
  unknown: '购买前请确认账号开通条件',
} as const;
const detailSlugs: Partial<Record<Tier, string>> = {
  plus: 'chatgpt-plus',
  pro100: 'chatgpt-pro-100',
  pro200: 'chatgpt-pro-200',
  pro500: 'chatgpt-pro-500',
  go: 'chatgpt-go',
  codex: 'codex-credits',
  'gemini-pro': 'gemini-pro',
  'gemini-ultra': 'gemini-ultra',
};
export const observedAt = shopSnapshot.observedAt;
export const observedDay = calendarDay(new Date(observedAt));
export const priceText = (minor: number) => formatPrice(minor, 'CNY');
export const shopItems = shopSnapshot.items.map((item) => {
  const entry = byId.get(item.id);
  // Labels are a review guard, not an identity key.
  if (!entry || entry.categoryId !== item.categoryId || entry.originalName !== item.name)
    throw new Error(`Snapshot card needs presentation review: ${item.id}`);
  const tierName = tierLabels[entry.tier];
  const eligibility: keyof typeof eligibilityLabels = entry.eligibility ?? 'unknown';
  if (
    (item.categoryId === 'ph-plus-eligible') !== (eligibility === 'discount') ||
    (item.categoryId === 'ph-pro200-renewal') !== (eligibility === 'active')
  )
    throw new Error('Restricted storefront item must retain its qualification');
  const displayName = [
    tierName,
    entry.region ? `${entry.region}${entry.region === '多地区' ? '' : '区'}` : undefined,
    entry.credits ? `${entry.credits} 点` : entry.duration,
    entry.delivery,
    eligibility === 'discount' ? '半价资格限定' : eligibility === 'active' ? '仅未到期续费' : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
  const slug =
    entry.tier === 'plus' && eligibility !== 'discount' && entry.region === '菲律宾'
      ? 'chatgpt-plus-ph'
      : entry.tier === 'plus' && entry.region === '美国'
        ? 'chatgpt-plus-us'
        : detailSlugs[entry.tier];
  return {
    ...item,
    ...entry,
    displayName,
    tierName,
    eligibility,
    observedAt,
    purchaseBlocked: blocksShopPurchase(item.stockStatus),
    condition: eligibilityLabels[eligibility],
    detailHref: slug ? `/ai/${slug}#item-${entry.id}` : `/ai/products#item-${entry.id}`,
    monthly: entry.duration === '月卡' || entry.duration === '1个月',
  };
});
export type PublicShopItem = (typeof shopItems)[number];
export const shopPlatform = ({ tier }: PublicShopItem) =>
  tier.startsWith('gemini-') ? 'Gemini' : tier.startsWith('gro-') ? '其他平台' : 'ChatGPT / Codex';
export const shopPeriod = ({ monthly, duration, credits }: PublicShopItem) =>
  monthly ? '1 个月' : duration || (credits ? '点数（非月卡）' : '期限待确认');
export const shopDelivery = ({ delivery }: PublicShopItem) => delivery || '交付待确认';
export const shopCategories = shopSnapshot.categories.map(({ id, label }) => ({
  id,
  label,
  items: shopItems.filter((x) => x.categoryId === id),
}));
export const featuredItems = ['sc-01', 'sc-03', 'sc-05', 'sc-08', 'sc-09', 'sc-24', 'sc-10', 'sc-14', 'sc-04', 'sc-33']
  .map((id) => shopItems.find((item) => item.id === id && !item.purchaseBlocked))
  .filter((item) => item !== undefined);

export function preferredShopItems<T extends PublicShopItem>(
  items: readonly T[],
  now: Date,
  directLink: (item: T, at: Date) => string | undefined
) {
  return items
    .filter((item) => !item.purchaseBlocked && !shopQuoteExpired(item.priceValidUntil, now))
    .map((item) => ({ item, direct: Boolean(directLink(item, now)) }))
    .sort(
      (a, b) =>
        Number(b.direct) - Number(a.direct) ||
        Date.parse(b.item.observedAt) - Date.parse(a.item.observedAt) ||
        Number(a.item.eligibility === 'unknown') - Number(b.item.eligibility === 'unknown') ||
        Number(b.item.stockStatus === 'IN_STOCK') - Number(a.item.stockStatus === 'IN_STOCK')
    )
    .map(({ item }) => item);
}

// Labels alone do not prove checkout eligibility. Only non-restricted monthly cards may enter the public reference range.
export const unrestrictedMonth = (item: PublicShopItem, now: Date) =>
  item.monthly &&
  !item.purchaseBlocked &&
  !shopQuoteExpired(item.priceValidUntil, now) &&
  ['standard', 'unknown'].includes(item.eligibility);
export function referenceRange(items: readonly PublicShopItem[], now = new Date()) {
  const values = items.filter((item) => unrestrictedMonth(item, now)).map(({ priceMinor }) => priceMinor);
  return values.length ? { min: Math.min(...values), max: Math.max(...values), count: values.length } : null;
}
export const rangeText = (range: NonNullable<ReturnType<typeof referenceRange>>) =>
  range.min === range.max ? priceText(range.min) : `${priceText(range.min)}–${priceText(range.max)}`;
