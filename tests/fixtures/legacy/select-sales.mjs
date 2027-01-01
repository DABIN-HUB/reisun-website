import { SHOP_URL } from '../../../src/utils/catalog/links.ts';
import { tierLabels } from '../../../src/utils/catalog/tiers.ts';
const topicByTier = {
  plus: 'chatgpt-plus',
  pro100: 'chatgpt-pro-100',
  pro200: 'chatgpt-pro-200',
  pro500: 'chatgpt-pro-500',
  go: 'chatgpt-go',
  codex: 'codex-credits',
  'gemini-pro': 'gemini-pro',
  'gemini-ultra': 'gemini-ultra',
};

/** Publication rejects future readings, expired snapshots and incomplete sale records. */
export function selectSales(rows, observation, at) {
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
