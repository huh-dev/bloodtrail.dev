import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Storage } from '../src/server/index.ts';
import { app, batch, ID, OTHER, STEPS } from './helpers.ts';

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

  test('a visit goes to the trash and back whole, and stays there while its visitor carries on', async () => {
    const { send, call, list, read } = app(await make()), admin = { cookie: 'admin' };
    const move = async (trashed: unknown, id = ID) => (await call('PATCH', '/visits/' + id, admin, JSON.stringify({ trashed }))).status;
    await send(batch('a1')); await send(batch('b1', { visit: OTHER }));
    const before = await read();
    assert.equal(await move(true), 204);
    const { trashed, ...rest } = (await read()).visit;
    assert.ok(trashed! > 0);
    assert.deepEqual(rest, before.visit);
    // Again is no later, and a new batch does not take it out.
    assert.equal(await move(true), 204);
    await send(batch('a2'));
    assert.deepEqual((await list()).map(v => [v.id, v.trashed, v.clicks]).sort(), [[ID, trashed, 2], [OTHER, undefined, 1]]);
    assert.equal(await move(false), 204);
    assert.ok(!('trashed' in (await read()).visit));
    assert.equal((await read()).events.length, 4);
    assert.equal(await move(true, 'a'.repeat(32)), 404);
    for (const wrong of ['yes', 1, null, undefined]) assert.equal(await move(wrong), 400);
  });

  test('emptying the trash deletes what is in it, and nothing else', async () => {
    const { send, call, list, trail } = app(await make()), admin = { cookie: 'admin' };
    await send(batch('a1')); await send(batch('b1', { visit: OTHER }));
    await call('PATCH', '/visits/' + ID, admin, '{"trashed":true}');
    assert.equal((await call('DELETE', '/trash', admin)).status, 204);
    assert.deepEqual((await list()).map(v => v.id), [OTHER]);
    assert.equal(await trail.read(ID), null);
    assert.equal((await call('DELETE', '/trash', admin)).status, 204);
    assert.equal((await list()).length, 1);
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

  test('over the limit, visits with a problem stay longer than others, and the latest half always stays', async t => {
    t.mock.timers.enable({ apis: ['Date'], now: 1e12 });
    const { send, list, call, trail } = app(await make(), { maxVisits: 4 }), id = (c: string) => c.repeat(32);
    for (const c of 'abcdef') { await send(batch('x', { visit: id(c), steps: 'abc'.includes(c) ? STEPS : STEPS.slice(0, 2) })); t.mock.timers.tick(1000); }
    await call('PATCH', '/visits/' + id('b'), { cookie: 'admin' }, '{"trashed":true}');
    await trail.sweep();
    assert.deepEqual((await list()).map(v => v.id[0]), ['f', 'e', 'c', 'a']);
  });

  test('a visit stops at its limit, and keeps what it had', async () => {
    const { send, list } = app(await make(), { maxVisitBytes: 1000 });
    assert.equal((await send(batch('a1'))).status, 204);
    assert.equal((await send(batch('a2', { events: [{ type: 3, timestamp: 1, data: 'x'.repeat(1000) }] }))).status, 413);
    assert.equal((await list())[0]!.clicks, 1);
  });

  test('settings are kept, and are not a visit', async () => {
    const storage = await make(), { send, list, trail } = app(storage);
    if (!storage.settings) return;
    assert.deepEqual(await storage.settings(), {});
    assert.deepEqual(await storage.settings({ keepSteps: false }), { keepSteps: false });
    await send(batch('a1'));
    await trail.sweep();
    assert.deepEqual([await storage.settings(), (await list()).length], [{ keepSteps: false }, 1]);
    assert.deepEqual(await storage.settings({ keepSteps: true }), { keepSteps: true });
  });

  test('visits can be picked by user', async () => {
    const { send, trail } = app(await make());
    await send(batch('a1', { user: 'ida' })); await send(batch('b1', { visit: OTHER, user: 'bo' }));
    assert.deepEqual((await trail.visits({ user: 'bo' })).map(v => v.id), [OTHER]);
    assert.equal((await trail.visits()).length, 2);
  });
}
