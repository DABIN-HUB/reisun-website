import { z } from 'astro/zod';
import data from '../../data/catalog/shop-snapshot.json' with { type: 'json' };
import { SHOP_URL, checkDetailLink } from './links.ts';
import { timestamp } from './schema.ts';

export const shopItemId = z.string().regex(/^sc-[0-9]{2,}$/);
const stockStatus = z.enum(['IN_STOCK', 'OUT_OF_STOCK', 'UNKNOWN', 'DISCONTINUED']);
export type ShopStockStatus = z.infer<typeof stockStatus>;
export const blocksShopPurchase = (stock: ShopStockStatus) => stock === 'OUT_OF_STOCK' || stock === 'DISCONTINUED';
const publicLabel = z
  .string()
  .trim()
  .min(1)
  .max(400)
  .refine((s) => !/16688|S777854|星核AI小铺/i.test(s));
const product = z
  .strictObject({
    id: shopItemId,
    name: publicLabel,
    priceMinor: z.number().int().positive().max(100_000_000),
    soldOut: z.boolean(),
    stockStatus: stockStatus.optional(),
    priceValidUntil: timestamp.optional(),
    position: z.number().int().nonnegative(),
    externalId: z.string().optional(),
    purchaseUrl: z.string().optional(),
  })
  .refine((item) => item.stockStatus === undefined || item.soldOut === (item.stockStatus === 'OUT_OF_STOCK'), {
    message: 'Stock status contradicts the snapshot sold-out marker',
    path: ['stockStatus'],
  });
const snapshotSchema = z.strictObject({
  observedAt: timestamp,
  currency: z.literal('CNY'),
  categories: z
    .array(
      z.strictObject({
        id: z
          .string()
          .regex(/^[a-z0-9-]+$/)
          .max(80),
        label: publicLabel,
        products: z.array(product).min(1),
      })
    )
    .min(1),
});

// A future approved source can provide the same snapshot shape. This path performs no network requests.
export function parseShopSnapshot(input: unknown) {
  const snapshot = snapshotSchema.parse(input);
  const items = snapshot.categories.flatMap(({ id, label, products }) =>
    products.map((item) => ({
      ...item,
      categoryId: id,
      categoryLabel: label,
      stockStatus: item.stockStatus ?? (item.soldOut ? ('OUT_OF_STOCK' as const) : ('UNKNOWN' as const)),
    }))
  );
  const ids = items.flatMap((item) => (item.externalId ? [item.externalId] : []));
  if (
    new Set(snapshot.categories.map(({ id }) => id)).size !== snapshot.categories.length ||
    new Set(items.map(({ position }) => position)).size !== items.length ||
    new Set(items.map(({ id }) => id)).size !== items.length ||
    new Set(ids).size !== ids.length ||
    items.some(
      ({ priceValidUntil }) => priceValidUntil && Date.parse(priceValidUntil) <= Date.parse(snapshot.observedAt)
    ) ||
    items.some(
      ({ purchaseUrl, externalId }) =>
        (purchaseUrl !== undefined || externalId !== undefined) &&
        !checkDetailLink(SHOP_URL, purchaseUrl ?? null, externalId ?? null)
    )
  )
    throw new Error('Invalid shop snapshot identity or purchase link');
  return { ...snapshot, items: items.sort((a, b) => a.position - b.position) };
}

export const shopSnapshot = parseShopSnapshot(data);
export type ShopItem = (typeof shopSnapshot.items)[number];
