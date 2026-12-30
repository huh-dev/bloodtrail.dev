// Fills the demo with made-up visits, so there is something to watch before you have made any yourself.
// `sample.jsonl` has a few recordings of the shop, one a line, with times that count from 0. They are spread over the last two weeks.
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { addBatch } from '../../dist/server/visits.js';

const DESKTOP = ['Chrome on Mac', 'Chrome on Windows', 'Firefox on Windows', 'Safari on Mac', 'Edge on Windows'], PHONE = ['Safari on iOS', 'Chrome on Android'];
/** How often each recording is used, out of the order they come in. Most visits go well. Of those with a `*` only the steps are kept, as with `record: 'moments'`. */
const MIX = ['look', 'phonelook', 'rage', 'gaveup', 'look*', 'look', 'phonepay', 'phonelook', 'title', 'look', 'gaveup', 'phonelook*', 'wrote', 'phonelook', 'back'];
/** The visits of each day, today last. The server keeps 14 days. */
const DAYS = [3, 5, 4, 7, 6, 3, 2, 5, 6, 8, 9, 7, 8, 5];
const HOUR = 3600000;
/** What the ids of the made-up visits begin with, to tell them from yours. */
const MARK = '5a3b1e00';

/** Puts the made-up visits in a storage that has none of them, and says how many. Your own are left as they are. */
export async function fill(storage, now = Date.now()) {
  if ((await storage.list()).some(v => v.id.startsWith(MARK))) return 0;
  const recordings = new Map((await readFile(new URL('sample.jsonl', import.meta.url), 'utf8')).trim().split('\n').map(line => JSON.parse(line)).map(r => [r.name, r]));
  // The same every time, so the demo looks alike for everyone.
  let seed = 7, n = 0;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = list => list[Math.floor(random() * list.length)];
  for (const [day, count] of DAYS.entries()) for (let i = 0; i < count; i++) {
    const ago = DAYS.length - 1 - day, midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    midnight.setDate(midnight.getDate() - ago);
    // Today's are a while ago, so none of them is still to come.
    const start = ago ? midnight.getTime() + (8 + random() * 14) * HOUR : now - (.2 + i * .7) * HOUR;
    // Not everyone is as quick.
    const pace = 1 + random() * .8, at = time => Math.round(start + time * pace);
    const name = MIX[n++ % MIX.length], partial = name.endsWith('*');
    const { phone, width, batches } = recordings.get(name.replace('*', ''));
    const id = MARK + randomBytes(12).toString('hex'), browser = pick(phone ? PHONE : DESKTOP), user = random() < .6 ? 'customer ' + (1001 + Math.floor(random() * 40)) : '';
    for (const [k, batch] of batches.entries()) {
      const steps = batch.steps.map(s => ({ ...s, at: at(s.at) })), events = partial ? [] : batch.events.map(e => ({ ...e, timestamp: at(e.timestamp) }));
      if (!steps.length && !events.length) continue;
      const sent = { visit: id, key: 'sample-' + k, user, browser, width, partial, steps, events };
      const got = Math.max(...steps.map(s => s.at), ...events.map(e => e.timestamp));
      await storage.update(id, found => ({ visit: addBatch(found, sent, got, JSON.stringify(batch).length), batch: { key: sent.key, steps, events } }));
    }
  }
  return n;
}
