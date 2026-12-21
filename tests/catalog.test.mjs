import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { validateCatalog } from '../src/utils/catalog/schema.ts';
import { columns, mergeBatch } from '../src/utils/catalog/csv.ts';
import { publicCategories } from '../src/utils/catalog/views.ts';
import { indexPlan } from '../src/utils/catalog/index-plan.ts';
import { checkDetailLink } from '../src/utils/catalog/links.ts';
import {
  eligibleOffer,
  lowestComparable,
  estimateMinor,
  priceHistory,
  calendarDay,
} from '../src/utils/catalog/prices.ts';

const sourceUrl = 'https://www.16688.com.cn/shop/S777854';
const detail = 'https://www.16688.com.cn/goods/G00000001';
const verified = { G00000001: detail };
const plan = {
  id: 'monthly',
  productId: 'plus',
  tier: 'Plus',
  region: 'PH',
  termMonths: 1,
  eligibility: ['new'],
  delivery: 'fixture',
  restrictions: 'fixture',
  support: 'fixture',
};
const offer = {
  id: 'x',
  planId: plan.id,
  sourceId: 'shop',
  externalItemId: 'G00000001',
  purchaseUrl: detail,
  priceMinor: 11236,
  currency: 'CNY',
  feeBasis: 'total',
  stock: 'in_stock',
  observedAt: '2026-12-20T08:00:00Z',
  expiresAt: '2026-12-21T08:01:00Z',
  state: 'approved',
  reviewedAt: '2026-12-20T08:00:00Z',
};

test('URL requires a pinned verified item for this shop; variants never pass', () => {
  assert.equal(checkDetailLink(sourceUrl, detail, 'G00000001', verified), true);
  for (const url of [
    detail + '?redirect=/elsewhere',
    detail.replace('www.16688.com.cn', 'www.16688.com.cn.example.org'),
    detail.replace('www.', 'a@www.'),
    detail.replace('.cn/', '.cn:443/'),
    sourceUrl,
    detail + '#buy',
  ])
    assert.equal(checkDetailLink(sourceUrl, url, 'G00000001', verified), false);
  assert.equal(checkDetailLink(sourceUrl, detail, 'G00000001'), false);
});
test('eligible ordinary lowest excludes discount, out of stock and expiry boundary', () => {
  const a = { plan, offer };
  const b = { plan, offer: { ...offer, id: 'b', priceMinor: 11024 } };
  const d = { plan: { ...plan, eligibility: ['discount'] }, offer: { ...offer, id: 'd', priceMinor: 6148 } };
  assert.equal(lowestComparable([a, b, d], plan, 'CNY', now)?.priceMinor, 11024);
  assert.equal(
    lowestComparable([a, { ...b, offer: { ...b.offer, stock: 'out' } }, d], plan, 'CNY', now)?.priceMinor,
    11236
  );
  assert.equal(eligibleOffer({ ...offer, expiresAt: now.toISOString() }, plan, now), false);
  assert.equal(eligibleOffer(offer, { ...plan, eligibility: ['unknown'] }, now), false);
  assert.equal(estimateMinor(11024, 12), 132288);
  assert.equal(estimateMinor(11024, 0), null);
});
test('Beijing history retains empty dates and limits day boundaries', () => {
  const data = [
    {
      offerId: 'x',
      observationId: 'one',
      observedAt: '2026-12-19T16:00:00Z',
      priceMinor: 11024,
      currency: 'CNY',
      stock: 'in_stock',
      evidenceRef: 'fixture',
    },
  ];
  const report = priceHistory(data, 7, now);
  assert.equal(calendarDay(new Date('2026-12-19T16:00:00Z')), '2026-12-20');
  assert.equal(report.days[5].minimum, 11024);
  assert.equal(report.days[6].minimum, null);
  assert.equal(report.count, 1);
});

const now = new Date('2026-12-21T08:00:00Z');
const empty = () => ({ categories: [], products: [], plans: [], sources: [], offers: [], observations: [] });
const category = {
  id: 'a',
  slug: 'philippines',
  label: '菲律宾',
  dimension: 'region',
  value: 'PH',
  sort: 1,
  enabled: true,
  description: '地区说明',
};
const product = {
  id: 'plus',
  slug: 'plus',
  provider: '示例',
  name: 'Plus',
  categoryIds: ['a'],
  summary: '测试摘要',
  status: 'reviewed',
  updatedAt: '2026-12-20T08:00:00Z',
};

test('accepts empty catalog without publishing synthetic products', () =>
  assert.deepEqual(validateCatalog(empty(), now), empty()));
