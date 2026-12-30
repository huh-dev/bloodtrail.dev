import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ReplayEvent } from '../src/types.ts';
import { forPlayer, restsOf } from '../src/ui/rrweb.ts';
import { CHANGE, PICTURE, REST, type Change, type Doc, type Picture, type Sent } from '../src/wire.ts';

interface Built { type: number; id: number; rootId?: number; tagName?: string; attributes?: Record<string, string>; textContent?: string; childNodes?: Built[]; isSVG?: true; isCustom?: true; isShadow?: true; isShadowHost?: true; compatMode?: string; name?: string }
interface Step { source: number; adds: { parentId: number; nextId: number | null; node: Built }[]; removes: object[]; texts: object[]; attributes: object[]; isAttachIframe?: true; [more: string]: unknown }

const BASE = 'https://shop.example/a/b/page';
const meta = (base = BASE): ReplayEvent => ({ type: 4, timestamp: 1000, data: { href: '/a/b/page', base, width: 800, height: 600 } });
const page = (kids: Sent[], more: Partial<Doc> = {}): Doc => ({ doc: ['html', '', ''], kids: [['html', 0, ['head', 0], ['body', 0, ...kids]]], ...more });
const picture = (kids: Sent[], more: Partial<Picture> = {}): ReplayEvent => ({ type: PICTURE, timestamp: 1001, data: { page: page(kids), x: 0, y: 0, ...more } });
const change = (data: Change, at = 2000): ReplayEvent => ({ type: CHANGE, timestamp: at, data });
/** The page as rrweb's player gets it: the document, and every node in it by its number. */
function played(events: ReplayEvent[]) {
  const out = forPlayer(events), full = out.find(e => e.type === 2)!.data as { node: Built; initialOffset: object };
  const byId = new Map<number, Built>();
  const walk = (n: Built) => { byId.set(n.id, n); n.childNodes?.forEach(walk); };
  walk(full.node);
  const steps = out.filter(e => e.type === 3).map(e => e.data as Step);
  for (const s of steps) if (s.source === 0) for (const a of s.adds) walk(a.node);
  return { out, full, byId, steps, body: full.node.childNodes![1]!.childNodes![1]! };
}

test('a recording from before is given to the player as it is', () => {
  const old: ReplayEvent[] = [{ type: 4, timestamp: 1, data: { href: '/', width: 1, height: 1 } }, { type: 2, timestamp: 2, data: { node: {} } }, { type: 3, timestamp: 3, data: { source: 0 } }];
  assert.equal(forPlayer(old), old);
});

test('nodes are numbered as they are written: an element, its own tree, what is in it, its frame', () => {
  const frame: Doc = { doc: 0, quirks: 1, kids: [['html', 0, ['body', 0, 'in the frame']]] };
  const { full, byId, body, steps } = played([meta(), picture([
    { el: ['x-card', { id: 'c' }, 'light'], shadow: [['b', 0, 'dark']] },
    { el: ['iframe', { width: '10' }], frame },
    'last',
  ])]);
  assert.deepEqual([full.node.id, full.node.childNodes![0]!.id, full.node.childNodes![0]!.name, full.node.childNodes![1]!.id], [1, 2, 'html', 3]);
  assert.equal(body.id, 5);
  const card = byId.get(6)!;
  assert.deepEqual([card.tagName, card.isShadowHost, card.isCustom], ['x-card', true, true]);
  // In its own tree: 7 and the text 8. Then what is in it, 9.
  assert.deepEqual(card.childNodes!.map(n => [n.id, n.isShadow ?? false, n.tagName ?? n.textContent]), [[7, true, 'b'], [9, false, 'light']]);
  assert.deepEqual([byId.get(8)!.textContent, byId.get(8)!.isShadow], ['dark', undefined]);
  assert.equal(byId.get(10)!.tagName, 'iframe');
  // The frame's document is 11, and comes to the player by itself, after the page.
  assert.equal(byId.get(15)!.textContent, 'last');
  assert.equal(steps.length, 1);
  const [attach] = steps;
  assert.deepEqual([attach!.isAttachIframe, attach!.adds[0]!.parentId, attach!.adds[0]!.node.id, attach!.adds[0]!.node.compatMode], [true, 10, 11, 'BackCompat']);
  assert.deepEqual([byId.get(14)!.textContent, byId.get(14)!.rootId, byId.get(12)!.rootId], ['in the frame', 11, 11]);
  // Nothing in the page itself says which document it is in.
  assert.equal(card.rootId, undefined);
});

