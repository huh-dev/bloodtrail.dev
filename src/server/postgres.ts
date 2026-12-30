import type { Settings, Storage } from './storage.ts';
import type { StoredBatch, StoredVisit } from './visits.ts';
import type { Visit } from '../types.ts';

/** Runs one statement: `(text, params) => pool.query(text, params)`. Most Postgres clients have this. */
export type Query = (text: string, params: unknown[]) => Promise<{ rows: unknown[] } | unknown[]>;

/** The tables `postgresStorage` needs. Run this once, for example as a migration. Running it again is harmless, and adds what is new. */
export const postgresSchema = `
create table if not exists bloodtrail_visits (
  id text primary key,
  last bigint not null,
  version integer not null,
  visit text not null,
  state text not null
);
create index if not exists bloodtrail_visits_last on bloodtrail_visits (last desc);
create table if not exists bloodtrail_batches (
  visit_id text not null references bloodtrail_visits (id) on delete cascade,
  key text not null,
  batch text not null,
  primary key (visit_id, key)
);
create table if not exists bloodtrail_settings (
  id integer primary key check (id = 1),
  settings text not null
);
`;

// Saves only if nobody else saved the visit since it was read, and both tables or neither.
const SAVE = `
with saved as (
  insert into bloodtrail_visits (id, last, version, visit, state) values ($1, $2, 1, $3, $4)
  on conflict (id) do update set last = excluded.last, version = bloodtrail_visits.version + 1, visit = excluded.visit, state = excluded.state
  where bloodtrail_visits.version = $5
  returning id
)
insert into bloodtrail_batches (visit_id, key, batch) select id, $6, $7 from saved
on conflict (visit_id, key) do update set batch = excluded.batch
returning key`;

// The same without a batch. That is only ever a visit that is there already.
const SAVE_VISIT = `
update bloodtrail_visits set last = $2, version = version + 1, visit = $3, state = $4 where id = $1 and version = $5 returning id`;

/** Keeps recordings in Postgres. Create the tables with `postgresSchema` first. */
export function postgresStorage(query: Query): Storage {
  async function rows<T>(text: string, params: unknown[] = []): Promise<T[]> {
    const result = await query(text, params);
    return (Array.isArray(result) ? result : result.rows) as T[];
  }
  const parse = <T>(text: string) => JSON.parse(text) as T;

  return {
    async update(id, change) {
      for (let tries = 0; tries < 10; tries++) {
        const [row] = await rows<{ version: number; visit: string; state: string }>('select version, visit, state from bloodtrail_visits where id = $1', [id]);
        const next = change(row ? { visit: parse<Visit>(row.visit), ...parse<Omit<StoredVisit, 'visit'>>(row.state) } : null);
        if (!next) return;
        const { visit, ...state } = next.visit;
        const about = [id, visit.last, JSON.stringify(visit), JSON.stringify(state), row?.version ?? 0];
        const saved = next.batch ? await rows(SAVE, [...about, next.batch.key, JSON.stringify(next.batch)]) : await rows(SAVE_VISIT, about);
        if (saved.length) return;
      }
      throw new Error('bloodtrail: too many saves of one visit at the same time');
    },
    list: async () => (await rows<{ visit: string }>('select visit from bloodtrail_visits order by last desc')).map(r => parse<Visit>(r.visit)),
    async read(id) {
      const [row] = await rows<{ visit: string }>('select visit from bloodtrail_visits where id = $1', [id]);
      if (!row) return null;
      const batches = await rows<{ batch: string }>('select batch from bloodtrail_batches where visit_id = $1', [id]);
      return { visit: parse<Visit>(row.visit), batches: batches.map(r => parse<StoredBatch>(r.batch)) };
    },
    remove: async id => (await rows('delete from bloodtrail_visits where id = $1 returning id', [id])).length > 0,
    async settings(change) {
      // The table came later than the others, so an app can be without it.
      const [there] = await rows<{ name: string | null }>("select to_regclass('bloodtrail_settings')::text as name");
      if (!there?.name) return null;
      const [row] = await rows<{ settings: string }>('select settings from bloodtrail_settings where id = 1');
      const now = { ...row && parse<Settings>(row.settings), ...change };
      if (change) await rows('insert into bloodtrail_settings (id, settings) values (1, $1) on conflict (id) do update set settings = excluded.settings', [JSON.stringify(now)]);
      return now;
    },
    async expire(before) { await rows('delete from bloodtrail_visits where last < $1', [before]); },
  };
}
