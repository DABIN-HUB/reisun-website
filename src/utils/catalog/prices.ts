import type { Observation, Offer, Plan, Qualification } from './schema.ts';

export function eligibleOffer(offer: Offer, plan: Plan, now: Date): boolean {
  return (
    offer.state === 'approved' &&
    !!offer.reviewedAt &&
    Date.parse(offer.reviewedAt) <= +now &&
    Date.parse(offer.observedAt) <= +now &&
    !!offer.expiresAt &&
    +now < Date.parse(offer.expiresAt) &&
    offer.stock === 'in_stock' &&
    offer.priceMinor !== null &&
    offer.feeBasis === 'total' &&
    plan.region !== 'UNKNOWN' &&
    !plan.eligibility.includes('unknown')
  );
}

const comparisonKey = (p: Plan) =>
  JSON.stringify([p.productId, p.tier, p.region, p.termMonths, p.delivery, [...p.eligibility].sort()]);
export function lowestComparable(
  rows: { offer: Offer; plan: Plan }[],
  reference: Plan,
  currency: Offer['currency'],
  now: Date
) {
  const key = comparisonKey(reference);
  return rows
    .filter(
      ({ offer, plan }) =>
        comparisonKey(plan) === key &&
        offer.currency === currency &&
        !plan.eligibility.includes('discount') &&
        eligibleOffer(offer, plan, now)
    )
    .sort((a, b) => a.offer.priceMinor! - b.offer.priceMinor! || a.offer.id.localeCompare(b.offer.id))[0]?.offer;
}

export const regionLabel = { PH: '菲律宾', US: '美国', OTHER: '其他地区', UNKNOWN: '待核实' } as const;
export const eligibilityLabel: Record<Qualification, string> = {
  new: '首次开通',
  expired: '到期后续费',
  active: '未到期续费',
  discount: '指定优惠资格',
  unknown: '资格待核实',
};
export const formatPrice = (amount: number, currency: string) =>
  new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount / 100);
export const shanghai = (value: string) =>
  new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Shanghai' }).format(
    new Date(value)
  );
export const calendarDay = (value: Date) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(value);
export const estimateMinor = (monthlyMinor: number, months: number): number | null =>
  Number.isSafeInteger(monthlyMinor) &&
  monthlyMinor > 0 &&
  monthlyMinor <= 100_000_000 &&
  Number.isInteger(months) &&
  months >= 1 &&
  months <= 60
    ? monthlyMinor * months
    : null;

export function priceHistory(observations: Observation[], length: 7 | 30, now: Date) {
  const days = Array.from({ length }, (_, i) => ({
    day: calendarDay(new Date(+now - (length - i - 1) * 86400000)),
    minimum: null as number | null,
    latest: null as number | null,
    count: 0,
  }));
  const byDay = new Map(days.map((r) => [r.day, r]));
  for (const record of [...observations].sort(
    (a, b) => Date.parse(a.observedAt) - Date.parse(b.observedAt) || a.observationId.localeCompare(b.observationId)
  )) {
    const bucket = byDay.get(calendarDay(new Date(record.observedAt)));
    if (!bucket || Date.parse(record.observedAt) > +now || record.priceMinor === null || record.stock !== 'in_stock')
      continue;
    bucket.minimum = Math.min(bucket.minimum ?? record.priceMinor, record.priceMinor);
    bucket.latest = record.priceMinor;
    bucket.count++;
  }
  return { days, count: days.reduce((a, b) => a + b.count, 0) };
}
