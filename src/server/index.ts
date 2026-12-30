import type { Recording, Visit } from '../types.ts';
import { withSource, type FindMap } from './sourcemaps.ts';
import type { Storage } from './storage.ts';
import { addBatch, overLimit, readBatch, validId, wholeSince } from './visits.ts';

export { fileStorage } from './files.ts';
export { postgresSchema, postgresStorage, type Query } from './postgres.ts';
export { toNode } from './node.ts';
export { fileSourceMaps, type FindMap } from './sourcemaps.ts';
export type { Change, Storage } from './storage.ts';
export type { StoredBatch, StoredVisit } from './visits.ts';
export type { Frame, Mark, Recording, ReplayEvent, Step, StepKind, Visit } from '../types.ts';

export interface BloodtrailOptions {
  storage: Storage;
  /** Who may watch and delete recordings. Check your own session here. Recording itself needs no permission. */
  authorize: (request: Request) => boolean | Promise<boolean>;
  /** Where the handler is mounted. Default `/api/bloodtrail`. */
  path?: string;
  /** Other sites that may send recordings, such as `https://www.example.com`. The app's own address always may. */
  origins?: string[];
  /** Visits are deleted after this many days. Default 14. */
  keepDays?: number;
  /** Only this many visits are kept. When there are more, older ones without a problem go first. Default 500. */
  maxVisits?: number;
  /** The most a single visit may take up. Default 20 MB. */
  maxVisitBytes?: number;
  /**
   * Finds the source map of a script, so errors show your own code: `fileSourceMaps('dist')`, or a function of your
   * own. Only used when a visit is opened.
   */
  sourceMap?: FindMap;
}

export interface Bloodtrail {
  /** Answers the recorder, the player and the dashboard. */
  handler: (request: Request) => Promise<Response>;
  /** Every visit, latest first, also those in the trash: they have `trashed`. `user` picks the visits of one user. */
  visits: (filter?: { user?: string }) => Promise<Visit[]>;
  read: (id: string) => Promise<Recording | null>;
  /** Deletes a visit for good, whether it is in the trash or not. False if there was no such visit. */
  remove: (id: string) => Promise<boolean>;
  /** Deletes what is too old or too many. Happens by itself while there is traffic. */
  sweep: () => Promise<void>;
}

/** The largest batch the recorder may send. */
const MAX_BODY = 4 * 1024 * 1024, DAY = 86400e3, SWEEP_EVERY = 60e3;

/** Everything in a stream, or null if there is too much of it. */
async function readAll(stream: ReadableStream<Uint8Array>): Promise<Uint8Array<ArrayBuffer> | null> {
  const reader = stream.getReader(), chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) { await reader.cancel(); return null; }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) { all.set(chunk, at); at += chunk.byteLength; }
  return all;
}

/** The body as text. `bytes` is its size unpacked, which is also what the limit is for. */
async function readBody(request: Request): Promise<{ text: string; bytes: number } | 'too much' | 'broken'> {
  if (Number(request.headers.get('content-length')) > MAX_BODY) return 'too much';
  let body = request.body ? await readAll(request.body) : new Uint8Array();
  if (body?.[0] === 0x1f && body[1] === 0x8b) {
    // Unpacked piece by piece, so a small body cannot grow without end.
    try { body = await readAll(new Blob([body]).stream().pipeThrough(new DecompressionStream('gzip'))); } catch { return 'broken'; }
  }
  return body ? { text: new TextDecoder().decode(body), bytes: body.byteLength } : 'too much';
}

