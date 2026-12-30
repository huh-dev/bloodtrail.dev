import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ReplayEvent } from '../src/types.ts';
import { between, clickAt, entriesAt, fingerDown, trackOf, turnAt } from '../src/ui/track.ts';

const START = 5000;
const change = (at: number, data: object): ReplayEvent => ({ type: 3, timestamp: START + at, data });
const picture = (at: number): ReplayEvent => ({ type: 2, timestamp: START + at });
/** Points as [time, x], sent together at the time of the batch. */
const moves = (at: number, places: [number, number][], source = 1) => change(at, { source, positions: places.map(([t, x]) => ({ x, y: x / 2, id: 7, timeOffset: t - at })) });
const did = (at: number, type: number, id: number, more = {}) => change(at, { source: 2, type, id, ...more });
const typed = (at: number, id: number, text: string) => change(at, { source: 5, id, text, isChecked: false });
const where = (events: ReplayEvent[], t: number) => {
  const spot = between(trackOf(events, START), t);
  return spot && spot.from.x + (spot.to.x - spot.from.x) * spot.part;
};

test('the pointer moves evenly between points, and rests where it rested', () => {
  const events = [picture(0), moves(500, [[100, 0], [200, 100], [300, 200]]), moves(2100, [[2000, 300], [2100, 400]])];
  assert.equal(where(events, 50), null);
  assert.equal(where(events, 100), 0);
  assert.equal(where(events, 150), 50);
  assert.equal(where(events, 275), 175);
  // It stood at 200 until just before it was seen moving again.
  assert.equal(where(events, 1000), 200);
  assert.equal(where(events, 1850), 200);
  assert.equal(where(events, 1925), 250);
  assert.equal(where(events, 9999), 400);
});

test('a click inside a batch of moves is where it happened, in order', () => {
  const events = [did(150, 2, 7, { x: 40, y: 20 }), moves(500, [[100, 0], [200, 80]])];
  assert.equal(where(events, 125), 20);
  assert.equal(where(events, 150), 40);
  const track = trackOf(events, START);
  assert.equal(clickAt(track, 149), undefined);
  assert.equal(clickAt(track, 5000)?.x, 40);
  // Not on the page it led to.
  assert.equal(clickAt(trackOf([...events, picture(600)], START), 700), undefined);
});

test('a finger moves while it is down, does not travel between touches, and its acted-out mouse is no mouse', () => {
  const events = [did(0, 7, 7, { x: 0, y: 0 }), moves(200, [[100, 100], [200, 200]], 6), did(210, 9, 7, { x: 200, y: 100 }), moves(230, [[230, 200]]), did(240, 2, 7, { x: 200, y: 100, pointerType: 2 }), did(400, 7, 7, { x: 900, y: 0 }), did(450, 10, 7)];
  const track = trackOf(events, START);
  assert.equal(where(events, 50), 50);
  assert.equal(where(events, 399), 200);
  assert.equal(where(events, 400), 900);
  assert.deepEqual([0, 209, 210, 399, 400, 450].map(t => fingerDown(track, t)), [true, true, false, false, true, false]);
  assert.ok(track.points.every(p => p.touch));
});

test('a finger the browser took over to scroll is still seen moving', () => {
  const events = [did(0, 7, 7, { x: 0, y: 0 }), did(60, 10, 7, { x: 0, y: 0 }), moves(500, [[100, 10], [200, 20], [300, 30]], 6), did(900, 7, 7, { x: 5, y: 5 }), did(950, 9, 7, { x: 5, y: 5 })];
  const track = trackOf(events, START);
  assert.deepEqual([50, 250, 299, 301, 899, 900, 950].map(t => fingerDown(track, t)), [true, true, true, false, false, true, false]);
  assert.equal(where(events, 250), 25);
});

test('a mouse inside a frame, which rrweb takes for a finger, is a mouse', () => {
  assert.ok(trackOf([moves(200, [[100, 0], [200, 9]], 6)], START).points.every(p => !p.touch));
  const both = trackOf([did(0, 7, 7, { x: 0, y: 0 }), did(10, 9, 7, { x: 0, y: 0 }), did(3000, 1, 7, { x: 1, y: 1 }), moves(3200, [[3100, 0], [3200, 9]], 6)], START);
  assert.deepEqual(both.points.map(p => p.touch), [true, true, false, false, false]);
});

test('a field is in use from focus to blur, another field, or another page', () => {
  const events = [picture(0), did(100, 5, 1), typed(300, 1, '***'), did(301, 6, 1), did(400, 5, 2), did(500, 5, 3), typed(510, 1, ''), picture(600), change(700, { source: 5, id: 1, stars: 5 })];
  const track = trackOf(events, START), using = (t: number) => turnAt(track, t)?.id;
  assert.deepEqual([99, 100, 300, 301, 400, 500, 599, 600].map(using), [undefined, 1, 1, undefined, 2, 3, 3, undefined]);
  assert.deepEqual(track.turns.map(turn => turn.filled), [300, -1, -1]);
  assert.equal(entriesAt(track, 299).size, 0);
  assert.equal(entriesAt(track, 300).get(1), true);
  assert.equal(entriesAt(track, 599).get(1), false);
  // Ids start over on a new page.
  assert.equal(entriesAt(track, 699).size, 0);
  assert.equal(entriesAt(track, 700).get(1), true);
});

test('events that are strange or empty are survived', () => {
  const track = trackOf([{ type: 3, timestamp: START }, change(1, {}), change(2, { source: 1 }), moves(3, []), did(4, 5, 1), did(5, 2, 1)], START);
  assert.equal(between(track, 10), null);
  assert.equal(clickAt(track, 10), undefined);
});
