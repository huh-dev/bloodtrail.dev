import assert from 'node:assert/strict';
import { appendFile, readdir, readFile, utimes, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { createBloodtrail, fileStorage, toNode, type BloodtrailOptions, type Problem, type Recording, type Storage, type Visit } from '../src/server/index.ts';
import { MAX_MARKS, wholeSince } from '../src/server/visits.ts';
import { app, batch, folder, ID, OTHER, STEPS } from './helpers.ts';

test('watching and deleting need permission, on every route', async () => {
  const { send, call, list } = app(fileStorage(await folder()));
  await send(batch('a1'));
  for (const [method, path] of [['GET', '/visits'], ['GET', '/visits/' + ID], ['PATCH', '/visits/' + ID], ['DELETE', '/visits/' + ID], ['DELETE', '/trash']] as const) assert.equal((await call(method, path)).status, 403);
  assert.equal((await list()).length, 1);
  assert.throws(() => createBloodtrail({ storage: fileStorage('x') } as unknown as BloodtrailOptions), /authorize/);
});

test('only the app itself and listed sites may send', async () => {
  const { call, send } = app(fileStorage(await folder()), { origins: ['https://www.example.com/'] });
  assert.equal((await call('POST', '/trail', {}, batch('a1'))).status, 403);
  for (const origin of ['http://evil.test', 'http://app.test.evil.test', 'null', 'https://example.com']) assert.equal((await send(batch('a1'), { origin })).status, 403, origin);
  const ok = await send(batch('a1'), { origin: 'https://www.example.com' });
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get('access-control-allow-origin'), 'https://www.example.com');
  assert.equal((await send(batch('a2'), { origin: 'https://public.test', 'x-forwarded-host': 'public.test' })).status, 204);
});

test('anything that is not a batch is refused, and nothing is written', async () => {
  const dir = await folder(), { send, call } = app(fileStorage(dir));
  for (const body of ['', '{', '[]', 'null', batch('a1', { visit: '../../../../etc/passwd' }), batch('a1', { visit: ID.toUpperCase() }), batch('../x'), batch('')]) assert.equal((await send(body)).status, 400, body.slice(0, 50));
  assert.equal((await send('x'.repeat(4 * 1024 * 1024 + 1))).status, 413);
  assert.deepEqual(await readdir(dir), []);
  assert.equal((await call('GET', '/visits/..%2F..%2Fx', { cookie: 'admin' })).status, 404);
  assert.equal((await call('GET', '/trail')).status, 405);
  assert.equal((await call('GET', '/nothing')).status, 404);
});

test('a compressed batch is read like any other, and its limits are those of what is in it', async () => {
  const zip = (text: string) => new Uint8Array(gzipSync(text));
  const { send, read } = app(fileStorage(await folder()), { maxVisitBytes: 5000 });
  assert.equal((await send(zip(batch('a1', { user: 'Zoë 😀' })))).status, 204);
  const r = await read();
  assert.equal(r.visit.user, 'Zoë 😀');
  assert.equal(r.events.length, 2);
  // The same batch again, not compressed, as when the page closes halfway.
  assert.equal((await send(batch('a1', { user: 'Zoë 😀' }))).status, 204);
  assert.equal((await read()).steps.length, 3);
  assert.equal((await send(zip(batch('a2', { events: [{ type: 3, timestamp: 1, data: 'x'.repeat(5000) }] })))).status, 413);
  assert.equal((await send(zip('x'.repeat(200 * 1024 * 1024)))).status, 413);
  assert.equal((await send(zip(batch('a3')).slice(0, 60))).status, 400);
  assert.equal((await send(new Uint8Array([0x1f, 0x8b, 1, 2, 3]))).status, 400);
  assert.equal((await read()).steps.length, 3);
});

test('strange steps and events are left out, the rest is kept', async () => {
  const { send, read } = app(fileStorage(await folder()));
  const body = batch('a1', { steps: [...STEPS, { at: 'x', kind: 'click', text: '' }, { at: 1, kind: 'nope', text: '' }, null, { at: 3000, kind: 'click', text: 'y'.repeat(999) }], events: [null, 5, { type: 3 }, { type: 3, timestamp: 5 }] }) + '\n{"half';
  assert.equal((await send(body)).status, 204);
  const r = await read();
  assert.equal(r.steps.length, 4);
  assert.equal(r.steps[3]!.text.length, 300);
  assert.deepEqual(r.events, [{ type: 3, timestamp: 5 }]);
});

