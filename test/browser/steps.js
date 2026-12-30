// Visits with only steps are not saved: their steps wait in the visitor's browser, from page to page, and are sent with
// the first moment. Every visit here has a tab of its own, and they go on at the same time.
import { browser, check, fail, finish, server } from './setup.js';

const wait = ms => new Promise(done => setTimeout(done, ms)), api = server.origin + '/api/bloodtrail';
await fetch(api + '/settings', { method: 'PATCH', body: '{"keepSteps":false}' });

async function begin(record = 'moments') {
  const context = await browser.newContext(), page = await context.newPage();
  const open = (how = record) => page.goto(server.origin + '/shop/kitchen.html?start=' + encodeURIComponent(JSON.stringify({ record: how, ask: false })), { waitUntil: 'load' });
  await open();
  await page.waitForFunction(() => window.recorder?.currentVisit());
  const visit = await page.evaluate(() => recorder.currentVisit());
  return {
    page, open, bodies: () => server.sent.bodies.filter(body => JSON.parse(body.split('\n')[0]).visit === visit),
    async saved() { const r = await fetch(api + '/visits/' + visit); return r.ok ? r.json() : null; },
  };
}
const words = steps => steps.map(s => s.kind + (s.kind === 'click' ? ' ' + s.text : '')).join();

async function quiet() {
  const { page, open, bodies, saved } = await begin();
  await page.click('#btn');
  await wait(4600);
  const asked = bodies().length;
  await page.click('#btn');
  await wait(4300);
  await open();
  await page.click('#btn');
  await wait(4300);
  check(await saved() === null, 'a visit in which nothing happens is not saved');
  check(asked === 1 && bodies().length === 1, 'and after the first answer nothing more is sent, also from the next page', '  ' + asked + ', ' + bodies().length);
}

async function later() {
  const { page, open, saved } = await begin();
  await page.click('#btn');
  await wait(4600);
  // One more that was not sent when the page is left.
  await page.click('#btn');
  await open();
  await wait(300);
  const before = await saved();
  await page.evaluate(() => { recorder.moment('declined'); });
  await wait(4600);
  await page.click('#btn');
  await wait(4300);
  const now = await saved();
  check(before === null && now && words(now.steps) === 'page,click Press,click Press,page,moment,click Press', 'when something happens after all, every step before it is there, once', '  ' + (now && words(now.steps)));
  check(now?.visit.pages === 2 && now.visit.clicks === 3 && now.visit.entry === '/shop/kitchen.html' && now.visit.replay === 'moments' && now.events.length > 1, 'and so is the replay', '  ' + JSON.stringify(now?.visit));
}

/** The first answer comes when the page is left, or never reaches it. */
async function leaving() {
  const { page, open, saved } = await begin();
  await page.click('#btn');
  await open(); await wait(200);
  await page.click('#btn');
  await open(); await wait(200);
  await page.evaluate(() => { recorder.moment('declined'); });
  await wait(4600);
  const now = await saved();
  check(now && words(now.steps) === 'page,click Press,page,click Press,page,moment', 'nothing is lost or doubled when pages are left quickly', '  ' + (now && words(now.steps)));
}

async function whole() {
  const { page, open, saved } = await begin();
  await page.click('#btn');
  await wait(4600);
  await open('all');
  await wait(4600);
  const now = await saved();
  check(now && words(now.steps) === 'page,click Press,page' && now.events.length > 1, 'a page that is recorded whole sends what waited', '  ' + (now && words(now.steps)));
}

async function hidden() {
  const { page, saved } = await begin(), act = state => page.evaluate(state => { Object.defineProperty(document, 'visibilityState', { value: state, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, state);
  await page.click('#btn');
  await act('hidden'); await wait(500); await act('visible');
  await page.click('#btn');
  await page.evaluate(() => { recorder.moment('declined'); });
  await wait(4600);
  const now = await saved();
  check(now && words(now.steps) === 'page,click Press,click Press,moment', 'what was sent while the page was hidden comes back too', '  ' + (now && words(now.steps)));
}

await Promise.all([quiet, later, leaving, whole, hidden].map(part => part().catch(e => fail(part.name + ' stopped', '  ' + e.stack))));
await finish('Visits with only steps are not saved, and nothing is lost of the others.');
