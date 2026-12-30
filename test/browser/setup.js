// What every part of the browser test needs: the test server, a browser, and a way to say what is right and what is not.
import { serve } from './server.js';

let chromium;
try { ({ chromium } = await import('playwright-core')); } catch {
  console.error('This test drives Chrome with playwright-core, which is not installed. Get it with:\n\n  npm install --no-save playwright-core\n');
  process.exit(1);
}

export const server = await serve();
export const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: 'chrome' });

let failed = 0;
/** The same difference at many steps is told once. */
const told = new Map();
export function fail(what, detail = '') {
  failed++;
  const before = detail && told.get(detail);
  if (before) { before.push(what); return; }
  told.set(detail, [what]);
  console.log('FAIL  ' + what + (detail ? '\n' + detail : ''));
}
export const check = (ok, what, detail) => ok ? console.log('ok    ' + what) : fail(what, detail);
/** What the consoles said, which should be nothing. A field that cannot hold stars says so, and that is known. */
export const noise = [];
export function listen(page, who) {
  page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/cannot be parsed|does not conform/.test(m.text())) noise.push(who + ': ' + m.text().slice(0, 300)); });
  page.on('pageerror', e => noise.push(who + ': ' + e.message));
  page.on('response', r => { if (r.status() >= 400) noise.push(who + ': ' + r.status() + ' ' + r.url()); });
}
export const eventsOf = bodies => bodies.flatMap(body => body.split('\n').slice(1).map(line => JSON.parse(line)));

function differs(live, replayed) {
  for (let i = 0; i < Math.max(live.length, replayed.length); i++) {
    if (live[i] !== replayed[i]) return live.slice(Math.max(0, i - 2), i).map(line => '        ' + line).join('\n') + '\n    the page  ' + live[i] + '\n    replayed  ' + replayed[i];
  }
  return '';
}
/** Whether a moment of the replay is what the page was then. Both are read by `read.js`. */
export function same(how, moment, replayed) {
  const parts = [['the page', differs(moment.tree, replayed.tree)]];
  if (moment.compare.fields) parts.push(['what the fields hold', differs(moment.fields, replayed.fields)]);
  if (moment.compare.drawing) parts.push(['how it is drawn', differs(moment.drawing, replayed.drawing)], ['how far it is scrolled', moment.scroll === replayed.scroll ? '' : '    the page  ' + moment.scroll + '\n    replayed  ' + replayed.scroll]);
  const wrong = parts.filter(part => part[1]);
  if (wrong.length) fail(how + ' "' + moment.name + '"', wrong.map(([name, detail]) => '  ' + name + '\n' + detail).join('\n'));
  return !wrong.length;
}

/** Says how it went, and stops. */
export async function finish(good) {
  check(!noise.length, 'nothing in the console of the page or the players', '  ' + [...new Set(noise)].slice(0, 15).join('\n  '));
  for (const names of told.values()) if (names.length > 1) console.log('      the same as in ' + names[0] + ': ' + (names.length - 1) + ' more, to ' + names.at(-1));
  console.log(failed ? '\n' + failed + ' failed' : '\n' + good);
  await browser.close();
  await server.close();
  process.exit(failed ? 1 : 0);
}
