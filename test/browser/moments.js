// Only the moments of a visit are recorded: what is sent and when, that the replay of a moment is what the page was,
// and that nothing else leaves the browser. Every visit here has a tab of its own, and they go on at the same time.
import { browser, check, eventsOf, fail, finish, listen, same, server } from './setup.js';

const META = 4, PICTURE = 10, REST = 12;
const wait = ms => new Promise(done => setTimeout(done, ms));
const breakIt = () => { setTimeout(() => { throw new Error('it broke'); }); };

/** A tab with a visit in it. */
async function begin(record) {
  const context = await browser.newContext({ viewport: { width: 1000, height: 700 } }), page = await context.newPage();
  const address = record => server.origin + '/shop/kitchen.html?start=' + encodeURIComponent(JSON.stringify({ record, ask: false }));
  await page.goto(address(record), { waitUntil: 'load' });
  await page.waitForFunction(() => window.recorder?.currentVisit());
  const visit = await page.evaluate(() => recorder.currentVisit());
  const bodies = () => server.sent.bodies.filter(body => JSON.parse(body.split('\n')[0]).visit === visit);
  return {
    context, page, visit, bodies,
    open: record => page.goto(address(record), { waitUntil: 'load' }),
    events: () => eventsOf(bodies()).sort((a, b) => a.timestamp - b.timestamp),
    steps: () => bodies().flatMap(body => JSON.parse(body.split('\n')[0]).steps),
    recording: async () => (await fetch(server.origin + '/api/bloodtrail/visits/' + visit)).json(),
    /** The page as it is, for `same`. */
    async read(name) { await page.waitForTimeout(400); const now = { name, compare: { fields: true, drawing: true }, ...await page.evaluate(() => __read(document, true)) }; await page.waitForTimeout(10); return now; },
  };
}
/** The player with this visit in it, and what it says. */
async function play({ context, visit }) {
  const tab = await context.newPage();
  await tab.setViewportSize({ width: 1600, height: 1100 });
  listen(tab, 'the player');
  await tab.goto(server.origin + '/replay.html?visit=' + visit);
  await tab.waitForFunction(() => window.ready && !document.querySelector('#host').firstElementChild.shadowRoot.getElementById('deck').matches('[hidden], .blank'), null, { timeout: 15000 });
  await tab.waitForTimeout(400);
  const ui = () => tab.evaluate(() => {
    const root = document.querySelector('#host').firstElementChild.shadowRoot, $ = id => root.getElementById(id), shown = id => $(id).checkVisibility({ visibilityProperty: true });
    return { at: Number($('seek').value), end: Number($('seek').max), unseen: shown('unseen'), play: shown('play'), show: shown('show'), playing: $('play').getAttribute('aria-label') === 'Pause', note: $('note').textContent, said: $('skipped').textContent, stops: [...root.querySelectorAll('.words')].map(n => n.textContent), missed: root.querySelectorAll('.missed').length };
  });
  return { tab, ui, readAt: at => tab.evaluate(at => window.readAt(at), at), go: at => tab.evaluate(at => window.goTo(at), at), press: id => tab.evaluate(id => document.querySelector('#host').firstElementChild.shadowRoot.getElementById(id).click(), id) };
}
const clean = (visit, what) => { const found = visit.bodies().join('\n').match(/CANARY\w*/gi); check(!found, 'nothing private in ' + what, '  ' + [...new Set(found)].join(', ')); };

async function quiet() {
  const visit = await begin('moments'), { page } = visit;
  await page.click('#btn');
  await page.fill('#email', 'CANARY@example.com');
  await page.keyboard.press('Tab');
  await page.evaluate(() => { p1.textContent = 'HELDBACK'; });
  await page.waitForTimeout(4600);
  const { visit: about, events } = await visit.recording();
  check(!events.length && !visit.events().length && !visit.bodies().join().includes('HELDBACK'), 'a visit in which nothing goes wrong sends nothing of the page');
  check(about.replay === 'none' && about.clicks === 1 && about.pages === 1, 'its steps are there', '  ' + JSON.stringify(about));
  const player = await play(visit), first = await player.ui();
  check(!first.play && !first.show && /only its steps/.test(first.note) && first.stops.join() === 'opened /shop/kitchen.html,clicked Press,filled in a field', 'the player has its steps, and says why there is no replay', '  ' + JSON.stringify(first));
  await player.press('forth');
  check((await player.ui()).at > 0, 'its steps can be gone through');
}

