import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCard, reconcile } from './fixtures/legacy/storefront-sync.mjs';
import { SHOP_URL } from '../src/utils/catalog/links.ts';
const old = {
  source: SHOP_URL,
  items: [
    { id: 'a', availability: 'IN_STOCK', priceMinor: 1500 },
    { id: 'b', availability: 'UNKNOWN' },
  ],
};
const row = 'Plan A\n¥ 13.8\n4人付款';
const other = 'Plan B\n¥ 118';
const known = { [parseCard(row).key]: 'a', [parseCard(other).key]: 'b' };
const sync = (cards, count = cards.length) => reconcile(old, cards, count, new Date(0), known);
test('restore, remove and reprice only exact product identities', () => {
  const updated = sync([other, '缺货\n' + row]);
  assert.equal(updated.items[0].priceMinor, 1380);
  assert.equal(updated.items[0].availability, 'OUT_OF_STOCK');
  assert.equal(updated.items[1].availability, 'IN_STOCK');
  assert.equal(sync([other]).items[0].availability, 'UNKNOWN');
  assert.equal(Date.parse(updated.validUntil), 86400000);
  assert.equal(old.items[0].priceMinor, 1500);
});
test('reject partial lists, ambiguous identities and malformed prices', () => {
  for (const cards of [[], [row, row], ['Plan C\n¥ 100'], ['Plan A\n¥ 0'], ['Plan A\n¥ 1.576'], ['缺货\n' + row]])
    assert.throws(() => sync(cards));
  assert.throws(() => sync([row], 2));
});
