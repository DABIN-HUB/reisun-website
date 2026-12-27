import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as demo from '../src/data/demos.ts';

test('A-0610 releases the source only on successful confirmation and replays without drift', () => {
  const initial = structuredClone(demo.shifts);
  for (const [phase, expected] of [
    [0, [0, 1]],
    [1, [0, 1]],
    [2, [1, 0]],
    [2, [1, 0]],
    [0, [0, 1]],
    [3, [0, 0]],
    [0, [0, 1]],
    [2, [1, 0]],
  ]) {
    const slots = demo.reschedule(phase);
    assert.deepEqual(
      slots.map((s) => s.capacity - s.booked),
      expected
    );
    assert.ok(slots.every((s) => s.booked >= 0 && s.booked <= s.capacity));
  }
  assert.deepEqual(demo.shifts, initial);
});
