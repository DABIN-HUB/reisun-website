import assert from 'node:assert/strict';
import { test } from 'node:test';
import intents from '../src/data/catalog/search-intents.json' with { type: 'json' };
import { estimateMinor } from '../src/utils/catalog/prices.ts';
import { shopSnapshot } from '../src/utils/catalog/shop-snapshot.ts';
import { featuredItems, referenceRange, shopCategories, shopItems } from '../src/utils/catalog/shop-view.ts';
import { landingIndexEntries, landingItems, landings } from '../src/utils/catalog/shop-landings.ts';
import { shopHistory } from '../src/utils/catalog/shop-history.ts';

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
