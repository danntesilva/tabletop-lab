import assert from 'node:assert/strict';
import test from 'node:test';
import { getDurationStatus } from '../public/js/duration.js';

test('duration status stays normal below 80 percent', () => {
  assert.deepEqual(getDurationStatus(45 * 60_000 * 0.799, 45), { level: 'normal', overrunMinutes: 0 });
});

test('duration status warns at 80 percent and before the planned end', () => {
  assert.deepEqual(getDurationStatus(45 * 60_000 * 0.8, 45), { level: 'warning', overrunMinutes: 0 });
  assert.deepEqual(getDurationStatus(45 * 60_000 - 1, 45), { level: 'warning', overrunMinutes: 0 });
});

test('duration status switches to overrun at the planned end', () => {
  assert.deepEqual(getDurationStatus(45 * 60_000, 45), { level: 'overrun', overrunMinutes: 1 });
  assert.deepEqual(getDurationStatus(47.5 * 60_000, 45), { level: 'overrun', overrunMinutes: 3 });
});

test('invalid or non-positive planned durations do not trigger warnings', () => {
  assert.deepEqual(getDurationStatus(10_000, 0), { level: 'normal', overrunMinutes: 0 });
  assert.deepEqual(getDurationStatus(10_000, Number.NaN), { level: 'normal', overrunMinutes: 0 });
});