test('an error long after a click is not put down to it, and marks have a limit', async () => {
  const { send, list } = app(fileStorage(await folder()));
  await send(batch('a1', { steps: [{ at: 1000, kind: 'click', text: 'Pay' }, { at: 6001, kind: 'error', text: 'x' }, ...Array.from({ length: 80 }, () => ({ at: 7000, kind: 'error', text: 'x' }))] }));
  const [v] = await list();
  assert.equal(v!.after, '');
  assert.equal(v!.errors, 81);
  assert.equal(v!.marks.length, MAX_MARKS);
});

test('half a line after a crash does no harm, and batches without a visit are cleaned up', async () => {
  const dir = await folder(), { send, read, trail } = app(fileStorage(dir));
  await send(batch('a1'));
  await appendFile(join(dir, ID + '.ndjson'), '\n{"key":"a2","st');
  await send(batch('a3'));
  assert.equal((await read()).steps.length, 6);
  await writeFile(join(dir, OTHER + '.ndjson'), '\n{}');
  await writeFile(join(dir, 'notes.txt'), 'mine');
  await utimes(join(dir, OTHER + '.ndjson'), 1, 1);
  await trail.sweep();
  assert.deepEqual((await readdir(dir)).sort(), [ID + '.json', ID + '.ndjson', 'notes.txt']);
  assert.match(await readFile(join(dir, ID + '.json'), 'utf8'), /"clicks":2/);
});

test('what happened in the same millisecond stays in the order it was sent', async () => {
  const batches = [10, 9, 2].map(n => ({ key: 'ab12cd34-' + n, steps: [], events: [{ type: 11, timestamp: 5, data: n }] }));
  const { read } = app({ read: async () => ({ visit: {}, batches }) } as unknown as Storage);
  assert.deepEqual((await read()).events.map(e => e.data), [2, 9, 10]);
});

test('the list says from when on every visit is there', async () => {
  const since = async (options: Partial<BloodtrailOptions>) => {
    const { send, call } = app(fileStorage(await folder()), options);
    await send(batch('a1'));
    return ((await (await call('GET', '/visits', { cookie: 'admin' })).json()) as { since: number }).since;
  };
  assert.ok(Math.abs(await since({ keepDays: 3 }) - (Date.now() - 3 * 86400e3)) < 5000);
  assert.ok(Math.abs(await since({ maxVisits: 1 }) - Date.now()) < 5000);
  const visits = (what: string) => [...what].map((c, i) => ({ last: 100 - i, errors: Number(c === 'x'), rages: 0, reports: 0, marks: [] as Visit['marks'] }) as Visit);
  // Room for all of them, the oldest one without a problem, and only problems left in the older half.
  assert.deepEqual([wholeSince(visits('...'), 4), wholeSince(visits('.x..xx'), 6), wholeSince(visits('..xxxx'), 6), wholeSince(visits('xxxx'), 4), wholeSince([], 0)], [0, 97, 98, 99, 0]);
});

test('the list says how much is kept', async () => {
  const limits = async (options: Partial<BloodtrailOptions>) => {
    const { keepDays, maxVisits } = (await (await app(fileStorage(await folder()), options).call('GET', '/visits', { cookie: 'admin' })).json()) as Record<string, unknown>;
    return [keepDays, maxVisits];
  };
  assert.deepEqual(await limits({}), [14, 500]);
  assert.deepEqual(await limits({ keepDays: 3, maxVisits: Infinity }), [3, null]);
});

