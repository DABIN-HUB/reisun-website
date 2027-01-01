import { selectSales } from './fixtures/legacy/select-sales.mjs';
import { selectedSku, selectionUrl } from '../src/utils/catalog/sale-selection.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import intents from '../src/data/catalog/search-intents.json' with { type: 'json' };
import { estimateMinor } from '../src/utils/catalog/prices.ts';
import { shopSnapshot } from '../src/utils/catalog/shop-snapshot.ts';
import { featuredItems, referenceRange, shopCategories, shopItems } from '../src/utils/catalog/shop-view.ts';
import { landingIndexEntries, landingItems, landings } from '../src/utils/catalog/shop-landings.ts';
import { shopHistory } from '../src/utils/catalog/shop-history.ts';
import storefront from './fixtures/legacy/storefront-sales.json' with { type: 'json' };
import { SHOP_URL, checkDetailLink } from '../src/utils/catalog/links.ts';
import { lowestSale, saleCatalog, salePrice, topicSales } from '../src/utils/catalog/sales.ts';

const now = new Date('2026-12-22T03:30:00.000Z');

test('presentation retains all snapshot items, categories, prices and restrictions', () => {
  assert.equal(shopItems.length, 40);
  assert.equal(shopCategories.length, 13);
  assert.equal(new Set(shopItems.map((x) => x.displayName + x.id)).size, 40);
  for (const [i, item] of shopItems.entries()) {
    const source = shopSnapshot.items[i];
    assert.equal(item.originalName, source.name);
    assert.equal(item.categoryId, source.categoryId);
    assert.equal(item.priceMinor, source.priceMinor);
    assert.equal(item.soldOut, source.soldOut);
    assert.doesNotMatch(item.displayName, /GT-P|G_PT|官网直充|保证金|16688/);
  }
  assert.deepEqual(
    shopItems
      .filter((item) => item.purchaseUrl)
      .map((item) => item.externalId)
      .sort(),
    ['G18590483', 'G78818337']
  );
  assert.equal(shopItems.filter((item) => item.soldOut).length, 5);
  assert.equal(shopItems.filter((item) => !item.soldOut && !item.purchaseUrl).length, 33);
  assert.ok(featuredItems.length >= 8 && featuredItems.length <= 12 && featuredItems.every((item) => !item.soldOut));
});

test('restricted and unavailable variants do not affect the monthly reference range', () => {
  const ph = shopItems.filter((item) => item.tier === 'plus' && item.region === '菲律宾');
  const eligible = ph.filter((item) => item.monthly && !item.soldOut && item.eligibility !== 'discount');
  const range = referenceRange(ph);
  assert.deepEqual(range, {
    min: Math.min(...eligible.map((item) => item.priceMinor)),
    max: Math.max(...eligible.map((item) => item.priceMinor)),
    count: eligible.length,
  });
  for (const item of shopItems.filter((item) => ['discount', 'active'].includes(item.eligibility) || item.soldOut))
    assert.equal(referenceRange([item]), null);
  assert.equal(estimateMinor(11236, 12), 134832);
});

test('topics use canonical slugs; missing renewal data stays out of the index plan', () => {
  assert.equal(new Set(landings.map((page) => page.slug)).size, 12);
  assert.equal(landingIndexEntries(now).length, 11);
  assert.equal(landingItems(landings.find((page) => page.slug === 'chatgpt-plus-renew')).length, 0);
  assert.deepEqual(landingIndexEntries(new Date('2026-12-20T00:00:00Z')), []);
  const keywords = intents.flatMap((intent) => intent.keywords);
  assert.equal(keywords.length, 44);
  assert.equal(new Set(keywords).size, 44);
});

test('single snapshot observations preserve independent history and Beijing date windows', () => {
  for (const item of shopItems) {
    const history = shopHistory(item, now);
    assert.equal(history.all.length, 1);
    assert.equal(history.latest.priceMinor, item.priceMinor);
    assert.equal(history.latest.itemId, item.id);
    assert.equal(history.min, history.max);
    assert.equal(history.recent7.length, 1);
    assert.equal(shopHistory(item, new Date('2027-01-21T00:00:00Z')).recent30.length, 0);
  }
});

test('static model prices keep exact cents, legacy anchors and the shop-only link boundary', () => {
  const sales = saleCatalog();
  assert.deepEqual(
    sales.map((row) => row.id),
    storefront.items.map((row) => row.id)
  );
  for (const item of sales) {
    assert.equal(item.source, SHOP_URL);
    assert.deepEqual(item.legacyIds, storefront.items.find((row) => row.id === item.id).legacyIds);
    assert.equal('availability' in item || 'validUntil' in item || 'observedAt' in item, false);
  }
  const region = sales.filter(
    (item) => item.tier === 'plus' && item.region === '美国' && item.eligibility !== 'active'
  );
  assert.deepEqual(topicSales('chatgpt-plus-us', sales), region);
  assert.ok(topicSales('chatgpt-plus-renew', sales).every((item) => ['expired', 'active'].includes(item.eligibility)));
  assert.equal(salePrice(12340), '¥123.40 起');
  assert.equal(salePrice(68900), '¥689 起');
  assert.equal(salePrice(123456), '¥1,234.56 起');
  assert.equal(checkDetailLink(SHOP_URL, SHOP_URL, 'plus-ph-account'), false);
  assert.deepEqual(
    region.map((row) => row.priceMinor),
    [11000]
  );
});

