// Trouble that throws no error: clicks nothing comes of, what is slow, forms that are never sent, and the console.
// What must not be told of is half of it. Every visit has a tab of its own, and they go on at the same time.
import { browser, check, fail, finish, server } from './setup.js';

const wait = ms => new Promise(done => setTimeout(done, ms)), A = '/signs/a.html';
async function begin(to = A, options) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(server.origin + to + (options ? '?start=' + encodeURIComponent(JSON.stringify(options)) : ''));
  await page.waitForFunction(() => window.recorder?.currentVisit());
  const visit = await page.evaluate(() => recorder.currentVisit());
  // What was not confirmed when a page closed is sent again from the next, and the server takes it once.
  return { page, steps: () => [...new Map(server.sent.bodies.map(body => JSON.parse(body.split('\n')[0])).filter(head => head.visit === visit).map(head => [head.key, head.steps])).values()].flat() };
}
const told = (steps, ...kinds) => steps().filter(s => kinds.includes(s.kind)).map(s => s.kind + ' ' + s.text).join(', ');
const near = (n, of) => n >= of && n < of + 900;

/** Clicks one thing, waits until it would have been told of, and says what was. */
async function after(id, what, expected, prepare) {
  const { page, steps } = await begin();
  await prepare?.(page);
  await page.click('#' + id);
  await wait(12800);
  const got = told(steps, 'dead', 'slow');
  check(got === expected, what, '  ' + got);
  return steps().find(s => s.kind === 'dead' || s.kind === 'slow');
}

async function clicks() {
  const [dead, late] = await Promise.all([
    after('dead', 'a button that does nothing is told of', 'dead Dead'),
    // Half of the page's own changes are over by then.
    after('late', 'one that is answered late is slow', 'slow Late', () => wait(7500)),
    after('nowhere', 'and a link that leads nowhere is dead', 'dead Nowhere'),
    after('hidden', 'nothing of what a marked one says', 'dead something hidden'),
    after('works', 'one that changes the page is not', ''),
    after('asks-late', 'nor one the server has not answered yet, which is slow', 'slow Asks late', () => wait(7500)),
    after('confirm', 'nor one the browser asks about', '', page => page.on('dialog', d => d.dismiss())),
    after('file', 'nor one that fetches a file', ''),
    after('popover', 'nor one that opens a popover', ''),
    after('focus', 'nor one that goes to a field', ''),
    after('top', 'nor one that scrolls', ''),
    after('empty', 'nor one that empties a field', '', page => page.fill('#q', 'x')),
    after('chosen', 'nor one that is chosen already', ''),
    after('mail', 'nor a link for the mail', ''),
    after('here', 'nor a link to this page', '', page => page.evaluate(() => document.getElementById('here').addEventListener('click', e => e.preventDefault()))),
    after('text', 'nor words that are no button', ''),
    after('crawl', 'nor a link to a page that is slow to come: then it is the page', 'slow /signs/b.html'),
  ]);
  check(near(dead?.took, 7000) && near(late?.took, 2600), 'with how long it was', '  ' + dead?.took + ', ' + late?.took);
}

async function impatient() {
  const { page, steps } = await begin();
  await page.click('#dead'); await page.click('#dead'); await page.click('#dead2');
  await wait(2500);
  await page.click('#works');
  await wait(4500);
  check(told(steps, 'dead', 'slow') === 'dead Dead two', 'who goes on to something else after waiting has clicked in vain, and who goes on at once has not waited', '  ' + told(steps, 'dead', 'slow'));
}

async function restless() {
  const { page, steps } = await begin();
  await page.evaluate(() => setInterval(() => document.getElementById('out').append('.'), 3000));
  await wait(7000);
  await page.click('#dead');
  await wait(6000);
  check(told(steps, 'dead', 'slow') === '', 'a page that changes by itself has not answered a click', '  ' + told(steps, 'dead', 'slow'));
}

