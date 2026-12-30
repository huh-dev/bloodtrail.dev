import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { postgresSchema, postgresStorage } from '../src/server/index.ts';
import { app, batch, STEPS } from './helpers.ts';
import { testStorage } from './storage.ts';

// A real Postgres, inside this process. Left open, it keeps the process alive.
const opened: PGlite[] = [];
after(() => Promise.all(opened.map(db => db.close())));

testStorage(async () => {
  const db = new PGlite();
  opened.push(db);
  await db.exec(postgresSchema);
  return postgresStorage((text, params) => db.query(text, params));
});

test('tables from before there were settings still work, and the settings are then set in code', async () => {
  const db = new PGlite();
  opened.push(db);
  await db.exec(postgresSchema.replace(/create table if not exists bloodtrail_settings[^;]*;/, ''));
  const { send, list, trail } = app(postgresStorage((text, params) => db.query(text, params)));
  assert.equal((await send(batch('a1', { events: [], steps: STEPS.slice(0, 2), partial: true }))).status, 204);
  assert.equal((await list()).length, 1);
  assert.deepEqual(await trail.settings({ keepSteps: false }), { keepSteps: true, keepDays: 14, fixed: ['keepSteps', 'keepDays'] });
  await db.exec(postgresSchema);
  assert.deepEqual(await trail.settings({ keepSteps: false }), { keepSteps: false, keepDays: 14, fixed: [] });
});
