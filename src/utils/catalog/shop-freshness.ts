import { calendarDay } from './prices.ts';

export const shopAgeLimits = { normalDays: 7, checkDays: 15, lowerPriorityDays: 30 } as const;
export type ShopAgeLimits = { normalDays: number; checkDays: number; lowerPriorityDays: number };
export const shopQuoteExpired = (priceValidUntil: string | undefined, now: Date) =>
  priceValidUntil !== undefined && Date.parse(priceValidUntil) <= +now;
export const priceAgeLabels = {
  reference: '商品参考价格',
  recheck: '参考价 · 请核对最新价格',
  lowerPriority: '较早参考价 · 购买前请核对',
  historical: '历史参考价格',
} as const;

export function priceFreshness(observedAt: string, now: Date, limits: ShopAgeLimits = shopAgeLimits) {
  const { normalDays, checkDays, lowerPriorityDays } = limits;
  if (
    ![normalDays, checkDays, lowerPriorityDays].every(Number.isSafeInteger) ||
    normalDays < 0 ||
    normalDays >= checkDays ||
    checkDays >= lowerPriorityDays
  ) {
    throw new RangeError('Price age thresholds must be ascending non-negative whole days');
  }
  const observed = new Date(observedAt);
  if (!Number.isFinite(+observed) || !Number.isFinite(+now) || +observed > +now) {
    throw new RangeError('Price observation must be valid and not later than the site build');
  }
  // Compare Beijing calendar days, not rolling 24-hour buckets or the builder’s local timezone.
  const days = (Date.parse(calendarDay(now)) - Date.parse(calendarDay(observed))) / 86_400_000;
  const status =
    days <= normalDays
      ? 'reference'
      : days <= checkDays
        ? 'recheck'
        : days <= lowerPriorityDays
          ? 'lowerPriority'
          : 'historical';
  return { days, status, label: priceAgeLabels[status], recommend: days <= checkDays } as const;
}