export function createBloodtrail(options: BloodtrailOptions): Bloodtrail {
  const { storage, authorize, keepDays = 14, maxVisits = 500, maxVisitBytes = 20 * 1024 * 1024, sourceMap } = options;
  if (typeof authorize !== 'function') throw new Error('bloodtrail: `authorize` is missing. It decides who may watch recordings, so there is no default.');
  const path = '/' + (options.path ?? '/api/bloodtrail').replace(/^\/+|\/+$/g, '');
  const origins = new Set((options.origins ?? []).map(origin => origin.replace(/\/+$/, '')));
  let swept = 0;

  async function sweep() {
    swept = Date.now();
    await storage.expire(swept - keepDays * DAY);
    for (const v of overLimit(await storage.list(), maxVisits)) await storage.remove(v.id);
  }
  const sweepSometimes = async () => { if (Date.now() - swept > SWEEP_EVERY) await sweep(); };

  /** Browsers always send `Origin` with a POST, and pages cannot change it. */
  function maySend(request: Request, origin: string): boolean {
    if (origins.has(origin)) return true;
    let host: string;
    try { host = new URL(origin).host; } catch { return false; }
    return host === request.headers.get('host') || host === request.headers.get('x-forwarded-host');
  }

  async function take(request: Request): Promise<Response> {
    const origin = request.headers.get('origin') ?? '';
    if (!maySend(request, origin)) return new Response('This site may not send recordings. Add it to `origins`.', { status: 403 });
    // So the recorder on another listed site can see how it went.
    const headers = { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Cache-Control': 'no-store' };
    const answer = (status: number) => new Response(null, { status, headers });
    const body = await readBody(request);
    if (body === 'too much') return answer(413);
    if (body === 'broken') return answer(400);
    const batch = readBatch(body.text);
    if (!batch) return answer(400);
    let full = false, isNew = false;
    await storage.update(batch.visit, found => {
      // This can run more than once.
      full = false; isNew = !found;
      if (found?.keys.includes(batch.key)) return null;
      full = (found?.bytes ?? 0) + body.bytes > maxVisitBytes;
      if (full) return null;
      return { visit: addBatch(found, batch, Date.now(), body.bytes), batch: { key: batch.key, steps: batch.steps, events: batch.events } };
    });
    if (full) return answer(413);
    if (isNew) await sweepSometimes();
    return answer(204);
  }

  async function visits(filter: { user?: string } = {}) {
    const all = await storage.list();
    return filter.user === undefined ? all : all.filter(v => v.user === filter.user);
  }
  async function read(id: string): Promise<Recording | null> {
    const found = validId(id) ? await storage.read(id) : null;
    if (!found) return null;
    // Things in the same millisecond can be in two batches, and a storage gives those in any order.
    const turn = (key: string) => Number(/\d+$/.exec(key)?.[0] ?? 0);
    found.batches.sort((a, b) => turn(a.key) - turn(b.key));
    const steps = found.batches.flatMap(b => b.steps).sort((a, b) => a.at - b.at);
    return {
      visit: found.visit,
      steps: sourceMap ? await withSource(steps, sourceMap) : steps,
      events: found.batches.flatMap(b => b.events).sort((a, b) => a.timestamp - b.timestamp),
    };
  }
  const remove = async (id: string) => validId(id) && storage.remove(id);
  /** Moves a visit to the trash, or back. False if there was no such visit. */
  async function trash(id: string, into: boolean): Promise<boolean> {
    let there = false;
    if (validId(id)) await storage.update(id, found => {
      there = !!found;
      if (!found || !!found.visit.trashed === into) return null;
      const { trashed: _, ...visit } = found.visit;
      return { visit: { ...found, visit: into ? { ...visit, trashed: Date.now() } : visit }, batch: null };
    });
    return there;
  }
  /** What a request asks to change about a visit. Null if it makes no sense. */
  async function readChange(request: Request): Promise<{ trashed: boolean } | null> {
    const body = await readBody(request);
    if (typeof body === 'string') return null;
    try {
      const { trashed } = JSON.parse(body.text) as { trashed?: unknown };
      return typeof trashed === 'boolean' ? { trashed } : null;
    } catch { return null; }
  }

  // Not compressed here: frameworks do that, and some would do it twice. `toNode` does it for the rest.
  const json = (value: unknown) => new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });

  async function answer(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url), at = pathname.lastIndexOf(path);
    const [route, id, ...rest] = at < 0 ? [] : pathname.slice(at + path.length).split('/').filter(Boolean);
    const { method } = request, missing = () => new Response(null, { status: 404 });
    if (route === 'trail' && id === undefined) return method === 'POST' ? take(request) : new Response(null, { status: 405, headers: { Allow: 'POST' } });
    if ((route !== 'visits' && route !== 'trash') || rest.length || (route === 'trash' && id !== undefined)) return missing();
    if (!await authorize(request)) return new Response('You may not watch recordings.', { status: 403, headers: { 'Cache-Control': 'no-store' } });
    if (route === 'trash') {
      if (method !== 'DELETE') return new Response(null, { status: 405, headers: { Allow: 'DELETE' } });
      for (const v of await visits()) if (v.trashed) await remove(v.id);
      return new Response(null, { status: 204 });
    }
    if (id === undefined && method === 'GET') {
      await sweepSometimes();
      const all = await visits();
      // `since` is from when on they are all there, so that nothing is counted for days that are not.
      return json({ visits: all, since: Math.max(Date.now() - keepDays * DAY, wholeSince(all, maxVisits)) });
    }
    if (id !== undefined && method === 'GET') {
      const recording = await read(id);
      return recording ? json(recording) : missing();
    }
    // PATCH, because a browser never sends one to another site without asking that site first.
    if (id !== undefined && method === 'PATCH') {
      const change = await readChange(request);
      if (!change) return new Response(null, { status: 400 });
      return await trash(id, change.trashed) ? new Response(null, { status: 204 }) : missing();
    }
    if (id !== undefined && method === 'DELETE') return await remove(id) ? new Response(null, { status: 204 }) : missing();
    return new Response(null, { status: 405 });
  }

  return {
    async handler(request) {
      try { return await answer(request); } catch (error) {
        console.error('bloodtrail:', error);
        return new Response(null, { status: 500 });
      }
    },
    visits, read, remove, sweep,
  };
}
