import { appendFile, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Settings, Storage } from './storage.ts';
import { validId, type StoredBatch, type StoredVisit } from './visits.ts';

// Shared by every copy of this module: frameworks load it more than once while developing.
const LOCKS = Symbol.for('bloodtrail.locks');
const locks = ((globalThis as Record<symbol, unknown>)[LOCKS] ??= new Map()) as Map<string, Promise<unknown>>;

/** Runs work on the same file one at a time. */
function inTurn<T>(name: string, work: () => Promise<T>): Promise<T> {
  const turn = (locks.get(name) ?? Promise.resolve()).then(work, work);
  const settled = turn.then(() => {}, () => {}).then(() => { if (locks.get(name) === settled) locks.delete(name); });
  locks.set(name, settled);
  return turn;
}

const isMissing = (e: unknown) => (e as NodeJS.ErrnoException)?.code === 'ENOENT';
const orNull = <T>(work: Promise<T>): Promise<T | null> => work.catch(e => { if (isMissing(e)) return null; throw e; });

/**
 * Keeps recordings in a folder: `<id>.json` is the visit, `<id>.ndjson` has a line for each batch.
 * For one server process with a disk that stays. On serverless hosting, use `postgresStorage`.
 */
export function fileStorage(dir: string): Storage {
  const about = (id: string) => join(dir, id + '.json'), batches = (id: string) => join(dir, id + '.ndjson');
  const turn = <T>(id: string, work: () => Promise<T>) => inTurn(about(id), work);

  async function find(id: string): Promise<StoredVisit | null> {
    const text = await orNull(readFile(about(id), 'utf8'));
    if (text === null) return null;
    try { return JSON.parse(text) as StoredVisit; } catch { return null; }
  }
  async function ids(): Promise<string[]> {
    const names = await orNull(readdir(dir)) ?? [];
    return [...new Set(names.map(name => name.split('.')[0]).filter(validId))];
  }
  async function all(): Promise<{ id: string; found: StoredVisit | null }[]> {
    const out: { id: string; found: StoredVisit | null }[] = [], names = await ids();
    // A few at a time, so a long list does not run out of file handles.
    for (let i = 0; i < names.length; i += 50) out.push(...await Promise.all(names.slice(i, i + 50).map(async id => ({ id, found: await find(id) }))));
    return out;
  }
  async function drop(id: string): Promise<boolean> {
    const had = await orNull(stat(about(id))) !== null;
    // The batches first: if this stops halfway, the visit is still listed and can be deleted again.
    await rm(batches(id), { force: true });
    await rm(about(id), { force: true });
    await rm(about(id) + '.tmp', { force: true });
    return had;
  }

  return {
    update: (id, change) => turn(id, async () => {
      const next = change(await find(id));
      if (!next) return;
      await mkdir(dir, { recursive: true });
      // The line break comes first, so half a line left by a crash cannot spoil this one.
      if (next.batch) await appendFile(batches(id), '\n' + JSON.stringify(next.batch), { mode: 0o600 });
      await writeFile(about(id) + '.tmp', JSON.stringify(next.visit), { mode: 0o600 });
      await rename(about(id) + '.tmp', about(id));
    }),
    list: async () => (await all()).flatMap(({ found }) => found ? [found.visit] : []).sort((a, b) => b.last - a.last),
    read: id => turn(id, async () => {
      const found = await find(id);
      if (!found) return null;
      const seen = new Map<string, StoredBatch>();
      for (const line of (await orNull(readFile(batches(id), 'utf8')) ?? '').split('\n')) {
        if (!line) continue;
        try { const batch = JSON.parse(line) as StoredBatch; seen.set(batch.key, batch); } catch { /* half a line after a crash */ }
      }
      return { visit: found.visit, batches: [...seen.values()] };
    }),
    remove: id => turn(id, () => drop(id)),
    settings: change => inTurn(join(dir, 'settings.json'), async () => {
      const file = join(dir, 'settings.json');
      // One that is damaged is an error, not the defaults: those could delete visits that were to be kept.
      let now = JSON.parse(await orNull(readFile(file, 'utf8')) ?? '{}') as Settings;
      if (!change) return now;
      now = { ...now, ...change };
      await mkdir(dir, { recursive: true });
      await writeFile(file + '.tmp', JSON.stringify(now), { mode: 0o600 });
      await rename(file + '.tmp', file);
      return now;
    }),
    async expire(before) {
      for (const { id, found } of await all()) {
        // A crash can leave batches without a visit. Those go by the age of the file.
        const last = found?.visit.last ?? (await orNull(stat(batches(id))))?.mtimeMs ?? 0;
        if (last < before) await turn(id, () => drop(id));
      }
    },
  };
}
