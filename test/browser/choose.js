// How much is recorded: a share of the visits, and none that are too short.
import { browser, check, fail, finish, server } from './setup.js';

const wait = ms => new Promise(done => setTimeout(done, ms));
const url = (options, page = 'a') => server.origin + '/signs/' + page + '.html?start=' + encodeURIComponent(JSON.stringify(options));
const tab = async () => (await browser.newContext()).newPage();
const visitOf = page => page.evaluate(() => recorder.currentVisit()), sent = visit => server.sent.bodies.filter(body => visit && body.includes(visit));
const open = async (page, ...to) => { await page.goto(url(...to)); await page.waitForFunction(() => window.recorder); await wait(200); return visitOf(page); };

async function share() {
  const page = await tab();
  await page.addInitScript(() => { Math.random = () => window.name ? .05 : .5; });
  check(await open(page, { share: .1 }) === null, 'a visit outside the share is not recorded');
  await page.click('#dead');
  // Another draw would take it in.
  await page.evaluate(() => { window.name = 'lucky'; });
  check(await open(page, { share: .1 }, 'b') === null, 'nor is it from the next page');
  const visit = await open(page, { share: .6 });
  check(!!visit, 'it is once the share is large enough');
  check(await open(page, { share: .1 }, 'b') === visit, 'and then goes on on a page with a smaller one');
  check(await open(await tab(), { share: 0 }) === null && !!await open(await tab(), { share: 1 }), 'none is none, and all is all');
}

async function short() {
  const before = server.sent.bodies.length, page = await tab(), visit = await open(page, { atLeast: 6 });
  await page.click('#works');
  await wait(4500);
  await page.close();
  await wait(300);
  check(!!visit && !sent(visit).length, 'a visit that was too short is not sent, also not when it is closed', '  ' + (server.sent.bodies.length - before));
}
async function long() {
  const page = await tab(), visit = await open(page, { atLeast: 6 });
  await page.click('#works');
  await wait(3000);
  check(await open(page, { atLeast: 6 }, 'b') === visit && !sent(visit).length, 'it waits from one page to the next');
  await wait(3500);
  await page.mouse.move(50, 50); await page.mouse.move(90, 90);
  await wait(4500);
  const r = await (await fetch(server.origin + '/api/bloodtrail/visits/' + visit)).json();
  check(r.visit.pages === 2 && r.visit.clicks === 1 && r.events.filter(e => e.type === 10).length === 2, 'and is sent from the start when it is long enough', '  ' + JSON.stringify(r.visit));
}
async function matters() {
  for (const [what, how] of [['an error', () => { setTimeout(() => { throw new Error('x'); }); }], ['a moment', () => recorder.moment('Paid')]]) {
    const page = await tab(), visit = await open(page, { atLeast: 60 });
    await page.evaluate(how);
    // Only what broke is sent at once.
    await wait(4500);
    check(sent(visit).length > 0, 'a short visit with ' + what + ' is sent');
  }
}
async function idle() {
  const page = await tab();
  await page.clock.install();
  const visit = await open2(page, { atLeast: 20 });
  await page.click('#works');
  await page.clock.fastForward(31 * 60e3);
  await page.mouse.move(50, 50); await page.mouse.move(90, 90);
  await page.clock.runFor(1000);
  const next = await visitOf(page);
  for (let i = 0; i < 6; i++) { await page.clock.runFor(5000); await page.mouse.move(50 + i, 50); }
  await page.clock.runFor(5000);
  await wait(500);
  check(next !== visit && !sent(visit).length && sent(next).length > 0, 'a short visit that ended is let go, and the next one is its own', '  ' + sent(visit).length + ', ' + sent(next).length);
}
async function open2(page, options) { await page.goto(url(options)); await page.waitForFunction(() => window.recorder?.currentVisit()); return visitOf(page); }
async function moments() {
  const page = await tab(), visit = await open(page, { atLeast: 3, record: 'moments' });
  await page.click('#works');
  await wait(4500);
  const early = sent(visit).length;
  await page.click('#works');
  await wait(4500);
  const steps = sent(visit).flatMap(body => JSON.parse(body.split('\n')[0]).steps);
  check(!early && steps.filter(s => s.kind === 'click').length === 2, 'with only the moments its steps wait just the same', '  ' + early + ', ' + steps.length);
}

const went = await Promise.allSettled([share(), short(), long(), matters(), idle(), moments()]);
for (const { reason } of went) if (reason) fail(String(reason));

await finish('Only what was asked for is recorded.');
