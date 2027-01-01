import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, readFileSync } from 'node:fs';
import book from '../src/data/catalog/starting-prices.json' with { type: 'json' };
import { startingPrice, startingPrices } from '../src/data/catalog/starting-prices.ts';
import { optionPrice, saleCatalog, salePrice } from '../src/utils/catalog/sales.ts';

const expected = {
  go: 2862,
  plus: 11000,
  pro100: 62010,
  pro200: 98800,
  pro500: 310580,
  'codex-250': 7070,
  'codex-500': 14119,
  'codex-1000': 27136,
  'codex-2500': 68900,
  'gemini-pro': 10670,
  'gemini-ultra-5x': 63600,
  'gemini-ultra-200': 132500,
  'gro-plus': 6784,
  'gro-premium': 24380,
};

test('fourteen independent CNY starting prices, with the same terms across regions and builds', () => {
  assert.deepEqual(Object.fromEntries(startingPrices(book)), expected);
  assert.deepEqual(Object.fromEntries(saleCatalog().map(({ modelId, priceMinor }) => [modelId, priceMinor])), expected);
  assert.equal(salePrice(11000), '¥110 起');
  const plus = saleCatalog().filter((row) => row.tier === 'plus');
  assert.deepEqual(
    plus.map((row) => row.priceMinor),
    [11000, 11000]
  );
  assert.equal(startingPrice('unknown'), undefined);
  assert.equal(optionPrice({ ...plus[0], months: 3 }), undefined);
  assert.equal(optionPrice({ ...plus[0], points: 250 }), undefined);
  assert.equal(optionPrice({ ...plus[0], variant: 'unknown' }), undefined);
  const credits = saleCatalog().find((item) => item.points === 250);
  assert.equal(optionPrice({ ...credits, points: 500 }), undefined);
});

test('wrong currency, bad units, missing, duplicate and invalid model entries are rejected', () => {
  for (const patch of [
    { unit: 'yuan' },
    { currency: 'USD' },
    { prices: book.prices.slice(1) },
    { prices: [...book.prices, book.prices[0]] },
  ])
    assert.throws(() => startingPrices({ ...book, ...patch }));
  for (const patch of [
    { modelId: 'unknown' },
    ...[-1, 0, 1.5, Number.MAX_SAFE_INTEGER + 1, '110'].map((priceMinor) => ({ priceMinor })),
  ])
    assert.throws(() =>
      startingPrices({ ...book, prices: [{ ...book.prices[0], ...patch }, ...book.prices.slice(1)] })
    );
});

test('no quote reader, publication, refresh or expiry path can reappear in the delivery chain', () => {
  for (const path of [
    'src/utils/catalog/quote-client.ts',
    'scripts/quote_cycle.py',
    'scripts/package-quotes.mjs',
    'deploy/reisun-quotes.timer',
    'deploy/reisun-quote-watch.timer',
  ])
    assert.equal(existsSync(path), false, path);
  for (const path of [
    'package.json',
    'Dockerfile',
    '.github/workflows/actions.yaml',
    'scripts/deploy-reisun.sh',
    'src/layouts/AiLayout.astro',
    'src/utils/catalog/sales.ts',
    'public/ai/stellar-events.js',
  ]) {
    const code = readFileSync(path, 'utf8');
    assert.doesNotMatch(
      code,
      /quote_cycle|store:(?:check|sync)|REISUN_(?:SHELL|QUOTES)|QUOTE_BATCH|storefront-sales|sale-validity|connectQuotes|offers\.json/
    );
  }
});
