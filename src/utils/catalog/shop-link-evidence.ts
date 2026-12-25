import { z } from 'astro/zod';
import evidenceFile from '../../data/catalog/shop-link-evidence.json' with { type: 'json' };
import { SHOP_URL, checkDetailLink } from './links.ts';
import { timestamp } from './schema.ts';
import { shopItemId } from './shop-snapshot.ts';
import { priceFreshness, shopQuoteExpired } from './shop-freshness.ts';
import { referenceRange, shopItems, type PublicShopItem } from './shop-view.ts';

const boundedLabel = z.string().trim().min(1).max(400);
const evidenceSchema = z.strictObject({
  id: shopItemId,
  storeUrl: z.literal(SHOP_URL),
  externalId: z.string().regex(/^G[0-9]{6,14}$/),
  targetUrl: z.url(),
  checkedAt: timestamp,
  name: boundedLabel,
  region: boundedLabel.nullable(),
  tier: boundedLabel,
  duration: boundedLabel.nullable(),
  credits: z.number().int().positive().nullable(),
  delivery: boundedLabel.nullable(),
  eligibility: boundedLabel,
  priceMinor: z.number().int().positive().max(100_000_000),
  priceValidUntil: timestamp.nullable(),
  stockStatus: z.enum(['IN_STOCK', 'OUT_OF_STOCK', 'DISCONTINUED']),
});
const evidence = z.array(evidenceSchema).max(10000).parse(evidenceFile);
const byItem = new Map(evidence.map((row) => [row.id, row]));
const itemIds = new Set(shopItems.map((item) => item.id));
if (
  byItem.size !== evidence.length ||
  new Set(evidence.map((row) => row.externalId)).size !== evidence.length ||
  evidence.some(
    (row) =>
      !itemIds.has(row.id) ||
      !checkDetailLink(row.storeUrl, row.targetUrl, row.externalId, { [row.externalId]: row.targetUrl })
  )
) {
  throw new Error('Invalid verified storefront detail evidence identity');
}

// A syntactically approved candidate URL alone is not a checked product link.
export function verifiedShopLink(item: PublicShopItem, now: Date): string | undefined {
  const row = byItem.get(item.id);
  if (
    !row ||
    item.purchaseBlocked ||
    (item.externalId !== undefined && row.externalId !== item.externalId) ||
    (item.purchaseUrl !== undefined && row.targetUrl !== item.purchaseUrl) ||
    row.name !== item.originalName ||
    row.region !== (item.region ?? null) ||
    row.tier !== item.tier ||
    row.duration !== (item.duration ?? null) ||
    row.credits !== (item.credits ?? null) ||
    row.delivery !== (item.delivery ?? null) ||
    row.eligibility !== item.eligibility ||
    row.priceMinor !== item.priceMinor ||
    row.priceValidUntil !== (item.priceValidUntil ?? null) ||
    row.stockStatus !== 'IN_STOCK' ||
    item.stockStatus !== row.stockStatus ||
    Date.parse(row.checkedAt) < Date.parse(item.observedAt) ||
    Date.parse(row.checkedAt) > +now ||
    shopQuoteExpired(item.priceValidUntil, now) ||
    priceFreshness(row.checkedAt, now).status !== 'reference'
  ) {
    return undefined;
  }
  return row.targetUrl;
}

export const currentShopRange = (items: readonly PublicShopItem[], now: Date) =>
  referenceRange(
    items.filter((item) => verifiedShopLink(item, now)),
    now
  );
