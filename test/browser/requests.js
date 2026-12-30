// Requests that fail.
import { browser, check, finish, server } from './setup.js';

const from = server.sent.bodies.length, steps = () => server.sent.bodies.slice(from).flatMap(body => JSON.parse(body.split('\n')[0]).steps);
const requests = () => steps().filter(s => s.kind === 'request').map(s => s.text + ' ' + s.status);
// It sends every four seconds.
const quiet = tab => tab.waitForTimeout(4300);
const tab = await (await browser.newContext()).newPage();
await tab.goto(server.origin + '/shop/kitchen.html');
await tab.waitForTimeout(300);
// What the page gets is what it would get without the recorder.
const got = await tab.evaluate(async other => {
  const name = work => work.then(a => a.status, e => e.name), xhr = (method, to, stop) => new Promise(done => {
    const r = new XMLHttpRequest();
    r.onloadend = () => done(r.status); r.open(method, to); r.setRequestHeader('X-Key', 'CANARYHEADER'); r.send('CANARYBODY'); if (stop) r.abort();
  });
  const stop = new AbortController(), own = new AbortController(), late = AbortSignal.timeout(50);
  setTimeout(() => { stop.abort(); own.abort('changed my mind'); }, 50);
  return Promise.all([
    name(fetch('/api/answers/200?ok=1')), name(fetch('/api/answers/500/CANARYWHO@example.com?token=CANARYTOKEN#CANARYHASH', { method: 'POST', body: 'CANARYBODY', headers: { 'X-Key': 'CANARYHEADER' } })),
    name(fetch(new Request('/api/answers/422', { method: 'PUT', body: 'CANARYBODY' }))), name(fetch(new URL('/api/answers/404', location.href))),
    name(fetch('/api/answers/dies')), name(fetch(other + 'x?key=CANARYKEY')), name(fetch('/api/answers/slow', { signal: stop.signal })),
    fetch('/api/answers/slow', { signal: own.signal }).catch(e => e), name(fetch('/api/answers/slow?late', { signal: late })),
    xhr('POST', '/api/answers/503?q=CANARYQUERY'), xhr('GET', '/api/answers/slow', true), xhr('GET', '/api/answers/200'),
    name(fetch('/api/bloodtrail/nothing')), name(fetch('http://[')),
  ]);
}, server.other + '/');
check(JSON.stringify(got) === JSON.stringify([200, 500, 422, 404, 'TypeError', 'TypeError', 'AbortError', 'changed my mind', 'TimeoutError', 503, 0, 200, got[12], 'TypeError']), 'the page gets its answers as it would without the recorder', '  ' + JSON.stringify(got));
await tab.waitForTimeout(300);
// One object can be used again, and tells of each time once.
await tab.evaluate(async () => { const r = new XMLHttpRequest(); for (const code of [500, 501, 200]) await new Promise(done => { r.onloadend = done; r.open('GET', '/api/answers/' + code + '/again'); r.send(); }); });
await quiet(tab);
const expected = ['GET /api/answers/404 404', 'GET /api/answers/500/again 500', 'GET /api/answers/501/again 501', 'GET /api/answers/dies 0', 'GET /api/answers/slow 0', 'GET ' + server.other + '/x 0', 'POST /api/answers/500/[email] 500', 'POST /api/answers/503 503', 'PUT /api/answers/422 422'];
check(JSON.stringify(requests().sort()) === JSON.stringify(expected), 'the requests that failed are told, once, and nothing of those called off, those that worked or our own', '  ' + requests().sort().join('\n  '));
const unseen = await tab.evaluate(async () => {
  const seen = new Promise(done => addEventListener('unhandledrejection', e => done(e.reason?.name), { once: true }));
  fetch('/api/answers/dies');
  return Promise.race([seen, new Promise(done => setTimeout(() => done('nothing'), 1000))]);
});
check(unseen === 'TypeError', 'a failed request nobody catches is still an error nobody caught', '  ' + unseen);
// An error brings the calls that led to it, once, and neither its message nor a query.
const mark = server.sent.bodies.length;
for (let i = 0; i < 2; i++) await tab.addScriptTag({ content: "function breakIt() { throw new Error('two\\nlines at a.js:1:2'); } setTimeout(breakIt);\n//# sourceURL=" + server.origin + '/pay.js?key=CANARYSOURCE' });
await quiet(tab);
const stacks = server.sent.bodies.slice(mark).flatMap(body => JSON.parse(body.split('\n')[0]).steps)
  .filter(s => s.text.startsWith('Uncaught'));
check(stacks.length === 2 && /^at breakIt \(http:\/\/localhost:\d+\/pay\.js:\d+:\d+\)$/.test(stacks[0].stack) && stacks[1].stack === undefined, 'an error brings its calls, and the same calls only once', '  ' + JSON.stringify(stacks));
check(!/CANARY/i.test(server.sent.bodies.slice(from).join('\n')), 'nothing private in what was told of them', '  ' + [...new Set(server.sent.bodies.slice(from).join('\n').match(/.{30}CANARY\w*/gi))].join('\n  '));
// On the way to another page the browser gives up what is under way.
const count = requests().length;
await tab.evaluate(() => { fetch('/api/answers/slow').catch(() => {}); const r = new XMLHttpRequest(); r.open('GET', '/api/answers/slow'); r.send(); });
await tab.goto(server.origin + '/shop/kitchen.html');
await tab.waitForTimeout(500);
check(requests().length === count, 'leaving a page that is waiting for an answer is not a failure', '  ' + requests().slice(count).join(' '));
await tab.evaluate(async () => { for (let i = 0; i < 130; i++) await fetch('/api/answers/500'); });
await quiet(tab);
check(requests().length === count + 100, 'a page tells of a hundred at most', '  ' + (requests().length - count));

await finish('Requests are told as they should be.');