test('addresses are made whole, from the page, from the stylesheet and from the frame', () => {
  const frame: Doc = { doc: ['html', '', ''], base: 'https://shop.example/frames/one', kids: [['html', 0, ['body', 0, ['img', { src: 'pic.png' }]]]] };
  const { byId } = played([meta(), picture([
    ['img', { src: '../pic.png', srcset: 'a.png 1x, /b,c.png 2x', alt: 'x' }],
    ['a', { href: '#top' }],
    ['div', { style: 'background: url(bg.png)' }],
    ['link', { rel: 'stylesheet', href: '/css/site.css', _cssText: 'a { background: url("../img/x.png") } b { background: url(data:image/png;base64,AA) }' }],
    ['style', { _cssText: 'p { background: url(y.png) }' }],
    { el: ['iframe', { src: '/frames/one', srcdoc: '<p>', name: 'f' }], frame },
    ['video', { autoplay: '', poster: 'p.jpg' }],
  ])]);
  assert.deepEqual(byId.get(6)!.attributes, { src: 'https://shop.example/a/pic.png', srcset: 'https://shop.example/a/b/a.png 1x, https://shop.example/b,c.png 2x', alt: 'x' });
  assert.deepEqual(byId.get(7)!.attributes, { href: '#top' });
  assert.deepEqual(byId.get(8)!.attributes, { style: 'background: url("https://shop.example/a/b/bg.png")' });
  // A stylesheet's own addresses start from the stylesheet. The player makes a <style> of it, with no address to fetch.
  assert.deepEqual(byId.get(9)!.attributes, { _cssText: 'a { background: url("https://shop.example/img/x.png") } b { background: url("data:image/png;base64,AA") }' });
  assert.deepEqual(byId.get(10)!.attributes, { _cssText: 'p { background: url("https://shop.example/a/b/y.png") }' });
  // A frame is never loaded by the player, and nothing begins to play.
  assert.deepEqual(byId.get(11)!.attributes, { name: 'f' });
  assert.equal(byId.get(16)!.attributes!.src, 'https://shop.example/frames/pic.png');
  assert.deepEqual(byId.get(17)!.attributes, { poster: 'https://shop.example/a/b/p.jpg' });
});

test('what is drawn as SVG is told from where it is', () => {
  const { byId, steps } = played([meta(), picture([
    ['svg', { viewBox: '0 0 1 1' }, ['g', 0, ['foreignObject', 0, ['div', 0, ['svg', 0]]]]],
    ['font-face', 0], ['a b', 0],
  ]), change({ at: 13, adds: [[6, 0, { el: ['circle', { r: '1' }], svg: 1 }], [8, 0, ['p', 0]]] })]);
  assert.deepEqual([6, 7, 8, 9, 10].map(id => !!byId.get(id)!.isSVG), [true, true, true, false, true]);
  // A name with a hyphen that is no component, and a name no element can have.
  assert.deepEqual([byId.get(11)!.isCustom, byId.get(12)!.tagName], [undefined, 'div']);
  const [added] = steps;
  assert.deepEqual(added!.adds.map(a => [a.node.id, a.node.tagName, !!a.node.isSVG]), [[13, 'circle', true], [14, 'p', false]]);
});