async function requests() {
  const { page, steps } = await begin();
  await page.click('#asks');
  // Nobody is waiting for these.
  await wait(1500);
  await page.evaluate(() => { fetch('/api/answers/late/3300?own'); });
  await wait(4500);
  await page.click('#asks');
  await wait(7500);
  const slow = steps().filter(s => s.kind === 'request');
  check(slow.length === 1 && slow[0].text === 'GET /api/answers/late/3300' && slow[0].status === 200 && near(slow[0].took, 3300), 'a slow request they wait for is told once, and the page’s own is not', '  ' + JSON.stringify(slow));
}

async function pages() {
  const quick = await begin(), slow = await begin(A + '?wait=4300');
  await wait(6000);
  const got = slow.steps().filter(s => s.kind === 'slow');
  check(got.length === 1 && got[0].text === A && near(got[0].took, 4300), 'a page that was slow to show is told of', '  ' + JSON.stringify(got));
  check(told(quick.steps, 'slow') === '', 'and one that was not is not');
}

/** Fills in a form in one way or another, and then goes. */
async function form(what, expected, fill, go = page => page.click('#next')) {
  const { page, steps } = await begin();
  await fill(page);
  await go(page);
  await wait(5000);
  check(told(steps, 'left') === expected, what, '  ' + told(steps, 'left'));
}
const type = (page, id, text = 'CANARYTYPED') => page.locator('#' + id).pressSequentially(text);
async function forms() {
  const both = async page => { await type(page, 'name'); await type(page, 'email'); };
  await Promise.all([
    form('a form that is filled in and never sent is told of, with the last field', 'left Mail address', both),
    form('also when the tab is closed in the middle of it', 'left Name', page => type(page, 'name'), page => page.goto('about:blank')),
    form('and when it is taken off the page', 'left Name', page => type(page, 'name'), page => page.evaluate(() => document.getElementById('form').remove())),
    form('a marked field is not named', 'left something hidden', page => type(page, 'secret')),
    form('one that was sent is not', '', both, async page => { await page.click('#send'); await page.click('#next'); }),
    form('nor one that was sent by a request', '', both, async page => { await page.click('#save'); await wait(300); await page.click('#next'); }),
    form('nor a search', '', page => type(page, 'q')),
    form('nor one with only a choice made', '', page => page.selectOption('#kind', 'b')),
  ]);
}

async function consoles() {
  const write = () => {
    console.error('%cBad %s for %d', 'color: red', 'total', 3, { secret: 'CANARYOBJECT' });
    console.error('mail CANARY@example.com card 4242 4242 4242 4242 https://x.test/a?token=CANARYTOKEN');
    console.error('again'); console.error('again');
    console.error(new TypeError('no such thing'));
    console.error(Object.create(null), Symbol('s'));
    for (let i = 0; i < 100; i++) console.error('number ' + i);
  };
  const off = await begin(), on = await begin(A, { console: true });
  await off.page.evaluate(write); await on.page.evaluate(write);
  await wait(4500);
  check(told(off.steps, 'console') === '', 'the console is left alone when nobody asked for it');
  const got = on.steps().filter(s => s.kind === 'console');
  check(got.slice(0, 5).map(s => s.text).join('|') === 'Bad total for 3 an object|mail [email] card [number] https://x.test/a|again|TypeError: no such thing|an object Symbol(s)', 'what it says is told in words, once, without what is private', '  ' + got.slice(0, 5).map(s => s.text).join('|'));
  check(got.length === 50 && /write|eval/.test(got[3].stack) && !got[0].stack, 'an error in it brings its calls, and there are fifty at most', '  ' + got.length + ' ' + got[3]?.stack);
}

const went = await Promise.allSettled([clicks(), impatient(), restless(), requests(), pages(), forms(), consoles()]);
for (const { reason } of went) if (reason) fail(String(reason));
const all = server.sent.bodies.map(body => body.split('\n')[0]).join('\n');
check(!/CANARY/.test(all), 'nothing private in any of it', '  ' + [...new Set(all.match(/.{30}CANARY\w*/g))].join('\n  '));

await finish('What goes wrong in silence is told.');
