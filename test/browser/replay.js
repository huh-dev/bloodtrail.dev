// Records a scripted visit to a test page with the built recorder, plays it in the built player, and compares
// the replayed page with the visitor's at every step. It also reads everything the recorder sent, to see that
// nothing private is in it: every private text on the test page has CANARY in it.
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { forPlayer } from '../../dist/ui/rrweb.js';
import { browser, check, eventsOf, fail, finish, listen, same, server } from './setup.js';

/** Rounds of random changes. */
const ROUNDS = 40;

// The visit

const context = await browser.newContext({ viewport: { width: 1000, height: 700 } });
const page = await context.newPage();
listen(page, 'the page');
await page.goto(server.origin + '/shop/kitchen.html', { waitUntil: 'load' });

const read = () => page.evaluate(() => __read(document, true));
/** The live page after each step. */
const moments = [];
/** `settle` is how long the recorder may take to notice: fields are looked at 300 ms after something happened. */
async function step(name, act, { settle = 40, fields = true, drawing = true } = {}) {
  await act();
  await page.waitForTimeout(settle);
  moments.push({ name, compare: { fields, drawing }, ...await read() });
  // The next step is later on the clock than this moment.
  await page.waitForTimeout(10);
}
const inPage = fn => () => page.evaluate(fn);
const typing = { settle: 450 };

await step('first', () => {}, { settle: 600 });

// The page's elements
await step('add', inPage(() => { const p = document.createElement('p'); p.id = 'n1'; p.innerHTML = 'new <b>one</b> here'; stage.append(p); }));
await step('add many siblings', inPage(() => { const li = text => Object.assign(document.createElement('li'), { textContent: text }); list.prepend(li('p1'), li('p2')); list.append(li('z1'), 'loose text', li('z2')); list.children[3].after(li('m1'), li('m2')); }));
await step('remove', inPage(() => { list.children[1].remove(); list.lastChild.remove(); }));
await step('move', inPage(() => { list.prepend(list.lastElementChild); }));
await step('reorder', inPage(() => { for (const li of [...list.children].reverse()) list.append(li); }));
await step('remove and put back', inPage(() => { const n = document.getElementById('n1'); n.remove(); n.firstChild.data = 'put back '; stage.append(n); n.setAttribute('data-x', '1'); }));
await step('there and gone at once', inPage(() => { const gone = document.createElement('div'); gone.textContent = 'gone at once'; stage.append(gone); gone.remove(); const stays = document.createElement('div'); stage.append(stays); const kid = document.createElement('span'); stays.append(kid); kid.remove(); stays.textContent = 'stays'; }));
await step('add and move what was added', inPage(() => { const d = document.createElement('div'), a = document.createElement('span'), b = document.createElement('em'), c = document.createElement('u'); a.textContent = 'A'; b.textContent = 'B'; c.textContent = 'C'; stage.append(d); d.append(a, b, c); stage.prepend(b); a.append(c); }));
await step('text', inPage(() => { p1.firstChild.data = 'Changed '; p1.querySelector('b').textContent = 'bolder'; p1.lastChild.data += ' and more'; }));
await step('attributes', inPage(() => { h.className = 'inline other'; h.setAttribute('style', 'letter-spacing: 1px; color: rgb(1, 100, 1)'); h.dataset.k = 'v'; p1.removeAttribute('class'); bg.title = 'hello'; img.setAttribute('src', 'img/pic.png'); img.setAttribute('srcset', 'img/pic.png 1x'); list.hidden = true; }));
await step('attributes back', inPage(() => { list.hidden = false; h.removeAttribute('style'); p1.className = 'box'; bg.style.backgroundImage = 'url(img/dot.png)'; }));
await step('innerHTML', inPage(() => { stage.innerHTML = '<section id="sec"><h2>Title</h2><p class="late">para <a href="../x?y=1#z">link</a></p><ul><li>1</li><li>2</li></ul><input id="dyn" value="CANARYDYNVALUE"><script>var CANARYDYNSCRIPT = 1;<\/script></section>'; }));