test('what changes: taken out, put in one node at a time, attributes and text', () => {
  const { steps } = played([meta(), picture([['ul', 0, ['li', 0, 'a']], { el: ['x-card', 0], shadow: [['b', 0]] }]), change({
    at: 11,
    removes: [[6, 7], [-9, 10]],
    adds: [[6, 0, ['li', { class: 'new' }, 'b', ['i', 0, 'c']]], [6, 11, 'text first'], [-9, 0, ['em', 0]]],
    attrs: [[6, 'class', 'list'], [6, 'hidden', null], [5, 'style', 'background: url(x.png)'], [5, '_cssText', 'ignored']],
    texts: [[8, 'changed']],
  })]);
  assert.equal(steps.length, 1);
  const [s] = steps;
  assert.deepEqual(s!.removes, [{ parentId: 6, id: 7 }, { parentId: 9, id: 10, isShadow: true }]);
  // rrweb's player takes an element first and then what is in it, each as an add of its own.
  assert.deepEqual(s!.adds.map(a => [a.parentId, a.nextId, a.node.id, a.node.tagName ?? a.node.textContent, a.node.childNodes?.length ?? null, a.node.isShadow ?? false]), [
    [6, null, 11, 'li', 0, false], [11, null, 12, 'b', null, false], [11, null, 13, 'i', 0, false], [13, null, 14, 'c', null, false],
    [6, 11, 15, 'text first', null, false],
    [9, null, 16, 'em', 0, true],
  ]);
  assert.deepEqual(s!.attributes, [{ id: 6, attributes: { class: 'list', hidden: null } }, { id: 5, attributes: { style: 'background: url("https://shop.example/a/b/x.png")' } }]);
  assert.deepEqual(s!.texts, [{ id: 8, value: 'changed' }]);
});

test('a frame that goes to another page is given its new document', () => {
  const next: Doc = { doc: ['html', '', ''], base: 'https://shop.example/other/', kids: [['html', 0, ['body', 0, ['img', { src: 'x.png' }]]]] };
  const { steps, byId } = played([meta(), picture([['iframe', 0]]), change({ at: 7, adds: [[6, 0, next]] }), change({ at: 12, adds: [[10, 0, ['img', { src: 'y.png' }], 7]] }, 3000)]);
  assert.equal(steps.length, 2);
  assert.deepEqual([steps[0]!.isAttachIframe, steps[0]!.adds[0]!.parentId, steps[0]!.adds[0]!.node.id], [true, 6, 7]);
  assert.equal(byId.get(11)!.attributes!.src, 'https://shop.example/other/x.png');
  // Later changes inside it know which document they are in, and where its addresses start.
  assert.deepEqual([steps[1]!.adds[0]!.node.rootId, steps[1]!.adds[0]!.node.attributes!.src], [7, 'https://shop.example/other/y.png']);
});

test('rules and stylesheets made in script', () => {
  const { out } = played([meta(), picture([{ el: ['x-card', 0], shadow: [] }], { sheets: [[1, ['a { color: red; }', 'b { color: blue; }']]], adopt: [[1, [1]], [-6, [1]]] }), change({
    rules: [[4, 2, 'p { margin: 0; }'], [4, [1, 0]], [-1, null, 'i { top: 0; }']],
    sheets: [[2, []]], adopt: [[1, [1, 2]]],
  })]);
  const styles = out.filter(e => e.type === 3).map(e => e.data as Record<string, unknown>).filter(d => d.source === 15 || d.source === 8);
  assert.deepEqual(styles, [
    // A sheet goes with the first that uses it.
    { source: 15, id: 1, styleIds: [1], styles: [{ styleId: 1, rules: [{ rule: 'a { color: red; }', index: 0 }, { rule: 'b { color: blue; }', index: 1 }] }] },
    { source: 15, id: 6, styleIds: [1], styles: [] },
    { source: 15, id: 1, styleIds: [1, 2], styles: [{ styleId: 2, rules: [] }] },
    { source: 8, id: 4, adds: [{ rule: 'p { margin: 0; }', index: 2 }] },
    { source: 8, id: 4, removes: [{ index: [1, 0] }] },
    { source: 8, styleId: 1, replaceSync: 'i { top: 0; }' },
  ]);
});

