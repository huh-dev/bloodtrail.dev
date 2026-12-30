import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withStars } from '../src/stars.ts';

/** As the recorder sends what a field holds: a number of stars, or the text when there are none. */
const sent = (data: object) => JSON.parse(JSON.stringify({ type: 3, timestamp: 1, data: { source: 5, id: 1, ...data } }));
const text = (event: { data?: unknown }) => (event.data as { text?: string }).text;

test('stars are sent as a number, and are stars again in the player', () => {
  const event = sent({ stars: 7000 });
  assert.ok(JSON.stringify(event).length < 100);
  assert.equal(text(withStars(event)), '*'.repeat(7000));
});

test('an emptied field, a ticked box and older recordings stay as they are', () => {
  for (const value of ['', 'on', 'a*']) assert.equal(text(withStars(sent({ text: value }))), value);
  const old = { type: 3, timestamp: 1, data: { source: 5, id: 1, text: '***' } };
  assert.equal(withStars(old), old);
  assert.deepEqual(withStars({ type: 2, timestamp: 1 }), { type: 2, timestamp: 1 });
});

test('a made-up number of stars cannot hang the player', () => {
  assert.equal(text(withStars({ type: 3, timestamp: 1, data: { stars: 1e12 } }))!.length, 1e5);
  for (const stars of [-1, NaN]) assert.equal(text(withStars({ type: 3, timestamp: 1, data: { stars } })), '');
});