test('visits with only steps are not saved when they should not be', async () => {
  const quiet = { events: [], steps: STEPS.slice(0, 2), partial: true }, admin = { cookie: 'admin' };
  const { send, list, read, call, trail } = app(fileStorage(await folder()));
  assert.deepEqual(await trail.settings(), { keepSteps: true, keepDays: 14, fixed: [] });
  assert.equal((await send(batch('b1', { ...quiet, visit: OTHER }))).status, 204);
  assert.equal((await call('PATCH', '/settings', {}, '{"keepSteps":false}')).status, 403);
  assert.equal((await call('PATCH', '/settings', admin, '{"keepSteps":0}')).status, 400);
  assert.equal((await call('GET', '/settings', admin)).status, 405);
  assert.deepEqual(await (await call('PATCH', '/settings', admin, '{"keepSteps":false}')).json(), { keepSteps: false, keepDays: 14, fixed: [] });
  // Neither a new visit nor more of one that was saved before.
  assert.deepEqual([(await send(batch('a1', quiet))).status, (await send(batch('b2', { ...quiet, visit: OTHER }))).status], [202, 202]);
  assert.deepEqual((await list()).map(v => [v.id, v.clicks]), [[OTHER, 1]]);
  // Something happened after all: from then on its steps are saved too.
  assert.equal((await send(batch('a2', { ...quiet, steps: [...quiet.steps, { at: 3000, kind: 'moment', text: 'declined' }] }))).status, 204);
  assert.equal((await send(batch('a3', { ...quiet, steps: [{ at: 4000, kind: 'click', text: 'Help' }] }))).status, 204);
  assert.deepEqual((await read()).steps.map(s => s.text), ['/shop', 'Pay', 'declined', 'Help']);
  // A visit that is recorded whole can begin with only steps.
  assert.equal((await send(batch('c1', { ...quiet, visit: 'c'.repeat(32), partial: false }))).status, 204);
});

test('what is set in code cannot be changed in the dashboard', async () => {
  const { send, call, trail } = app(fileStorage(await folder()), { keepSteps: false });
  assert.equal((await call('PATCH', '/settings', { cookie: 'admin' }, '{"keepSteps":true}')).status, 409);
  assert.deepEqual(await trail.settings({ keepSteps: true }), { keepSteps: false, keepDays: 14, fixed: ['keepSteps'] });
  assert.equal((await send(batch('a1', { events: [], steps: STEPS.slice(0, 2), partial: true }))).status, 202);
});

test('how long visits are kept can be changed in the dashboard, unless it is set in code', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e12 });
  const storage = fileStorage(await folder()), admin = { cookie: 'admin' }, { send, list, call, trail } = app(storage), change = async (body: string) => (await call('PATCH', '/settings', admin, body)).status;
  await send(batch('a1'));
  t.mock.timers.tick(10 * 86400e3);
  await send(batch('b1', { visit: OTHER }));
  for (const wrong of ['0', '-1', '1.5', '"7"', 'null', '99999']) assert.equal(await change(`{"keepDays":${wrong}}`), 400, wrong);
  assert.equal(await change('{"keepSteps":false,"keepDays":0}'), 400);
  assert.equal((await list()).length, 2);
  // Longer than the default: they are still there after that.
  assert.equal(await change('{"keepDays":30}'), 200);
  t.mock.timers.tick(10 * 86400e3);
  await trail.sweep();
  assert.equal((await list()).length, 2);
  assert.equal((await (await call('GET', '/visits', admin)).json() as { keepDays: number }).keepDays, 30);
  // Shorter: what is too old is gone at once. One setting leaves the other alone.
  assert.equal(await change('{"keepSteps":false}'), 200);
  assert.equal(await change('{"keepDays":15}'), 200);
  assert.deepEqual((await list()).map(v => v.id), [OTHER]);
  assert.deepEqual(await trail.settings(), { keepSteps: false, keepDays: 15, fixed: [] });
  // What is set in code goes before what was saved.
  const set = app(storage, { keepDays: 90 });
  assert.deepEqual(await set.trail.settings({ keepDays: 1 }), { keepSteps: false, keepDays: 90, fixed: ['keepDays'] });
  assert.equal((await set.call('PATCH', '/settings', admin, '{"keepDays":1}')).status, 409);
  assert.equal((await set.list()).length, 1);
});

test('settings that cannot be read delete nothing', async t => {
  t.mock.method(console, 'error', () => {});
  t.mock.timers.enable({ apis: ['Date'], now: 1e12 });
  const dir = await folder(), { send, trail } = app(fileStorage(dir));
  await send(batch('a1'));
  await writeFile(join(dir, 'settings.json'), '{"keepDays":9');
  t.mock.timers.tick(20 * 86400e3);
  await assert.rejects(trail.sweep());
  assert.ok(await trail.read(ID));
});