test('addresses in rules start from the page', () => {
  const { out } = played([meta(), picture([], { sheets: [[1, ['a { background: url(a.png); }']]], adopt: [[1, [1]]] }), change({ rules: [[4, 0, 'b { background: url(\'../b.png\'); }'], [-1, null, 'i { background: url(/c.png); }']] })]);
  const styles = out.filter(e => e.type === 3).map(e => e.data as { styles?: { rules: { rule: string }[] }[]; adds?: { rule: string }[]; replaceSync?: string });
  assert.deepEqual([styles[0]!.styles![0]!.rules[0]!.rule, styles[1]!.adds![0]!.rule, styles[2]!.replaceSync], [
    'a { background: url("https://shop.example/a/b/a.png"); }', 'b { background: url("https://shop.example/a/b.png"); }', 'i { background: url("https://shop.example/c.png"); }',
  ]);
});

test('where addresses start from can change, and a new picture starts the numbers again', () => {
  const { out } = played([meta(), picture([]), change({ base: 'https://shop.example/new/', at: 6, adds: [[5, 0, ['img', { src: 'x.png' }]]] }),
    meta('https://shop.example/later/'), { ...picture([['img', { src: 'z.png' }]]), timestamp: 5000 }]);
  const steps = out.filter(e => e.type === 3).map(e => e.data as Step);
  assert.equal(steps[0]!.adds[0]!.node.attributes!.src, 'https://shop.example/new/x.png');
  const again = out.filter(e => e.type === 2)[1]!.data as { node: Built };
  const img = again.node.childNodes![1]!.childNodes![1]!.childNodes![0]!;
  assert.deepEqual([again.node.id, img.id, img.attributes!.src], [1, 6, 'https://shop.example/later/z.png']);
});

test('what cannot be read is left out, and the rest is played', () => {
  const junk = [null, 7, 'text', [], { page: null }, { page: { doc: 0, kids: [[7]] } }, { adds: [[1, 0, { el: 'no' }]] }, { adds: 'no', removes: [7, [1, 2]], attrs: [[1, {}, 'x'], 'no'], texts: [null], rules: ['x'], sheets: 'x', adopt: [7] }];
  const events: ReplayEvent[] = [meta(), picture([['p', { ['__proto__' as string]: 'x', title: 7 as unknown as string, id: 'ok' }]])];
  for (const data of junk) for (const type of [PICTURE, CHANGE]) events.push({ type, timestamp: 3000, data: data as object });
  events.push(change({ texts: [[6, 'still here']] }, 4000));
  let out: ReplayEvent[] = [];
  assert.doesNotThrow(() => { out = forPlayer(events); });
  assert.deepEqual((out.find(e => e.type === 2)!.data as { node: Built }).node.childNodes![1]!.childNodes![1]!.childNodes![0]!.attributes, { id: 'ok' });
  assert.deepEqual((out.at(-1)!.data as Step).texts, [{ id: 6, value: 'still here' }]);
  // Never an event the player cannot take: every one has a kind, a time and data.
  for (const e of out) assert.ok(typeof e.type === 'number' && typeof e.timestamp === 'number' && typeof e.data === 'object' && e.data !== null);
});

test('what was not recorded is from where it stops to the next picture, and is no event for the player', () => {
  const at = (type: number, timestamp: number): ReplayEvent => ({ type, timestamp, data: {} });
  const events = [at(4, 2000), at(PICTURE, 2001), at(CHANGE, 3000), at(4, 3500), at(PICTURE, 3501), at(REST, 4000), at(REST, 4100), at(4, 9000), at(PICTURE, 9001), at(REST, 9500)];
  assert.deepEqual(restsOf(events, 1000, 12000), [{ from: 1000, to: 2000 }, { from: 4000, to: 9000 }, { from: 9500, to: 12000 }]);
  assert.deepEqual(restsOf(events.slice(0, 5), 2000, 3501), []);
  assert.deepEqual(restsOf([], 1000, 2000), [{ from: 1000, to: 2000 }]);
  assert.ok(!forPlayer([meta(), picture([]), at(REST, 5000)]).some(e => e.type === REST));
});
