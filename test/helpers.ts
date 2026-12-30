import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after } from 'node:test';
import { createBloodtrail, type BloodtrailOptions, type Recording, type Storage, type Visit } from '../src/server/index.ts';

export const ID = '0123456789abcdef0123456789abcdef', OTHER = 'f'.repeat(32);
export const STEPS = [{ at: 1000, kind: 'page', text: '/shop' }, { at: 2000, kind: 'click', text: 'Pay' }, { at: 2001, kind: 'error', text: 'card is undefined' }];

export function batch(key: string, { visit = ID, steps = STEPS as unknown[], events = [{ type: 4, timestamp: 1000 }, { type: 2, timestamp: 1001 }] as unknown[], user = '', partial = undefined as boolean | undefined } = {}) {
  return [JSON.stringify({ visit, key, browser: 'Chrome on Mac', width: 1200, steps, user, partial }), ...events.map(e => JSON.stringify(e))].join('\n');
}
export function app(storage: Storage, options: Partial<BloodtrailOptions> = {}) {
  const trail = createBloodtrail({ storage, authorize: r => r.headers.get('cookie') === 'admin', ...options });
  const call = (method: string, path: string, headers: Record<string, string> = {}, body?: string | Uint8Array<ArrayBuffer>) => trail.handler(new Request('http://app.test/api/bloodtrail' + path, { method, headers: { host: 'app.test', ...headers }, body }));
  return {
    trail, call,
    send: (body: string | Uint8Array<ArrayBuffer>, headers: Record<string, string> = {}) => call('POST', '/trail', { origin: 'http://app.test', ...headers }, body),
    list: async () => ((await (await call('GET', '/visits', { cookie: 'admin' })).json()) as { visits: Visit[] }).visits,
    read: async (id = ID) => (await call('GET', '/visits/' + id, { cookie: 'admin' })).json() as Promise<Recording>,
  };
}

const folders: string[] = [];
export async function folder() { const dir = await mkdtemp(join(tmpdir(), 'bloodtrail-')); folders.push(dir); return dir; }
after(async () => { for (const dir of folders) await rm(dir, { recursive: true, force: true }); });