test('rejects duplicate IDs', () =>
  assert.throws(
    () => validateCatalog({ ...empty(), categories: [category, { ...category, slug: 'other' }] }, now),
    /a.*duplicate/i
  ));
test('rejects conflicting product slugs', () =>
  assert.throws(
    () =>
      validateCatalog({ ...empty(), categories: [category], products: [product, { ...product, id: 'other' }] }, now),
    /other.*slug/i
  ));
test('rejects dangling references', () =>
  assert.throws(() => validateCatalog({ ...empty(), products: [product] }, now), /plus.*category/i));
test('rejects future observation, invalid currency and unsafe amount', () => {
  const record = {
    offerId: 'offer',
    observationId: 'o1',
    observedAt: '2026-12-22T08:00:00Z',
    priceMinor: 1234,
    currency: 'CNY',
    stock: 'in_stock',
    evidenceRef: 'review-1',
  };
  const run = (value) => validateCatalog({ ...empty(), observations: [value] }, now);
  assert.throws(() => run(record), /o1.*future/i);
  assert.throws(() => run({ ...record, currency: 'ZZZ' }), /currency/);
  assert.throws(() => run({ ...record, priceMinor: -1 }), /priceMinor/);
});

const source = {
  id: 'shop',
  kind: '16688',
  displayName: '测试来源',
  sourceUrl,
  verifiedAt: offer.observedAt,
  saleApproved: true,
};
const storedOffer = { ...offer, externalItemId: null, purchaseUrl: null };
const storedCatalog = () => ({
  ...empty(),
  categories: [category],
  products: [product],
  plans: [plan],
  sources: [source],
  offers: [storedOffer],
});
const csv = (table, row) =>
  `${columns[table]}\n${columns[table]
    .split(',')
    .map((key) => row[key] ?? '')
    .join(',')}\n`;

test('CSV is idempotent, preserves state, skips stale prices and refuses changes to observations', () => {
  const observation = {
    offerId: 'x',
    observationId: 'one',
    observedAt: offer.observedAt,
    priceMinor: 11236,
    currency: 'CNY',
    stock: 'in_stock',
    evidenceRef: 'test-ref',
  };
  const batch = { observations: csv('observations', observation) };
  const next = mergeBatch(storedCatalog(), batch, now).catalog;
  assert.equal(next.observations.length, 1);
  assert.equal(mergeBatch(next, batch, now).changes.length, 0);
  assert.equal(next.offers[0].state, 'approved');
  const stale = { ...storedOffer, priceMinor: 9900, observedAt: '2026-12-19T08:00:00Z' };
  assert.equal(mergeBatch(next, { offers: csv('offers', stale) }, now).catalog.offers[0].priceMinor, 11236);
  assert.throws(
    () => mergeBatch(next, { observations: csv('observations', { ...observation, priceMinor: 11024 }) }, now),
    /conflict/
  );
});

test('a category needs a usable plan of its own dimension and value', () => {
  const us = { ...category, id: 'us', slug: 'us', label: '美国', value: 'US' };
  const catalog = storedCatalog();
  catalog.categories.push(us);
  catalog.products[0] = { ...product, categoryIds: ['a', 'us'] };
  assert.deepEqual(
    publicCategories(catalog, now).map(({ id }) => id),
    ['a']
  );
});

test('drafts and scheduled guides are not indexed and duplicate guide slugs fail closed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'stellar-guides-'));
  function write(file, slug, draft = false, date = '2026-12-20T08:00:00Z') {
    writeFileSync(
      join(dir, `${file}.md`),
      `---\n${JSON.stringify({
        slug,
        title: '测试指南',
        summary: '测试摘要',
        relatedProductIds: [],
        sources: [{ title: '来源', url: 'https://example.org/', checkedAt: '2026-12-20T08:00:00Z' }],
        publishedAt: date,
        updatedAt: date,
        draft,
        reviewed: true,
      })}\n---\n测试正文\n`
    );
  }
  try {
    write('draft', 'draft', true);
    write('future', 'future', false, '2026-12-22T08:00:00Z');
    write('ready', 'ready');
    const indexed = indexPlan(empty(), now, dir);
    assert.equal(Object.hasOwn(indexed, '/ai/guides/draft'), false);
    assert.equal(Object.hasOwn(indexed, '/ai/guides/future'), false);
    assert.equal(indexed['/ai/guides/ready'], '2026-12-20T08:00:00.000Z');
    write('duplicate', 'ready');
    assert.throws(() => indexPlan(empty(), now, dir), /duplicate guide slug/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
