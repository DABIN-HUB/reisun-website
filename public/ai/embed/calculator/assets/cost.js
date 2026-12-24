/** Parse a nonnegative amount in a two-decimal currency without floating-point rounding. */
export function parseAmountMinor(input) {
  const text = input.trim();
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return minor <= 100_000_000 ? minor : null;
}

export function parseMonthlyCnyMinor(input) {
  return parseAmountMinor(input) || null;
}

/** Add a user-supplied fixed monthly fee to a positive base price. */
export function monthlyWithFeeMinor(baseMinor, feeMinor) {
  if (estimateMinor(baseMinor, 1) === null || !Number.isSafeInteger(feeMinor) || feeMinor < 0) return null;
  return estimateMinor(baseMinor + feeMinor, 1);
}

/** Estimate a constant monthly charge; no tax, fee, or exchange-rate adjustment is implied. */
export function estimateMinor(monthlyMinor, months) {
  if (!Number.isSafeInteger(monthlyMinor) || monthlyMinor < 1 || monthlyMinor > 100_000_000) return null;
  if (!Number.isInteger(months) || months < 1 || months > 60) return null;
  return monthlyMinor * months;
}

export function estimateStandardPeriods(monthlyMinor) {
  if (estimateMinor(monthlyMinor, 1) === null) return null;
  return {
    unit: 'CNY_MINOR',
    monthly: monthlyMinor,
    quarterly: monthlyMinor * 3,
    semiannual: monthlyMinor * 6,
    annual: monthlyMinor * 12,
  };
}

/** Compare 2+ distinct plans for the same number of months and currency. */
export function compareMonthlyCnyPlans(plans, months) {
  const result = compareMonthlyMinorPlans(plans, months);
  return result && { currency: 'CNY', ...result };
}

function compareMonthlyMinorPlans(plans, months) {
  if (plans.length < 2) return null;
  const seen = new Set();
  const rows = [];
  let cheapestMinor = Infinity;
  for (const { id, monthlyMinor } of plans) {
    if (!id.trim() || seen.has(id)) return null;
    const totalMinor = estimateMinor(monthlyMinor, months);
    if (totalMinor === null) return null;
    seen.add(id);
    cheapestMinor = Math.min(cheapestMinor, totalMinor);
    rows.push({ id, monthlyMinor, totalMinor });
  }
  return {
    months,
    plans: rows.map((row) => ({ ...row, differenceFromCheapestMinor: row.totalMinor - cheapestMinor })),
  };
}

export const currencies = ['CNY', 'USD', 'PHP'];
export const regions = ['CN', 'US', 'PH', 'OTHER'];
export const priceBases = ['base', 'all-in'];

/** Compare user-sourced prices only when currency and fee basis agree. No FX. */
export function compareRegionalPlans(plans, months) {
  const first = plans[0];
  if (!first || !currencies.includes(first.currency) || !priceBases.includes(first.basis)) return null;
  if (
    plans.some(
      (plan) => plan.currency !== first.currency || plan.basis !== first.basis || !regions.includes(plan.region)
    )
  ) {
    return null;
  }
  const comparison = compareMonthlyMinorPlans(plans, months);
  if (!comparison) return null;
  return {
    currency: first.currency,
    basis: first.basis,
    months,
    plans: comparison.plans.map((row, index) => ({ ...row, region: plans[index].region })),
  };
}