test('sales exclude unavailable, missing-price and incomparable rows without inventing a fallback', () => {
  const observedAt = '2026-12-25T07:00:00Z';
  const at = new Date(observedAt);
  const row = {
    id: 'regular-test',
    tier: 'plus',
    region: '菲律宾',
    months: 1,
    points: null,
    availability: 'IN_STOCK',
    priceMinor: 12000,
    legacyIds: [],
    delivery: '个人账号代充',
    condition: '仅个人账号',
    eligibility: 'standard',
  };
  const observation = { source: SHOP_URL, observedAt, validUntil: '2026-12-26T07:00:00Z' };
  const restricted = { ...row, id: 'active-test', eligibility: 'active', priceMinor: 5000 };
  const quarter = { ...row, id: 'quarter-test', months: 3, priceMinor: 19999 };
  const other = { ...row, id: 'same-region-test', priceMinor: 10100 };
  const invalid = [
    { ...row, id: 'empty-price-test', priceMinor: null },
    { ...row, id: 'fraction-test', priceMinor: 10.5 },
    { ...row, id: 'out-test', availability: 'OUT_OF_STOCK' },
    { ...row, id: 'retired-test', availability: 'DISCONTINUED' },
    { ...row, id: 'no-stock-test', availability: 'UNKNOWN' },
    { ...row, id: 'mixed-unit-test', points: 250 },
  ];
  assert.deepEqual(selectSales(invalid, observation, at), []);
  assert.deepEqual(selectSales([row], observation, new Date(+at - 1)), []);
  assert.deepEqual(selectSales([row], observation, new Date('invalid')), []);
  assert.deepEqual(selectSales([row], { ...observation, source: 'https://example.org/' }, at), []);
  const selected = selectSales([...invalid, restricted, quarter, row, other], observation, at);
  assert.deepEqual(
    selected.map((item) => item.id),
    [restricted.id, quarter.id, row.id, other.id]
  );
  assert.equal(lowestSale(selected), undefined);
  assert.equal(
    lowestSale(selected.filter((item) => item.eligibility === 'standard' && item.months === 1))?.id,
    other.id
  );
  assert.deepEqual(
    topicSales('chatgpt-plus-renew', selected).map((item) => item.id),
    [restricted.id]
  );
});
test('SKU selection round-trips on reload and history without discarding unrelated navigation', () => {
  const url = new URL('https://www.reisun.cn/ai/chatgpt-plus?from=guide#sale-plus-ph-account');
  const changed = selectionUrl(url, 'plus-us-ios');
  assert.equal(changed.searchParams.get('from'), 'guide');
  assert.equal(changed.hash, '');
  for (const [entry, expected] of [
    [url, 'plus-ph-account'],
    [changed, 'plus-us-ios'],
    [url, 'plus-ph-account'],
    [changed, 'plus-us-ios'],
  ]) {
    assert.equal(selectedSku(new URL(entry), 'default'), expected);
  }
  changed.hash = '#topic-faq';
  assert.equal(selectionUrl(changed, 'plus-ph-account').hash, '#topic-faq');
  changed.hash = '#item-old';
  assert.equal(selectedSku(changed, 'default', 'mapped'), 'mapped');
  assert.equal(selectedSku(changed, 'default'), '');
});

test('expired or unavailable selections cannot resolve to another market', () => {
  const at = new Date(storefront.observedAt);
  const rows = storefront.items.filter((row) => row.tier === 'plus');
  const current = rows.find((r) => r.id === 'plus-ph-account');
  assert.ok(current);
  const single = selectSales(
    rows.map((r) => ({ ...r, availability: r === current ? 'IN_STOCK' : 'OUT_OF_STOCK' })),
    storefront,
    at
  );
  assert.deepEqual(
    single.map((r) => r.id),
    [current.id]
  );
  const id = selectedSku(new URL('https://www.reisun.cn/ai/chatgpt-plus?sku=plus-us-ios'), current.id);
  assert.equal(
    single.find((r) => r.id === id),
    undefined
  );
  assert.deepEqual(
    selectSales(
      rows.map((r) => ({ ...r, availability: 'OUT_OF_STOCK' })),
      storefront,
      at
    ),
    []
  );
  assert.deepEqual(selectSales(rows, storefront, new Date(storefront.validUntil)), []);
});