async function around() {
  const BEFORE = 3000, AFTER = 2000, visit = await begin({ before: 3, after: 2 }), { page } = visit, seen = [];
  await page.evaluate(() => { stage.innerHTML = '<p>long ago</p>'; scroller.scrollTop = 120; });
  await page.click('#pass');
  await page.keyboard.type('CANARYPASS');
  await page.mouse.move(400, 300);
  await wait(3500);
  await page.evaluate(() => { stage.append('just before'); document.querySelector('style').sheet.insertRule('#stage { color: rgb(9, 90, 9); }', 0); });
  seen.push(await visit.read('just before the moment'));
  // The password is told when it is left.
  seen[0].compare.fields = false;
  await wait(500);
  const at = await page.evaluate(() => { recorder.moment('Payment declined for ida@example.com'); return Date.now(); });
  await page.evaluate(() => { stage.append(' and just after'); });
  await page.click('#email');
  seen.push(await visit.read('just after it'));
  await wait(3000);
  await page.evaluate(() => { stage.append(' HELDBACK'); });
  await wait(6500);
  const one = visit.events(), rests = () => visit.events().filter(e => e.type === REST);
  const close = (a, b, by = 150) => Math.abs(a - b) <= by;
  check(one[0]?.type === META && one[1]?.type === PICTURE && close(one[0].timestamp, at - BEFORE, 60), 'it begins as long before the moment as asked for, with a picture', '  ' + (one[0]?.timestamp - at) + ' ' + one.slice(0, 3).map(e => e.type));
  check(rests().length === 1 && close(rests()[0].timestamp, at + AFTER, 300) && one.at(-1).type === REST, 'it ends as long after it', '  ' + (rests()[0]?.timestamp - at));
  check(!visit.bodies().join().includes('HELDBACK'), 'nothing of what comes later is sent');
  check(!one.some(e => e.timestamp === one[0].timestamp && e.type === 3 && e.data.source === 2 && ![5, 6].includes(e.data.type)), 'clicks from before are not made again at the start');
  // A second one, from what was held back since.
  await page.evaluate(breakIt);
  await wait(300);
  seen.push(await visit.read('after the second moment'));
  await wait(5500);
  check(rests().length === 2 && visit.bodies().join().includes('HELDBACK'), 'a second moment in the same visit is recorded too');
  clean(visit, 'the moments');
  const { visit: about, steps, events } = await visit.recording();
  check(about.replay === 'moments' && about.marks.some(m => m.kind === 'moment') && steps.some(s => s.kind === 'moment' && s.text === 'Payment declined for [email]'), 'the visit says that only moments of it can be played, and has the one the app named', '  ' + JSON.stringify(about));
  const player = await play(visit), start = steps[0].at, first = await player.ui();
  check(!first.unseen && close(first.at, events[0].timestamp - start, 60) && first.play && first.show, 'the player opens at the first moment', '  ' + JSON.stringify(first));
  let good = 0;
  for (const moment of seen) if (same('the replay', moment, await player.readAt(moment.at - start + 1))) good++;
  check(good === seen.length, good + ' of ' + seen.length + ' times in the moments the replay is what the page was');
  const gap = rests()[0].timestamp - start;
  await player.go(gap + 1000);
  check((await player.ui()).unseen, 'between them it says that nothing was recorded');
  await player.go(0);
  check((await player.ui()).unseen && first.missed === 2, 'and before the first one', '  ' + first.missed);
  await player.go(gap - 300);
  await player.press('play');
  await player.tab.waitForFunction(() => /not recorded/.test(document.querySelector('#host').firstElementChild.shadowRoot.getElementById('skipped').textContent), null, { timeout: 4000 }).catch(() => {});
  const jumped = await player.ui();
  check(/not recorded, skipped 0:0\d/.test(jumped.said) && jumped.playing && !jumped.unseen, 'while it plays, what was not recorded is skipped', '  ' + JSON.stringify(jumped));
  await player.tab.waitForFunction(() => window.played(), null, { timeout: 15000 }).catch(() => fail('it does not play to the end'));
}

/** So much changes that the page is read again on the way, as in a long visit. */
async function long() {
  const visit = await begin({ before: 1, after: 1 }), { page } = visit;
  await page.evaluate(() => { scroller.scrollTop = 90; const s = window.sheetA = new CSSStyleSheet(); s.replaceSync('#btn { color: rgb(5, 6, 7); }'); document.adoptedStyleSheets = [s]; });
  await page.click('#pass');
  await page.keyboard.type('CANARYPASS');
  for (let i = 0; i < 12; i++) { await page.evaluate(i => { const p = document.createElement('p'); p.textContent = i + ' ' + 'x'.repeat(4e5); stage.replaceChildren(p); }, i); await wait(150); }
  await page.evaluate(() => { stage.textContent = 'small again'; });
  await wait(2300);
  const before = await visit.read('after new pictures');
  await wait(300);
  await page.evaluate(() => { recorder.moment('now'); });
  // What the recorder listens to still works, once.
  await page.evaluate(() => { sheetA.insertRule('#btn { letter-spacing: 3px; }', 1); document.querySelector('style').sheet.insertRule('#h { background: rgb(250, 250, 200); }', 0); card.shadowRoot.append('in the tree'); frame.contentDocument.body.append('in the frame'); });
  const after = await visit.read('changes after them');
  await wait(4500);
  const events = visit.events(), text = visit.bodies().join('\n');
  // Of 4.8 MB, the last picture and what may come after it (HEAVY / 2). How much that is depends on when the browser was idle.
  check(events[1]?.type === PICTURE && text.length < 2.5e6, 'what is too old is let go, and a new picture takes its place', '  ' + text.length + ' ' + events.slice(0, 4).map(e => e.type));
  check(events.filter(e => e.type === 11 && e.data.rules).flatMap(e => e.data.rules).length === 2, 'after new pictures every change is still told once', '  ' + JSON.stringify(events.filter(e => e.type === 11 && e.data.rules).map(e => e.data.rules)));
  check(!/\*{10}/.test(JSON.stringify(events[1].data.page).match(/"id":"pass"[^\]]*?\}/)?.[0] ?? '*'.repeat(10)), 'a picture taken halfway through a password does not say how long it is');
  clean(visit, 'a new picture');
  const player = await play(visit), start = (await visit.recording()).steps[0].at;
  // The password is not in the replay yet.
  for (const moment of [before, after]) { moment.compare.fields = false; if (same('the replay', moment, await player.readAt(moment.at - start + 1))) console.log('ok    the replay is what the page was, ' + moment.name); }
}