// What may not be read
await step('mask on', inPage(() => { sec.querySelector('h2').setAttribute('data-trail-mask', ''); }), { drawing: false });
await step('mask off', inPage(() => { sec.querySelector('h2').removeAttribute('data-trail-mask'); }));
await step('block on', inPage(() => { sec.querySelector('ul').setAttribute('data-trail-block', ''); }));
await step('block off', inPage(() => { sec.querySelector('ul').removeAttribute('data-trail-block'); }));
await step('words in what is masked', inPage(() => { words.firstChild.title = 'CANARYNEWTIP'; words.children[1].value = 'CANARYNEWBUTTON'; words.children[1].setAttribute('value', 'CANARYNEWVALUE'); }));
await step('add to what is masked', inPage(() => { masked.append('CANARYMASKNEW', Object.assign(document.createElement('b'), { textContent: 'CANARYMASKEL' })); masked.firstChild.data = 'CANARYMASKCHG '; }));
await step('change what is blocked', inPage(() => { blocked.append('CANARYBLOCKNEW'); blocked.firstChild.textContent = 'CANARYBLOCKCHG'; blocked.querySelector('img').alt = 'CANARYBLOCKATTR'; }));
await step('change what can be edited', inPage(() => { edit.firstChild.data = 'CANARYEDITCHG'; edit.append(Object.assign(document.createElement('i'), { textContent: 'CANARYEDITNEW' })); }));
await step('contenteditable on', inPage(() => { p1.setAttribute('contenteditable', 'true'); }), { drawing: false });
await step('contenteditable off', inPage(() => { p1.removeAttribute('contenteditable'); }));

// Fields
await step('type', async () => { await page.click('#empty'); await page.keyboard.type('CANARYTYPED hello', { delay: 5 }); }, typing);
// The replay does not know yet what is in the password.
await step('a password being typed', async () => { await page.click('#pass'); await page.keyboard.type('CANARYPASSWORD1', { delay: 5 }); }, { ...typing, fields: false });
const typed = moments.at(-1).at;
await step('the password left', async () => { await page.click('#email'); await page.keyboard.type('CANARYMAIL@example.com'); }, typing);
const left = moments.at(-1).at;
await step('script fills fields', inPage(() => { text.value = ''; empty.value = 'CANARYSET by script'; stage.append('.'); }), typing);
await step('form reset', inPage(() => { form.reset(); stage.append('.'); }), typing);
await step('ticks', async () => { await page.click('#check2'); await page.click('#r1'); await page.click('#check'); }, typing);
await step('select', () => page.selectOption('#sel', 'one'), typing);
await step('textarea', async () => { await page.click('#area'); await page.keyboard.type(' CANARYAREATYPED'); }, typing);
await step('a field in a component', async () => { await page.locator('#sin').click(); await page.keyboard.type('CANARYSHADOWTYPED'); }, typing);
await step('a field in a frame', () => page.frameLocator('#frame').locator('#fin').fill('CANARYFRAMETYPED'), typing);

