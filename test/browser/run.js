// Tests the built recorder and the built player in Chrome. Each part has a server and a browser of its own, and they
// run at the same time. Name one to run only that:
//
//   npm run test:browser
//   node test/browser/run.js replay
//
// Needs Chrome, and playwright-core to drive it, which is not among the dependencies:
// `npm install --no-save playwright-core`. Set CHROME to the path of a Chromium to use that one.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PARTS = ['replay', 'moments', 'phone', 'visits', 'requests', 'away', 'steps', 'signs', 'choose'];
const picked = process.argv.slice(2), parts = picked.length ? PARTS.filter(part => picked.includes(part)) : PARTS;

const bad = await Promise.all(parts.map((part, i) => new Promise(done => {
  // Two ports for each: the page, and another site.
  const run = spawn(process.execPath, [fileURLToPath(new URL(part + '.js', import.meta.url))], { env: { ...process.env, TEST_PORT: String(4711 + i * 2) } });
  let said = '';
  for (const out of [run.stdout, run.stderr]) out.on('data', text => { said += text; });
  run.on('close', code => { console.log('\n' + part + '\n\n' + said.trimEnd()); done(code ? part : ''); });
})));
const broken = bad.filter(Boolean);
console.log(broken.length ? '\nNot right: ' + broken.join(', ') : '\nAll of it is right.');
process.exit(broken.length || !parts.length ? 1 : 0);
