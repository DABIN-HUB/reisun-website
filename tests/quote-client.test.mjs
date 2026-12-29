import assert from 'node:assert/strict';
import { test } from 'node:test';
import { current } from '../src/utils/catalog/quote-client.ts';

const code = 'a'.repeat(40);
const batch = { code, batch: 'b'.repeat(64), observedAt: '2026-01-01T00:00:00Z', validUntil: '2026-01-02T00:00:00Z' };
const end = Date.parse(batch.validUntil);

test('a restored page never buys at or beyond expiry, or before observation', () => {
  assert(current(batch, code, end - 1000));
  assert(!current(batch, code, end));
  assert(!current(batch, code, end + 1000));
  assert(!current(batch, code, Date.parse(batch.observedAt) - 1));
});

test('wrong code, broken batch and excessive lifetimes stay price-free', () => {
  assert(!current(batch, 'other', end - 1));
  assert(!current({ ...batch, batch: '' }, code, end - 1));
  assert(!current({ ...batch, validUntil: '2026-01-02T00:00:01Z' }, code, end - 1));
  assert(!current({ ...batch, validUntil: 'unknown' }, code, end - 1));
});
