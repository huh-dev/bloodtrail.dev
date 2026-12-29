import { after } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { postgresSchema, postgresStorage } from '../src/server/index.ts';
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