async function pages() {
  const record = { before: 5, after: 3 }, visit = await begin(record), { page } = visit;
  await page.evaluate(() => { stage.append('on the first page'); });
  await wait(1200);
  await visit.open(record);
  await wait(400);
  await page.evaluate(breakIt);
  await wait(300);
  await visit.open(record);
  await wait(400);
  await page.evaluate(() => { stage.append('on the third page'); });
  await wait(3500);
  await page.evaluate(() => { stage.append('HELDBACK'); });
  await wait(4300);
  const events = visit.events(), pictures = events.filter(e => e.type === PICTURE), text = visit.bodies().join();
  check(pictures.length === 3 && text.includes('on the first page'), 'what led to it is there from the page before too', '  ' + pictures.length + ' pictures');
  check(text.includes('on the third page') && events.filter(e => e.type === REST).length === 1 && !text.includes('HELDBACK'), 'a moment goes on, and ends, on the next page');
  clean(visit, 'three pages');
  // Back to a page the browser has kept. This browser is told not to keep any, so it is acted out.
  await page.evaluate(() => { dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })); });
  await wait(100);
  await page.evaluate(() => { dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })); });
  await wait(300);
  await page.evaluate(() => { recorder.moment('back'); });
  await wait(4300);
  check(visit.events().filter(e => e.type === PICTURE).length > 3, 'going back to a page is recorded too');
}

async function flood() {
  const visit = await begin({ before: 1, after: 1 }), { page } = visit;
  const from = await page.evaluate(() => { let n = 0; const timer = setInterval(() => { if (++n === 90) clearInterval(timer); stage.textContent = 'change ' + n; throw new Error('order ' + n + ' is not there'); }, 100); return Date.now(); });
  await wait(14000);
  const events = visit.events(), rests = events.filter(e => e.type === REST);
  check(rests.length === 3 && events.at(-1).timestamp - from < 5500, 'an error that comes again and again is three moments, and not the whole visit', '  ' + rests.length + ', until ' + (events.at(-1)?.timestamp - from));
  check(visit.steps().filter(s => s.kind === 'error').length === 90, 'and every one of them is a step');
}

async function mixed() {
  const visit = await begin('all'), { page } = visit;
  await page.evaluate(() => { stage.append('all of it'); });
  await wait(300);
  await visit.open('moments');
  await wait(300);
  await page.evaluate(() => { stage.append('HELDBACK'); });
  await wait(4500);
  const { visit: about } = await visit.recording(), events = visit.events(), text = visit.bodies().join();
  check(about.replay === 'moments' && text.includes('all of it') && !text.includes('HELDBACK') && events.at(-1).type === REST, 'one page can record all of it, and the next only moments', '  ' + JSON.stringify(about));
  // And while the page is open.
  await page.evaluate(() => { recorder.start({ record: 'all' }); stage.append('FROMHERE'); });
  await wait(4300);
  await page.evaluate(() => { recorder.start({ record: 'moments' }); stage.append('NOTTHIS'); });
  await wait(4300);
  const now = visit.bodies().join();
  check(now.includes('FROMHERE') && !now.includes('NOTTHIS') && visit.events().at(-1).type === REST, 'it can be changed while the page is open');
}

async function wrote() {
  const visit = await begin({ before: 1, after: 1 }), { page } = visit;
  await wait(1500);
  await page.evaluate(() => { stage.append('what went wrong'); });
  await wait(300);
  const opened = await page.evaluate(() => { recorder.report(); return Date.now(); });
  await wait(3000);
  await page.evaluate(() => { const root = document.querySelector('bloodtrail-ask').shadowRoot; root.querySelector('textarea').value = 'it is gone'; root.querySelector('form').requestSubmit(); });
  await wait(4300);
  const events = visit.events();
  check(Math.abs(events[0]?.timestamp - (opened - 1000)) < 100 && visit.steps().some(s => s.kind === 'report'), 'what led to a message is what was before they began to write', '  ' + (events[0]?.timestamp - opened));
}

await Promise.all([quiet, around, long, pages, flood, mixed, wrote].map(part => part().catch(e => fail(part.name + ' stopped', '  ' + e.stack))));
await finish('Moments are recorded, and nothing else.');
