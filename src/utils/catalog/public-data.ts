import { shopHistory } from './shop-history.ts';
import { shopItems, type PublicShopItem, type Tier } from './shop-view.ts';
import { verifiedShopLink } from './shop-link-evidence.ts';

export const publicDataVersion = 1;
const origin = 'https://www.reisun.cn';
const source = { name: '星核AI商城商品目录', url: origin + '/ai/products' };
export const publicDataPaths = {
  catalog: '/ai-catalog.json',
  prices: '/ai-prices.json',
  schema: '/ai/data/schema.json',
  history: '/ai/data/history/prices.json',
} as const;

export function datasetSchema(path: string, title: string, description: string, distributions: readonly string[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: title,
    description,
    url: origin + path,
    version: String(publicDataVersion),
    isBasedOn: source.url,
    distribution: distributions.map((href) => ({
      '@type': 'DataDownload',
      encodingFormat: 'application/json',
      contentUrl: origin + href,
    })),
  };
}
const brands: Record<Tier, string> = {
  plus: 'OpenAI',
  pro100: 'OpenAI',
  pro200: 'OpenAI',
  pro500: 'OpenAI',
  go: 'OpenAI',
  codex: 'OpenAI',
  'gemini-pro': 'Google',
  'gemini-ultra': 'Google',
  'gro-plus': 'Gro',
  'gro-premium': 'Gro',
};
const regions: Record<string, string> = {
  菲律宾: 'PH',
  美国: 'US',
  瑞典: 'SE',
  智利: 'CL',
  埃及: 'EG',
  多地区: 'MULTI',
};
const eligibility = {
  standard: 'STANDARD',
  discount: 'DISCOUNT',
  new: 'FIRST_PURCHASE',
  expired: 'EXPIRED_RENEWAL',
  active: 'ACTIVE_RENEWAL',
  unknown: 'UNKNOWN',
} as const;
const detailUrl = (item: PublicShopItem) => origin + '/ai/products#item-' + item.id;
const itemsAt = (now: Date) => shopItems.filter((item) => Date.parse(item.observedAt) <= +now);

export function publicCatalog(now: Date) {
  const items = itemsAt(now).map((item) => ({
    id: item.id,
    slug: item.id,
    brand: brands[item.tier],
    productName: item.displayName,
    plan: item.tier,
    region: (item.region && regions[item.region]) || 'UNKNOWN',
    billingPeriod: item.monthly ? 'MONTHLY' : item.credits ? 'ONE_TIME' : 'UNKNOWN',
    duration: item.monthly ? { unit: 'MONTH', amount: 1 } : null,
    currency: 'CNY',
    price: item.priceMinor,
    deliveryMethod: item.delivery ?? null,
    eligibility: eligibility[item.eligibility],
    stockStatus: item.stockStatus,
    verifiedAt: item.observedAt,
    priceValidUntil: item.priceValidUntil ?? null,
    detailUrl: detailUrl(item),
    sourceType: 'THIRD_PARTY_QUOTE',
    recordType: verifiedShopLink(item, now) ? 'REFERENCE' : 'HISTORICAL',
    source,
    dataVersion: publicDataVersion,
  }));
  return { dataVersion: publicDataVersion, items };
}

export function publicHistory(now: Date) {
  return {
    dataVersion: publicDataVersion,
    items: itemsAt(now).map((item) => {
      const { all, latest, min, max } = shopHistory(item, now);
      const previousIndex = latest ? all.findLastIndex((record) => record.priceMinor !== latest.priceMinor) : -1;
      const previous = all[previousIndex];
      const amount = latest && previous ? latest.priceMinor - previous.priceMinor : null;
      return {
        id: item.id,
        currency: 'CNY',
        detailUrl: detailUrl(item),
        source,
        latestPrice: latest?.priceMinor ?? null,
        latestVerifiedAt: latest?.observedAt ?? null,
        minPrice: min,
        maxPrice: max,
        observations: all.map((record) => ({ verifiedAt: record.observedAt, price: record.priceMinor })),
        ...(amount !== null && previous
          ? {
              change: {
                amount,
                percentage: ((amount * 100) / previous.priceMinor).toFixed(4),
                verifiedAt: all[previousIndex + 1].observedAt,
              },
            }
          : {}),
      };
    }),
  };
}

export function jsonResponse(value: unknown) {
  return new Response(JSON.stringify(value) + '\n', {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}
