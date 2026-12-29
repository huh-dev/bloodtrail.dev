import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Storage } from '../src/server/index.ts';
import { app, batch, ID, OTHER } from './helpers.ts';

/** What every storage has to do. */
export function testStorage(make: () => Promise<Storage>) {
  test('a batch becomes a visit with its steps and recording in order', async () => {
    const { send, list, read } = app(await make());
    assert.equal((await send(batch('a2', { steps: [{ at: 9000, kind: 'report', text: 'It broke 😀 "here"\u0000' }], events: [{ type: 3, timestamp: 9000 }], user: 'ida' }))).status, 204);
    assert.equal((await send(batch('a1'))).status, 204);
    const [v, ...rest] = await list();
    assert.equal(rest.length, 0);
    assert.deepEqual([v!.entry, v!.pages, v!.clicks, v!.errors, v!.error, v!.after, v!.user, v!.report, v!.from, v!.to], ['/shop', 1, 1, 1, 'card is undefined', 'Pay', 'ida', 'It broke 😀 "here"\u0000', 1000, 9000]);
    const r = await read();
    assert.deepEqual(r.visit, v);
    assert.deepEqual(r.steps.map(s => s.at), [1000, 2000, 2001, 9000]);
    assert.deepEqual(r.events.map(e => e.timestamp), [1000, 1001, 9000]);
  });

  test('a batch sent twice counts once', async () => {
    const { send, list, read } = app(await make());
    await Promise.all([send(batch('a1')), send(batch('a1')), send(batch('a1'))]);
    assert.equal((await list())[0]!.clicks, 1);
    assert.equal((await read()).events.length, 2);
  });

  test('batches at the same moment are all counted', async () => {
    const { send, list, read } = app(await make());
    const sent = await Promise.all(Array.from({ length: 8 }, (_, i) => send(batch('k' + i))));
    assert.deepEqual(new Set(sent.map(r => r.status)), new Set([204]));
    assert.equal((await list())[0]!.clicks, 8);
    assert.equal((await read()).steps.length, 24);
  });

  test('deleting takes everything, and only that visit', async () => {
    const { send, call, list, trail } = app(await make());
    await send(batch('a1')); await send(batch('b1', { visit: OTHER }));
    assert.equal((await call('DELETE', '/visits/' + ID, { cookie: 'admin' })).status, 204);
    assert.equal((await call('DELETE', '/visits/' + ID, { cookie: 'admin' })).status, 404);
    assert.equal((await call('GET', '/visits/' + ID, { cookie: 'admin' })).status, 404);
    assert.deepEqual((await list()).map(v => v.id), [OTHER]);
    assert.equal(await trail.read(ID), null);
  });

  test('old visits and the ones over the limit are deleted, oldest first', async t => {
    t.mock.timers.enable({ apis: ['Date'], now: 1e12 });
    const storage = await make(), { send, list, trail } = app(storage, { keepDays: 1, maxVisits: 2 });
    const ids = ['a', 'b', 'c'].map(c => c.repeat(32));
    for (const id of ids) { await send(batch('x', { visit: id })); t.mock.timers.tick(1000); }
    await trail.sweep();
    assert.deepEqual((await list()).map(v => v.id), [ids[2], ids[1]]);
    t.mock.timers.tick(86400e3 - 1500);
    // Without anyone calling sweep.
    assert.deepEqual((await list()).map(v => v.id), [ids[2]]);
  });

  test('a visit stops at its limit, and keeps what it had', async () => {
    const { send, list } = app(await make(), { maxVisitBytes: 1000 });
    assert.equal((await send(batch('a1'))).status, 204);
    assert.equal((await send(batch('a2', { events: [{ type: 3, timestamp: 1, data: 'x'.repeat(1000) }] }))).status, 413);
    assert.equal((await list())[0]!.clicks, 1);
  });

  test('visits can be picked by user', async () => {
    const { send, trail } = app(await make());
    await send(batch('a1', { user: 'ida' })); await send(batch('b1', { visit: OTHER, user: 'bo' }));
    assert.deepEqual((await trail.visits({ user: 'bo' })).map(v => v.id), [OTHER]);
    assert.equal((await trail.visits()).length, 2);
  });
}
