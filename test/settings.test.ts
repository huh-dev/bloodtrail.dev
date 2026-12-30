import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Visit } from '../src/types.ts';
import { daysToPick, keptOf } from '../src/ui/settings.ts';

const DAY = 86400e3, NOW = 100 * DAY;
const ago = (...days: number[]) => days.map(d => ({ last: NOW - d * DAY }) as Visit);

test('the settings say how much is kept', () => {
  assert.deepEqual(keptOf([], { keepDays: 14, maxVisits: 500 }, NOW), { oldest: 0, visits: 0, days: 0 });
  assert.deepEqual(keptOf(ago(0, 2.5), { keepDays: 14, maxVisits: 500 }, NOW), { oldest: NOW - 2.5 * DAY, visits: 2, days: 3 });
  // From this very moment, or by a server whose clock is ahead.
  assert.equal(keptOf(ago(0), {}, NOW).days, 1);
  assert.equal(keptOf(ago(-1), {}, NOW).days, 1);
});

test('never more than the most, before the server has cleared up', () => {
  const { visits, days } = keptOf(ago(1, 2, 14.2), { keepDays: 14, maxVisits: 2 }, NOW);
  assert.deepEqual([visits, days], [2, 14]);
  assert.deepEqual([keptOf(ago(1, 30), { keepDays: null, maxVisits: null }, NOW)].map(k => [k.visits, k.days]), [[2, 30]]);
});

test('the days to pick from have the one that is set', () => {
  assert.deepEqual([daysToPick(14), daysToPick(3), daysToPick(null)], [[7, 14, 30, 90], [3, 7, 14, 30, 90], [7, 14, 30, 90, null]]);
});