test('a visit says how much of it can be played', async () => {
  const { send, list, read } = app(fileStorage(await folder())), replay = async (id = ID) => (await list()).find(v => v.id === id)!.replay;
  // Its steps, then a moment, then steps again, also from a page that records all of it.
  await send(batch('a1', { events: [], partial: true }));
  assert.equal(await replay(), 'none');
  await send(batch('a2', { partial: true }));
  assert.equal(await replay(), 'moments');
  await send(batch('a3', { events: [], partial: true })); await send(batch('a4'));
  assert.equal(await replay(), 'moments');
  assert.equal((await read()).visit.replay, 'moments');
  // Whole at first.
  await send(batch('b1', { visit: OTHER }));
  assert.equal(await replay(OTHER), undefined);
  await send(batch('b2', { visit: OTHER, events: [], partial: true }));
  assert.equal(await replay(OTHER), 'moments');
});

test('a moment the app named is a step, no problem, and keeps the visit when there is no room for all', async () => {
  const { send, list, trail } = app(fileStorage(await folder()), { maxVisits: 2 }), id = (c: string) => c.repeat(32);
  const named = [{ at: 1000, kind: 'page', text: '/' }, { at: 1500, kind: 'moment', text: 'Payment declined' }];
  for (const [i, c] of [...'abcd'].entries()) { await send(batch('x', { visit: id(c), steps: i ? named.slice(0, 1) : named })); await new Promise(done => setTimeout(done, 3)); }
  await trail.sweep();
  const left = await list();
  assert.deepEqual(left.map(v => v.id[0]), ['d', 'a']);
  assert.deepEqual([left[1]!.errors, left[1]!.marks], [0, [{ at: 1000, kind: 'page' }, { at: 1500, kind: 'moment' }]]);
});

test('a storage that fails gives a 500, not a crash', async t => {
  const log = t.mock.method(console, 'error', () => {});
  const { send } = app({ update: () => Promise.reject(new Error('disk full')) } as unknown as Storage);
  assert.equal((await send(batch('a1'))).status, 500);
  assert.equal(log.mock.callCount(), 1);
});

