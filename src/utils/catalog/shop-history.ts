import { z } from 'astro/zod';
import archive from '../../data/catalog/shop-price-history.json' with { type: 'json' };
import { calendarDay } from './prices.ts';
import { type PublicShopItem } from './shop-view.ts';
import { timestamp } from './schema.ts';
import { shopItemId } from './shop-snapshot.ts';

const archiveSchema = z.array(
  z.strictObject({
    itemId: shopItemId,
    terms: z.string().min(1).max(800),
    observedAt: timestamp,
    priceMinor: z.number().int().positive().max(100_000_000),
  })
);
const archived = archiveSchema.parse(archive);
const marker = ({ itemId, terms, observedAt }: (typeof archived)[number]) =>
  JSON.stringify([itemId, terms, observedAt]);
if (new Set(archived.map(marker)).size !== archived.length) throw new Error('Duplicate storefront history observation');

/** Append the previous observation with this exact terms key before an authorized snapshot refresh. */
export const historicalTerms = (item: PublicShopItem) =>
  JSON.stringify([
    item.tier,
    item.region ?? null,
    item.duration ?? null,
    item.eligibility,
    item.delivery ?? null,
    item.credits ?? null,
    item.categoryId,
    item.originalName,
    item.note ?? null,
    'CNY',
  ]);
export function shopHistory(item: PublicShopItem, now: Date) {
  const terms = historicalTerms(item);
  const same = archived.filter((record) => record.itemId === item.id && record.terms === terms);
  if (same.some(({ observedAt }) => +new Date(observedAt) >= +new Date(item.observedAt)))
    throw new Error('Archived observation must precede its matching storefront snapshot');
  const all = [...same, { itemId: item.id, terms, observedAt: item.observedAt, priceMinor: item.priceMinor }]
    .filter((record) => Date.parse(record.observedAt) <= +now)
    .sort((a, b) => Date.parse(a.observedAt) - Date.parse(b.observedAt));
  const window = (days: 7 | 30) => {
    const first = calendarDay(new Date(+now - (days - 1) * 86400000));
    return all.filter((row) => calendarDay(new Date(row.observedAt)) >= first);
  };
  return {
    all,
    recent7: window(7),
    recent30: window(30),
    latest: all.at(-1),
    min: all.length ? Math.min(...all.map((x) => x.priceMinor)) : null,
    max: all.length ? Math.max(...all.map((x) => x.priceMinor)) : null,
  };
}
