import { mkdtemp, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { Readable } from 'node:stream';
import * as sync from '../scripts/storefront-sync.mjs';
import template from '../src/data/catalog/storefront-sales.json' with { type: 'json' };
import names from '../scripts/storefront-identities.json' with { type: 'json' };

// Sanitized buyer fixture: reviewed name/detail fingerprints, not seller copy or buyer fields.
const gemini = {
  key: 'ff6c67e383b345aa32aca90be2fa2b6b3e2fb4ac7854bec26f53ea9de65d0c5d',
  detail: '5334763eb05c4a9e23d2a3cf603996203a4ab82a2fee8ca01bac5badab4c3988',
  group: 'Gemini｜Pro / Ultra',
  availability: 'IN_STOCK',
  priceMinor: 12345,
};
const pro = {
  key: 'ffc7f72758e4dcf99b5c996e95703c6eed25331a25910ee54cba539fa0d90aa7',
  detail: '270b213aaa2b7bb806595ad0e87e86ec315ebf9ca88308c9ec6f6e12487ae91a',
  group: 'Pro200 月卡｜美区 / 菲区',
  availability: 'IN_STOCK',
  priceMinor: 12345,
};
const sku = (id) => ({ ...template.items.find((i) => i.id === id), priceMinor: 12345, availability: 'IN_STOCK' });
const baseline = {
  source: template.source,
  observedAt: '2026-12-26T00:00:00.000Z',
  validUntil: '2026-12-27T00:00:00.000Z',
  items: [sku('gemini-pro-ios'), sku('pro200-us-ios')],
};
const now = '2026-12-26T12:00:00.000Z';
function listing(rows = [pro, gemini]) {
  return { url: template.source, httpStatus: 200, count: rows.length, rows };
}
const run = (page = listing(), time = now, old = baseline) =>
  sync.acquire(old, {
    catalog: baseline,
    clock: () => Date.parse(time),
    read: typeof page === 'function' ? page : async () => page,
  });

test('both renamed offers resolve by name and reviewed conditions, never by equal prices', async () => {
  assert.equal(names[gemini.key], 'gemini-pro-ios');
  assert.equal(names[pro.key], 'pro200-us-ios');
  const { candidate, status, changes, count } = await run();
  assert.equal(status, 'unchanged');
  assert.equal(count, 2);
  assert.deepEqual(changes, []);
  assert.deepEqual(candidate, { ...baseline, observedAt: now, validUntil: '2026-12-27T12:00:00.000Z' });
  assert.equal(candidate.items[0].delivery, '个人账号代充');
  assert.match(candidate.items[0].condition, /免费账号.*不能覆盖/);
  assert.equal(candidate.items[1].region, '美国');
  assert.equal(candidate.items[1].months, 1);
  assert.equal(candidate.items[1].delivery, 'iOS 渠道');
  assert.match(candidate.items[1].condition, /个人.*覆盖.*不叠加/);
  assert.equal(sync.parseCard('【IOS美区】Codex Pro 200美金官方充值 质保订阅30天 OpenAI 优品\n¥ 1.01').key, pro.key);
});
test('a missing item never inherits its price or sale status, and recovery reports a change', async () => {
  const { candidate, status } = await run(listing([{ ...pro, priceMinor: 11024 }]));
  assert.equal(status, 'changed');
  assert.equal(candidate.items[0].availability, 'UNKNOWN');
  assert.equal(candidate.items[0].priceMinor, null);
  assert.equal(candidate.items[1].priceMinor, 11024);
  assert.equal((await run(listing(), '2026-12-26T12:00:01.000Z', candidate)).status, 'changed');
  assert.equal(baseline.items[0].priceMinor, 12345);
});
test('UTC expiry, 6-hour renewal and earlier seller cutoff use this read only', async () => {
  for (const [time, status] of [
    ['2026-12-26T17:59:59Z', 'unchanged'],
    ['2026-12-26T18:00:00Z', 'renew'],
    ['2026-12-26T23:59:59Z', 'renew'],
    ['2026-12-27T00:00:00Z', 'expired'],
    ['2026-12-27T00:00:01Z', 'expired'],
  ])
    assert.equal((await run(listing(), time)).status, status);
  const validUntil = '2026-12-26T13:00:00.000Z';
  assert.equal((await run({ ...listing(), validUntil })).candidate.validUntil, validUntil);
  for (const validUntil of [now, 'not-a-date', '2026-12-26T11:00:00Z'])
    assert.equal((await run({ ...listing(), validUntil })).status, 'invalid');
  for (const time of ['invalid', '2026-12-25T23:59:59Z']) assert.equal((await run(listing(), time)).status, 'invalid');
});
test('bypass attempts, changed terms, duplicates, invalid stock and partial results fail closed', async () => {
  for (const [page, expected] of [
    ...[
      'http://www.16688.com.cn/shop/S777854',
      template.source + '0',
      template.source + '?x',
      template.source.replace('www.', 'www.other.'),
    ].map((url) => [{ ...listing(), url }, 'source']),
    ...[403, 567, 429].map((httpStatus) => [{ ...listing(), httpStatus }, 'source']),
    [{ ...listing(), httpStatus: 503 }, 'network'],
    [{ ...listing(), blocked: true }, 'source'],
    [listing([]), 'incomplete'],
    [{ ...listing(), count: 3 }, 'incomplete'],
    [listing([pro, pro]), 'incomplete'],
    [listing([{ ...pro, key: '0'.repeat(64) }, gemini]), 'unknown'],
    [listing([{ ...pro, group: gemini.group }, gemini]), 'unknown'],
    [listing([{ ...pro, detail: gemini.detail }, gemini]), 'unknown'],
    [listing([{ ...pro, availability: 'UNKNOWN' }, gemini]), 'invalid'],
    ...[0, -1, 1.5, Number.MAX_SAFE_INTEGER].map((priceMinor) => [
      listing([{ ...pro, priceMinor }, gemini]),
      'invalid',
    ]),
    [
      async () => {
        throw new Error('net::ERR_TIMED_OUT private text');
      },
      'network',
    ],
  ]) {
    const result = await run(page);
    assert.equal(result.status, expected);
    assert.ok(!('candidate' in result));
    assert.doesNotMatch(JSON.stringify(result), /private text/);
  }
  for (const value of ['USD 1', '￥-3', '¥ 1000001', '¥ 1.123', '¥ 123\n暂停'])
    assert.throws(() => sync.parseCard('示例\n' + value));
});
test('full withdrawal needs a second independent complete read; isolated denials survive other failures', async () => {
  const sold = { ...pro, availability: 'OUT_OF_STOCK' };
  const first = listing([sold, { ...gemini, availability: 'OUT_OF_STOCK' }]);
  let reads = 0;
  const result = await run(async () => {
    reads++;
    return structuredClone(first);
  });
  assert.equal(reads, 2);
  assert.equal(result.status, 'withdrawn');
  assert.ok(result.candidate.items.every((i) => i.availability === 'OUT_OF_STOCK'));
  const queue = [first, listing()];
  const conflict = await run(async () => queue.shift());
  assert.ok(!conflict.candidate);
  assert.ok(!conflict.deniedIds?.length);
  assert.ok(!(await run(listing([sold]))).candidate);
  const partial = await run(listing([{ ...gemini, key: 'a'.repeat(64) }, sold]));
  assert.equal(partial.status, 'unknown');
  assert.deepEqual(partial.deniedIds, ['pro200-us-ios']);
  assert.ok(!partial.candidate);
  assert.deepEqual((await run({ ...listing([sold]), count: 2 })).deniedIds, ['pro200-us-ios']);
  assert.equal((await run(listing([sold, gemini]))).candidate.items[1].availability, 'OUT_OF_STOCK');
});
test('the baseline is only for comparison, never a source for variant or region overrides', async () => {
  for (const fields of [
    { region: '其他' },
    { months: 12 },
    { points: 250 },
    { delivery: 'other' },
    { condition: 'other' },
    { eligibility: 'paid' },
    { extra: true },
  ]) {
    const old = structuredClone(baseline);
    Object.assign(old.items[0], fields);
    const result = await run(listing(), now, old);
    assert.equal(result.status, 'invalid');
    assert.ok(!result.candidate);
  }
  const result = await run(listing(), now, { ...baseline, items: baseline.items.toReversed() });
  assert.equal(result.status, 'unchanged');
});
test('category counts and exact multisets must agree with the all-items grid', () => {
  const row = '示例套餐\n¥ 1.09';
  const group = { name: '示例分类', count: 1, rows: [row] };
  assert.equal(sync.groupCards([row], [group])[0].group, '示例分类');
  for (const groups of [
    [],
    [group, group],
    [{ ...group, count: 2 }],
    [{ ...group, rows: ['其他套餐\n¥ 1.09'] }],
    [{ ...group, rows: ['示例套餐\n¥ 1.1'] }],
    [{ ...group, rows: ['缺货\n' + row] }],
  ])
    assert.throws(() => sync.groupCards([row], groups));
});
test('JSON CLI accepts file and stdin; malformed input gives one safe line and exit 2, offline', async () => {
  assert.deepEqual(await sync.readBaseline('-', Readable.from([JSON.stringify(template)])), template);
  assert.deepEqual(await sync.readBaseline('src/data/catalog/storefront-sales.json'), template);
  for (const args of [
    ['--baseline', '-'],
    ['--baseline', 'tests/storefront-acquisition.test.mjs'],
    ['--baseline'],
    ['--write'],
  ]) {
    const result = spawnSync(process.execPath, ['scripts/storefront-sync.mjs', '--json', ...args], {
      input: '{secret',
      encoding: 'utf8',
      env: { ...process.env, CHROME_PATH: 'invalid-offline-executable' },
    });
    assert.equal(result.status, 2);
    assert.equal(result.stdout.trim().split('\n').length, 1);
    const out = JSON.parse(result.stdout);
    assert.equal(out.status, 'invalid');
    assert.ok(!('candidate' in out));
    assert.doesNotMatch(result.stdout, /secret/);
  }
});
test('sudden price or inventory collapse is not an ordinary update', async () => {
  for (const priceMinor of [1, 100_000_000]) {
    const result = await run(listing([{ ...pro, priceMinor }, gemini]));
    assert.equal(result.status, 'invalid');
    assert.ok(!result.candidate);
  }
  const partial = await sync.acquire(template, {
    catalog: template,
    clock: () => Date.parse(template.observedAt) + 1000,
    read: async () => listing(),
  });
  assert.equal(partial.status, 'incomplete');
  assert.ok(!partial.candidate);
});
test('an earlier seller limit is a business change even if amounts match', async () => {
  const result = await run({ ...listing(), validUntil: '2026-12-26T13:00:00Z' });
  assert.equal(result.status, 'changed');
  assert.equal(result.candidate.validUntil, '2026-12-26T13:00:00.000Z');
});
test('non-monotone clocks and unusually long reads cannot mint new validity', async () => {
  for (const delta of [-1, 120001]) {
    const times = [Date.parse(now), Date.parse(now) + delta];
    const result = await sync.acquire(baseline, {
      catalog: baseline,
      clock: () => times.shift(),
      read: async () => listing(),
    });
    assert.equal(result.status, 'invalid');
    assert.ok(!result.candidate);
  }
});
test('only a known old specification may migrate; candidates use reviewed current fields', async () => {
  const old = structuredClone(baseline);
  old.items[0].delivery = 'iOS 渠道';
  const result = await run(listing(), now, old);
  assert.equal(result.status, 'changed');
  assert.equal(result.candidate.items[0].delivery, '个人账号代充');
  assert.deepEqual(
    result.changes.map((item) => item.id),
    ['gemini-pro-ios']
  );
});
test('local manual replacement validates on disk and cannot replace a newer file or remove a concurrent lock', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'storefront-'));
  t.after(() => rm(dir, { force: true, recursive: true }));
  const file = join(dir, 'copy.json');
  const save = async (target) => writeFile(target, JSON.stringify(baseline));
  await save(file);
  const { candidate } = await run();
  await save(file + '.tmp');
  await assert.rejects(
    sync.replaceSnapshot(file, candidate, baseline, () => Date.parse(now)),
    { code: 'EEXIST' }
  );
  assert.deepEqual(await sync.readBaseline(file + '.tmp'), baseline);
  await unlink(file + '.tmp');
  await sync.replaceSnapshot(file, candidate, baseline, () => Date.parse(now));
  assert.deepEqual(await sync.readBaseline(file), candidate);
  await assert.rejects(sync.replaceSnapshot(file, candidate, baseline, () => Date.parse(now)));
  await assert.rejects(sync.replaceSnapshot(file, baseline, candidate, () => Date.parse(now)));
  assert.deepEqual(await sync.readBaseline(file), candidate);
});
test('an explicit stock marker remains usable even if that grid has broken pricing elsewhere', () => {
  const title = '【IOS美区】Codex Pro 200美金官方充值 质保订阅30天 OpenAI 优品';
  const rows = ['损坏行', '缺货\n' + title + '\n¥ --', '已售罄\n' + title + '\n¥ 10', '缺货\n未知\n¥ 10'];
  assert.deepEqual(sync.deniedFromCards(rows), ['pro200-us-ios']);
  assert.deepEqual(sync.deniedFromCards([title + '\n¥ 12.3']), []);
});
test('a failed independent reread must not authorize a global revocation', async () => {
  const first = listing([pro, gemini].map((i) => ({ ...i, availability: 'OUT_OF_STOCK' })));
  const queue = [first, { ...listing(), httpStatus: 567 }];
  const result = await run(async () => queue.shift());
  assert.equal(result.status, 'source');
  assert.ok(!result.candidate);
  assert.ok(!result.deniedIds);
});