test('works behind node:http, compressed and mounted anywhere', async () => {
  const trail = createBloodtrail({ storage: fileStorage(await folder()), authorize: () => true, path: 'internal/replay/' });
  const server = createServer(toNode(trail.handler)).listen(0, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  try {
    const base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
    assert.equal((await fetch(base + '/internal/replay/trail', { method: 'POST', headers: { origin: base }, body: batch('a1') })).status, 204);
    const r = await fetch(base + '/internal/replay/visits/' + ID);
    assert.equal(r.headers.get('content-encoding'), 'gzip');
    assert.equal(((await r.json()) as Recording).steps.length, 3);
    assert.equal((await fetch(base + '/internal/replay/visits/' + ID, { headers: { 'accept-encoding': 'gzip;q=0' } })).headers.get('content-encoding'), null);
    assert.equal((await fetch(base + '/api/bloodtrail/visits')).status, 404);
  } finally { server.close(); server.closeAllConnections(); }
});

test('a request that failed is a problem when the server did, or did not answer', async () => {
  const about = async (...steps: unknown[]) => {
    const { send, list } = app(fileStorage(await folder()));
    await send(batch('a1', { steps: [{ at: 1000, kind: 'click', text: 'Pay' }, ...steps] }));
    const [v] = await list();
    return [v!.errors, v!.after, v!.error, v!.marks.length];
  };
  const request = (at: number, text: string, status: unknown, took = 100) => ({ at, kind: 'request', text, status, took });
  assert.deepEqual(await about(request(1100, 'post /api/pay', 500)), [1, 'Pay', 'POST /api/pay answered 500', 1]);
  assert.deepEqual(await about(request(1100, 'GET /api/me', 0)), [1, 'Pay', 'GET /api/me got no answer', 1]);
  // Often meant, a blocked tracker, and a visitor in a tunnel.
  for (const s of [request(1100, 'GET /api/me', 401), request(1100, 'POST https://tracker.test/x', 0), request(1100, 'GET /api/me', -1)]) assert.deepEqual(await about(s), [0, '', '', 0]);
  assert.equal((await about(request(1100, 'POST https://api.test/x', 503)))[0], 1);
  // The error that came of it is the same problem, but a later one is not.
  assert.deepEqual(await about(request(1100, 'POST /api/pay', 500), { at: 1110, kind: 'error', text: 'x' }, { at: 1120, kind: 'error', text: 'y' }), [2, 'Pay', 'POST /api/pay answered 500', 2]);
  assert.equal((await about(request(1100, 'POST /api/pay', 500), { at: 2200, kind: 'error', text: 'x' }))[0], 2);
  // An answer that took long is put down to the click it was for.
  assert.equal((await about(request(13000, 'POST /api/pay', 504, 11900)))[1], 'Pay');
  assert.equal((await about(request(13000, 'POST /api/pay', 504, 100)))[1], '');
});

test('the error that came of a request can be in the next batch', async () => {
  const { send, list } = app(fileStorage(await folder()));
  await send(batch('a1', { steps: [{ at: 1000, kind: 'request', text: 'GET /x', status: 500, took: 5 }] }));
  await send(batch('a2', { steps: [{ at: 1005, kind: 'error', text: 'x' }] }));
  assert.equal((await list())[0]!.errors, 1);
});

test('what a request and an error bring along is checked too', async () => {
  const { send, read } = app(fileStorage(await folder()));
  await send(batch('a1', { steps: [{ at: 1, kind: 'request', text: 'GET /x', status: '500', took: 'long', stack: 'x' }, { at: 2, kind: 'error', text: 'x', stack: 'y'.repeat(9999), status: 500, frames: [{ file: 'made up' }] }, { at: 3, kind: 'error', text: 'x', stack: 5 }] }));
  const { steps } = await read();
  assert.deepEqual(steps[0], { at: 1, kind: 'request', text: 'GET /x', status: 0, took: 0 });
  assert.deepEqual([Object.keys(steps[1]!), steps[1]!.stack!.length], [['at', 'kind', 'text', 'stack'], 4000]);
  assert.deepEqual(steps[2], { at: 3, kind: 'error', text: 'x' });
});

test('the address of the repo goes along with a recording, and one that makes no sense is refused', async () => {
  for (const [repo, url] of [['you/app', 'https://github.com/you/app'], ['https://git.example.com/you/app.git', 'https://git.example.com/you/app'], ['https://github.com/you/app/', 'https://github.com/you/app'], [undefined, undefined]]) {
    const { send, read } = app(fileStorage(await folder()), repo ? { repo } : {});
    await send(batch('a1'));
    assert.equal((await read()).repo, url);
  }
  for (const repo of ['app', 'javascript:alert(1)//a/b', 'https://github.com/you', 'you/app?x']) assert.throws(() => app(fileStorage('x'), { repo }), /repo/);
});

/** An app that writes down what it is told. */
async function told(options: Partial<BloodtrailOptions> = {}) {
  const news: (Problem & { visit: Visit })[] = [];
  return { news, ...app(fileStorage(await folder()), { onProblem: (visit, problem) => { news.push({ ...problem, visit }); }, ...options }) };
}
const broke = (at: number, text: string) => ({ at, kind: 'error', text }), click = (at: number, text: string) => ({ at, kind: 'click', text });

test('the app is told once of each problem in a visit', async () => {
  const { send, news, read } = await told(), said = () => news.splice(0).map(p => [p.kind, p.text, p.after]);
  const sent = batch('a1');
  await send(sent);
  assert.equal(news[0]!.visit.id, ID);
  assert.deepEqual(said(), [['broke', 'card is undefined', 'Pay']]);
  // The same batch again, the same error after another click, and what the visitor has to say about it.
  await send(sent);
  await send(batch('a2', { steps: [click(3000, 'Logo'), broke(3001, 'Uncaught card is undefined'), { at: 4000, kind: 'rage', text: 'Pay' }, { at: 5000, kind: 'report', text: 'it broke' }] }));
  await send(batch('a3', { steps: [{ at: 6000, kind: 'page', text: '/' }, { at: 6001, kind: 'moment', text: 'paid' }, { at: 6002, kind: 'request', text: 'GET /x', status: 404 }] }));
  assert.deepEqual(said(), []);
  // Others, two of them at once.
  await send(batch('a4', { steps: [click(7000, 'Save'), { at: 7001, kind: 'request', text: 'PUT /api/me', status: 503 }, broke(7002, 'what came of it'), { at: 9000, kind: 'rage', text: 'Menu' }] }));
  assert.deepEqual(said(), [['broke', 'PUT /api/me answered 503', 'Save'], ['rage', 'Menu', '']]);
  const { visit } = await read();
  assert.deepEqual([visit.error, visit.errors, visit.rage, visit.more!.map(m => m.text)], ['card is undefined', 3, 'Pay', ['PUT /api/me answered 503', 'Menu']]);
});

test('a problem has the same id in every visit, and what was written has one of its own', async () => {
  const { send, news } = await told();
  await send(batch('a1', { steps: [broke(1, "Uncaught TypeError: Cannot read properties of null (reading 'vat') (app.js:3)")] }));
  await send(batch('a1', { visit: OTHER, steps: [broke(1, "TypeError: null is not an object (evaluating 'o.vat')")] }));
  await send(batch('a2', { visit: OTHER, steps: [broke(2, 'another')] }));
  assert.match(news[0]!.id, /^[0-9a-f]{16}$/);
  assert.equal(news[0]!.text, "TypeError: Cannot read properties of null (reading 'vat')");
  assert.equal(news[0]!.id, news[1]!.id);
  assert.notEqual(news[1]!.id, news[2]!.id);
  const wrote = await told();
  for (const visit of [ID, OTHER]) for (const key of ['a1', 'a2']) await wrote.send(batch(key, { visit, steps: [{ at: 1, kind: 'report', text: 'where is ' + visit[0] }] }));
  assert.deepEqual(wrote.news.map(p => [p.kind, p.text, p.id]), [['wrote', 'where is 0', ID], ['wrote', 'where is f', OTHER]]);
});

test('a visit without a second problem has nothing more in it, and one with many stops at ten', async () => {
  const { send, news, read } = await told();
  await send(batch('a1'));
  assert.ok(!('more' in (await read()).visit));
  await send(batch('a2', { steps: Array.from({ length: 300 }, (_, i) => broke(3000 + i, 'error number ' + i)) }));
  assert.equal((await read()).visit.more!.length, 9);
  assert.equal(news.length, 10);
});

test('a visit in the trash, and a server without `onProblem`, tell nothing', async () => {
  const { send, news, call, read } = await told();
  await send(batch('a1', { steps: [] }));
  await call('PATCH', '/visits/' + ID, { cookie: 'admin' }, '{"trashed":true}');
  await send(batch('a2'));
  assert.deepEqual([news.length, (await read()).visit.errors], [0, 1]);
  const quiet = await told({ onProblem: undefined });
  assert.equal((await quiet.send(batch('a1'))).status, 204);
});

test('an `onProblem` that fails or never ends does not cost the recording', async t => {
  const said = t.mock.method(console, 'error', () => {});
  for (const onProblem of [() => { throw new Error('no'); }, async () => { throw new Error('no'); }]) {
    const { send, read } = await told({ onProblem });
    assert.equal((await send(batch('a1'))).status, 204);
    assert.equal((await read()).visit.errors, 1);
  }
  assert.equal(said.mock.callCount(), 2);
  const { send, read } = await told({ onProblem: () => new Promise(() => {}) }), from = Date.now();
  assert.equal((await send(batch('a1'))).status, 204);
  const took = Date.now() - from;
  assert.ok(took > 1900 && took < 3500, String(took));
  assert.equal((await read()).visit.errors, 1);
});

test('what goes wrong in silence is a step and no problem', async () => {
  const { send, read } = app(fileStorage(await folder()));
  await send(batch('a1', { steps: [
    { at: 1, kind: 'page', text: '/' }, { at: 2, kind: 'click', text: 'Save' }, { at: 9000, kind: 'dead', text: 'Save', took: 7000 }, { at: 9001, kind: 'slow', text: '/', took: -5 },
    { at: 9002, kind: 'left', text: 'Email', took: 30, status: 9 }, { at: 9003, kind: 'console', text: 'bad', stack: 'at x (a.js:1:2)' }, { at: 9004, kind: 'request', text: 'get /x', status: 200, took: 4000 },
  ] }));
  const { visit, steps } = await read();
  assert.deepEqual([visit.errors, visit.rages, visit.reports, visit.more, visit.marks.map(m => m.kind)], [0, 0, 0, undefined, ['page']]);
  assert.deepEqual(steps.slice(2), [
    { at: 9000, kind: 'dead', text: 'Save', took: 7000 }, { at: 9001, kind: 'slow', text: '/', took: 0 }, { at: 9002, kind: 'left', text: 'Email', took: 30 },
    { at: 9003, kind: 'console', text: 'bad', stack: 'at x (a.js:1:2)' }, { at: 9004, kind: 'request', text: 'GET /x', status: 200, took: 4000 },
  ]);
});