// Stylesheets
await step('insertRule', inPage(() => { const s = document.querySelector('style').sheet; s.insertRule('.box { outline: 2px solid rgb(9, 9, 9); }', 0); s.insertRule('#h { background: rgb(250, 250, 200); }', s.cssRules.length); }));
await step('deleteRule', inPage(() => { document.querySelector('style').sheet.deleteRule(0); }));
await step('a rule in a rule', inPage(() => { const s = document.querySelector('link[rel=stylesheet]').sheet, media = [...s.cssRules].find(r => r.media); media.insertRule('#p1 { color: rgb(120, 0, 120); }', 1); s.insertRule('@media (min-width: 1px) { #bg { letter-spacing: 2px; } }', s.cssRules.length); s.cssRules[s.cssRules.length - 1].insertRule('#bg { font-style: italic; }', 0); }));
await step('a rule out of a rule', inPage(() => { const s = document.querySelector('link[rel=stylesheet]').sheet; [...s.cssRules].find(r => r.media).deleteRule(0); }));
await step('more text in a stylesheet', inPage(() => { document.querySelector('style').append(' #sum { color: rgb(0, 120, 120); }'); }));
await step('other text in a stylesheet', inPage(() => { const t = document.querySelector('style').lastChild; t.data = t.data.replace('rgb(0, 120, 120)', 'rgb(120, 120, 0)'); }));
await step('a new stylesheet', inPage(() => { const el = document.createElement('style'); el.id = 'made-style'; el.textContent = '#det { margin-left: 10px; }'; document.head.append(el); el.sheet.insertRule('#det { padding-left: 6px; }', 1); }));
await step('a rule in the new stylesheet', inPage(() => { document.getElementById('made-style').sheet.insertRule('#sum { font-weight: 700; }', 0); }));
await step('a rule and text at once', inPage(() => { const el = document.getElementById('made-style'); el.sheet.insertRule('#det { border-left: 3px solid rgb(1, 1, 1); }', 0); el.append(' #scroller { outline: 1px solid rgb(3, 3, 3); }'); }));
// Libraries that write their rules as text, a few at a time. After the first time only the rules are told.
await step('a stylesheet written as text', inPage(() => { const el = document.createElement('style'); el.id = 'grow'; el.append('#det { letter-spacing: 1px; }', '#list { padding-left: 50px; }'); document.head.append(el); }));
await step('a rule written after the others', inPage(() => { grow.append('#sum { font-style: italic; }'); }));
await step('two more written after them', inPage(() => { grow.append('#scroller { margin-left: 3px; }', '#bg { letter-spacing: 5px; }'); }));
await step('one written between the others', inPage(() => { grow.insertBefore(document.createTextNode('#h { letter-spacing: 2px; }'), grow.childNodes[1]); }));
await step('two taken out', inPage(() => { grow.childNodes[2].remove(); grow.childNodes[2].remove(); }));
await step('one of them changed', inPage(() => { grow.childNodes[1].data = '#list { padding-left: 20px; }'; }));
await step('a stylesheet that loads later', inPage(() => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/late.css'; l.id = 'latelink'; document.head.append(l); }), { settle: 600 });
await step('a stylesheet made in script', inPage(() => { const s = window.sheetA = new CSSStyleSheet(); s.replaceSync('#btn { color: rgb(5, 6, 7); } #sub { color: rgb(7, 6, 5); }'); document.adoptedStyleSheets = [s]; }));
await step('rules in it', inPage(() => { sheetA.insertRule('#btn { letter-spacing: 3px; }', 2); sheetA.deleteRule(1); }));
await step('all of it replaced', inPage(() => { sheetA.replaceSync('#btn { color: rgb(50, 60, 70); }'); }));
await step('used by a component too', inPage(() => { const s = new CSSStyleSheet(); s.replaceSync('b { letter-spacing: 4px; }'); card.shadowRoot.adoptedStyleSheets = [sheetA, s]; }));
await step('no longer used by the page', inPage(() => { document.adoptedStyleSheets = []; }));

// Components
await step('a tree given later', inPage(() => { const r = host2.attachShadow({ mode: 'open' }); r.innerHTML = '<style>p { color: rgb(0, 90, 90); margin: 2px; }</style><p id="sp">late shadow</p><slot></slot>'; host2.append('light child'); }));
await step('a change in the tree', inPage(() => { const r = host2.shadowRoot; r.getElementById('sp').textContent = 'changed in shadow'; r.append(Object.assign(document.createElement('em'), { textContent: 'added' })); r.querySelector('p').setAttribute('data-q', '1'); }));
await step('out of the tree', inPage(() => { const r = host2.shadowRoot; r.querySelector('em').remove(); r.querySelector('style').sheet.insertRule('p { font-style: italic; }', 1); }));
await step('a new component with one inside', inPage(() => { const c = document.createElement('x-card'); c.id = 'card2'; c.innerHTML = '<span slot="title">Second</span>'; stage.append(c); c.shadowRoot.append(document.createElement('x-card')); }));

// Frames
const loaded = (frame, act) => new Promise(done => { frame.addEventListener('load', () => done(), { once: true }); act(); });
await page.evaluate('window.loaded = ' + loaded);
await step('a change in a frame', inPage(() => { const d = frame.contentDocument; d.getElementById('fp').textContent = 'changed in frame'; d.body.append(Object.assign(d.createElement('div'), { textContent: 'added in frame', className: 'f' })); d.body.setAttribute('data-b', '2'); }));
await step('the frame goes to another page', inPage(() => loaded(frame, () => { frame.src = 'sub/frame2.html'; })), { settle: 300 });
await step('a change in that page', inPage(() => { frame.contentDocument.getElementById('f2').textContent = 'second, changed'; }));
await step('a frame written in the page', inPage(() => { const f = document.createElement('iframe'); f.id = 'made'; f.width = 200; f.height = 40; f.srcdoc = '<!doctype html><p id="sd" style="margin:0;color:rgb(0,0,99)">from srcdoc</p>'; return loaded(f, () => stage.append(f)); }), { settle: 200 });
await step('the frame moved', inPage(() => { const f = document.getElementById('made'); return loaded(f, () => stage.prepend(f)); }), { settle: 200 });
await step('the frame removed', inPage(() => { document.getElementById('made').remove(); }));

// Drawings
await step('new parts of a drawing', inPage(() => {
  const NS = 'http://www.w3.org/2000/svg', make = name => document.createElementNS(NS, name);
  const circle = make('circle'), g = make('g'), foreign = make('foreignObject'), inside = document.createElement('div'), second = make('svg');
  circle.setAttribute('cx', 50); circle.setAttribute('cy', 15); circle.setAttribute('r', 6); circle.setAttribute('fill', 'url(#g)');
  foreign.setAttribute('width', 20); foreign.setAttribute('height', 10); inside.textContent = 'in'; foreign.append(inside);
  g.append(foreign, make('path')); svg.append(circle, g);
  fo.append(Object.assign(document.createElement('span'), { textContent: 'html in svg' }));
  second.setAttribute('width', 20); second.setAttribute('height', 20); second.innerHTML = '<rect width="20" height="20" fill="rgb(0,200,0)"/>'; stage.append(second);
}));

// Scrolling, the window, and what opens
await step('the page scrolled', inPage(() => { scrollTo(0, 300); }), typing);
await step('an element scrolled', inPage(() => { scroller.scrollTop = 120; }), typing);
await step('the window made smaller', () => page.setViewportSize({ width: 800, height: 600 }), { settle: 600 });
await step('a dialog', inPage(() => { dlg.showModal(); }));
await step('the dialog closed', inPage(() => { dlg.close(); }));
await step('details opened', () => page.click('#sum'), { settle: 300 });
await step('the pointer', async () => { await page.mouse.move(100, 100); await page.mouse.move(300, 250, { steps: 12 }); await page.click('#btn'); await page.dblclick('#h'); }, { settle: 700 });

for (let round = 0; round < ROUNDS; round++) await step('random changes ' + round, () => page.evaluate(seed => window.__fuzz(seed), round), { settle: 25, drawing: false });

// Something after the last step, and nothing after it: a jump to the end has to draw the very last event too.
await page.evaluate(() => { stage.append('the end'); });
await page.waitForTimeout(100);
const end = { name: 'the end', compare: { fields: true, drawing: true }, ...await read() };
// The recorder sends every four seconds.
await page.waitForTimeout(4700);

// What was sent

const bodies = [...server.sent.bodies], text = bodies.join('\n'), raw = eventsOf(bodies);
const visit = JSON.parse(bodies[0].split('\n')[0]).visit;
const kinds = {};
for (const e of raw) { const kind = e.type === 3 ? '3.' + e.data.source : String(e.type); kinds[kind] = (kinds[kind] ?? 0) + 1; }
console.log('      sent ' + server.sent.bytes + ' bytes, ' + text.length + ' before they were compressed, in ' + raw.length + ' events ' + JSON.stringify(kinds));

const canaries = [...new Set(text.match(/CANARY\w*/gi) ?? [])];
check(!canaries.length, 'nothing private in what was sent', '  ' + canaries.join(', '));
for (const [kind, name] of Object.entries({ 10: 'a picture', 11: 'changes', 3.1: 'the pointer moving', 3.2: 'presses', 3.3: 'scrolling', 3.4: 'the window made smaller', 3.5: 'typing' })) if (!kinds[kind]) fail('no ' + name + ' in the recording');

// Rules written into a stylesheet as text are told as rules, without the whole stylesheet again.
{
  const during = name => { const i = moments.findIndex(m => m.name === name); return raw.filter(e => e.type === 11 && e.timestamp > moments[i - 1].at && e.timestamp <= moments[i].at); };
  const told = ['two more written after them', 'one written between the others', 'two taken out'].map(name => during(name).map(e => Object.keys(e.data).join()).join(' '));
  check(told.every(keys => keys === 'rules'), 'rules written into a stylesheet as text are sent as rules, and not the whole stylesheet again', '  ' + told.join(' | '));
}

const recording = await (await fetch(server.origin + '/api/bloodtrail/visits/' + visit)).json();
const events = forPlayer(recording.events), start = events[0].timestamp;

// Every number an event names is a node the player has at that moment, where the event says it is.
{
  const parent = new Map(), wrong = [], password = [];
  let field = 0;
  const put = (node, into) => {
    if (parent.has(node.id)) wrong.push('the number ' + node.id + ' is used twice');
    if (node.attributes?.id === 'pass') field = node.id;
    parent.set(node.id, into);
    for (const kid of node.childNodes ?? []) put(kid, node.id);
  };
  const drop = id => { for (const [kid, into] of [...parent]) if (into === id) drop(kid); parent.delete(id); };
  for (const e of events) {
    const d = e.data, at = ', ' + (e.timestamp - start) + ' ms in';
    if (e.type === 2) { parent.clear(); put(d.node, 0); }
    if (e.type !== 3) continue;
    if (d.source === 0) {
      for (const r of d.removes) {
        if (parent.get(r.id) !== r.parentId) wrong.push(r.id + ' is taken out of ' + r.parentId + ', but is in ' + parent.get(r.id) + at);
        drop(r.id);
      }
      // rrweb waits with an add until the node it goes before is there.
      const waiting = [...d.adds];
      for (let turns = waiting.length ** 2 + 1; waiting.length && turns--;) {
        const add = waiting.shift();
        if (add.nextId !== null && !parent.has(add.nextId)) { waiting.push(add); continue; }
        if (!parent.has(add.parentId)) wrong.push(add.node.id + ' is put into ' + add.parentId + ', which is not there' + at);
        if (add.nextId !== null && parent.get(add.nextId) !== add.parentId) wrong.push(add.node.id + ' is put before ' + add.nextId + ', which is elsewhere' + at);
        put(add.node, add.parentId);
      }
      if (waiting.length) wrong.push(waiting.length + ' nodes go before one that never comes' + at);
      for (const change of [...d.texts, ...d.attributes]) if (!parent.has(change.id)) wrong.push('a change to ' + change.id + ', which is not there' + at);
    } else if ([2, 3, 5].includes(d.source)) {
      if (!parent.has(d.id)) wrong.push('something happens on ' + d.id + ', which is not there' + at);
      if (d.source === 5 && d.id === field) password.push(e);
    } else if ((d.source === 8 && d.id && !parent.has(d.id)) || (d.source === 15 && !parent.has(d.id))) wrong.push('a stylesheet of ' + d.id + ', which is not there' + at);
  }
  check(!wrong.length, 'every event names a node the player has', '  ' + wrong.slice(0, 12).join('\n  '));
  const before = password.filter(e => e.timestamp <= typed), when = password.filter(e => e.timestamp > typed && e.timestamp <= left);
  check(field && !before.length && when.length === 1 && when[0].data.stars === 15, 'a password is told once, when its field is left, as a number of stars', '  ' + JSON.stringify(password.map(e => e.data)));
}

// The replay

async function open(who, query) {
  const tab = await context.newPage();
  await tab.setViewportSize({ width: 1600, height: 1100 });
  listen(tab, who);
  await tab.goto(server.origin + '/replay.html?visit=' + visit + query);
  await tab.waitForFunction(() => window.ready && window.shown(), null, { timeout: 15000 });
  await tab.waitForTimeout(400);
  return tab;
}
const at = (tab, moment) => tab.evaluate(t => window.readAt(t), moment.at - start + 1);
async function each(tab, how, list) {
  let good = 0;
  for (const moment of list) if (same(how, moment, await at(tab, moment))) good++;
  check(good === list.length, how + ': ' + good + ' of ' + list.length + ' moments are the same as the page was');
}

const rrweb = readdirSync(fileURLToPath(new URL('../../dist/browser', import.meta.url))).find(file => /^replay-.*\.js$/.test(file));
// Each in a tab of its own, at the same time.
await Promise.all([
  (async () => {
    const player = await open('the player', '');
    await each(player, 'the player, going to each step of the first half', moments.slice(0, moments.length / 2));
    await each(player, 'the player, jumping back and forth', [5, 40, 12, 70, 3, 55, 20, 90, 33, 61, 8, 100, 47].map(i => moments[i % moments.length]));
  })(),
  (async () => {
    const player = await open('the player, in the second half', '');
    await each(player, 'the player, going to each step of the second half', moments.slice(moments.length / 2));
  })(),
  (async () => {
    const direct = await open('rrweb by itself', '&direct=' + rrweb);
    await each(direct, 'rrweb changing the page directly, as when it plays', moments);
  })(),
  (async () => {
    const player = await open('the player, playing', '');
    await player.evaluate(() => window.playAll());
    await player.waitForFunction(() => window.played(), null, { timeout: (events.at(-1).timestamp - start) / 4 + 30000 });
    await player.waitForTimeout(300);
    if (same('the player, played from the start to', end, await player.evaluate(() => window.readAt(null)))) console.log('ok    the player, played from the start to the end: the same as the page was');
    await player.evaluate(() => window.readAt(0));
    if (same('the player, jumping to', end, await player.evaluate(() => window.readAt(1e12)))) console.log('ok    the player, jumping to the end: the same as the page was');
  })(),
]);

await finish('The replay is the same as the page was.');
