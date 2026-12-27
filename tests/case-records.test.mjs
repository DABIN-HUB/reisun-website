import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as demo from '../src/data/demos.ts';

test('temperature alarm and a stopped feed are valid, but offline samples are absent', () => {
  const [feed, heat, qc] = demo.stations;
  assert.deepEqual(
    demo.stations.map((s) => s.threshold),
    [undefined, 75, undefined]
  );
  assert.deepEqual(heat.samples.at(-1), { time: '08:35', value: 78, quality: '有效，超温' });
  assert.deepEqual(feed.samples.at(-1), { time: '08:40', value: 0, quality: '有效' });
  assert.deepEqual(qc.samples.slice(-3), [
    { time: '08:30', value: 99, quality: '有效' },
    { time: '08:35', value: null, quality: '断线，当前无数据' },
    { time: '08:40', value: null, quality: '断线，当前无数据' },
  ]);
  assert.equal(qc.readings.length, 7);
});

test('V1 has no predecessor and V2 adds only the acceptance terms', () => {
  const [first, second] = demo.versions;
  assert.equal(first.previous, undefined);
  assert.deepEqual(first.changes, []);
  assert.equal(second.previous.version, 'V1');
  assert.deepEqual(second.changes, ['按清单验收，验收通过后', '验收']);
  assert.equal(second.clause, '设备到货后按清单验收，验收通过后付款。');
});

test('V3 keeps the acceptance text and only marks the deadline and changed date', () => {
  const current = demo.versions[2];
  assert.deepEqual(current.changes, ['7 日内', '06-22']);
  assert.deepEqual(current.removed, ['06-18']);
  assert.equal(current.previous.clause, '设备到货后按清单验收，验收通过后付款。');
  assert.equal(current.clause, '设备到货后按清单验收，验收通过后 7 日内付款。');
  assert.equal(current.delivery, '06-22 验收');
});

test('receipt balances follow the selected order; unreceived stock has no voucher', () => {
  assert.deepEqual(
    demo.purchases.map((p) => [
      p.code,
      p.balance,
      p.waiting,
      p.vouchers?.map((v) => [v.serial, v.qty, v.balance, v.waiting]),
    ]),
    [
      [
        'PO-101',
        104,
        20,
        [
          ['R-01', 50, 74, 50],
          ['R-02', 30, 104, 20],
        ],
      ],
      ['PO-102', 56, 0, [['R-03', 40, 56, 0]]],
      ['PO-103', 8, 12, []],
    ]
  );
  for (const p of demo.purchases) {
    assert.ok(p.question.includes(p.code));
    assert.ok(p.vouchers.every((v) => v.date && v.role && v.warehouse && v.status === '已入库'));
  }
});
