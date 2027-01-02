import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Step, StepKind } from '../src/types.ts';
import { actsOf, layOut, packageOf, plainError, stampOf, wordsOf } from '../src/ui/acts.ts';

const steps = (...list: [number, StepKind, string][]): Step[] => list.map(([at, kind, text]) => ({ at, kind, text }));
const said = (list: Step[]) => actsOf(list).map(a => [wordsOf(a), stampOf(a)].filter(Boolean).join(', '));

test('the same button pressed again and again is one thing, with what broke once', () => {
  const [a, ...rest] = actsOf(steps([0, 'click', 'Pay'], [1, 'error', 'x'], [100, 'click', 'Pay'], [100, 'rage', 'Pay'], [101, 'error', 'x'], [200, 'click', 'Pay'], [201, 'error', 'y']));
  assert.equal(rest.length, 0);
  assert.deepEqual([wordsOf(a!), stampOf(a!), a!.errors, a!.tries.map(t => t.at)], ['clicked Pay 3 times', 'broke every time', ['x', 'y'], [0, 100, 200]]);
  assert.deepEqual(said(steps([0, 'click', 'Pay'], [100, 'click', 'Pay'], [101, 'error', 'x'])), ['clicked Pay 2 times, broke once']);
  assert.deepEqual(said(steps([0, 'click', 'Logo'], [100, 'click', 'Logo'], [200, 'click', 'Logo'], [200, 'rage', 'Logo'])), ['clicked Logo 3 times, kept clicking']);
});

test('going to a field, and the click that sends a form, are part of the same thing', () => {
  assert.deepEqual(said(steps([0, 'click', 'name'], [900, 'fill', 'Name'], [1000, 'click', 'Send'], [1001, 'submit', 'the form'], [9000, 'submit', 'the form'])), ['filled in name', 'clicked Send', 'sent the form']);
});

test('nothing is lost: what does not belong together stays apart', () => {
  assert.deepEqual(said(steps([0, 'page', '/'], [1, 'error', 'x'], [2, 'error', 'x'], [3, 'error', 'y'], [4, 'click', 'A'], [5, 'click', 'B'], [9000, 'error', 'x'], [9001, 'report', 'help'])),
    ['opened /', 'something broke 2 times', 'something broke', 'clicked A', 'clicked B', 'something broke', 'wrote \u201chelp\u201d']);
  assert.deepEqual(actsOf([]), []);
});

test('a place on the row and a time are each other, also for each try', () => {
  const acts = actsOf(steps([0, 'page', '/'], [1000, 'click', 'Pay'], [1100, 'click', 'Pay'], [5000, 'click', 'Pay'], [5000, 'click', 'Back'], [5000, 'page', '/b']));
  const map = layOut(acts, 8000);
  for (const t of [0, 400, 1000, 1100, 3000, 5000, 6000, 8000]) assert.ok(Math.abs(map.timeOf(map.xOf(t)) - t) < 1e-6, String(t));
  let last = -1;
  for (let t = -10; t < 9000; t += 10) { const x = map.xOf(t); assert.ok(x >= last && x <= map.width); last = x; }
  assert.equal(map.timeOf(-50), 0);
  assert.equal(map.timeOf(1e6), 8000);
  const late = layOut(acts, 4000);
  assert.equal(late.xOf(5000), late.stops.at(-1)!.x + 18);
  assert.ok(Number.isFinite(layOut([], 0).xOf(5)));
});

const request = (at: number, text: string, status: number, took = 100): Step => ({ at, kind: 'request', text, status, took });

test('a request that failed is why the click it was for broke, and so is the error that came of it', () => {
  const [a, ...rest] = actsOf([...steps([1000, 'click', 'Pay']), request(1100, 'POST /api/pay', 500), ...steps([1105, 'error', 'x'], [2000, 'click', 'Pay']), request(2100, 'POST /api/pay', 500), ...steps([2105, 'error', 'x'])]);
  assert.equal(rest.length, 0);
  assert.deepEqual([stampOf(a!), a!.causes.map(c => c.text)], ['broke every time', ['POST /api/pay answered 500', 'x']]);
});

test('an answer that comes late belongs to the click it was for, and its error with it', () => {
  const [pay, back, ...rest] = actsOf([...steps([1000, 'click', 'Pay'], [9000, 'click', 'Back']), request(13000, 'POST /api/pay', 504, 11990), ...steps([13001, 'error', 'x'])]);
  assert.equal(rest.length, 0);
  assert.deepEqual([stampOf(pay!), pay!.causes.length, stampOf(back!), back!.causes.length], ['broke', 2, '', 0]);
});

test('a request that was only refused is told where it happened, but broke nothing', () => {
  const [page, click, ...rest] = actsOf([...steps([0, 'page', '/']), request(200, 'GET /api/me', 401), ...steps([1000, 'click', 'Save']), request(1100, 'POST /api/save', 422)]);
  assert.equal(rest.length, 0);
  assert.deepEqual([page!, click!].map(a => [stampOf(a), a.errors.length, a.causes.map(c => c.text)]), [['', 0, ['GET /api/me answered 401']], ['', 0, ['POST /api/save answered 422']]]);
  // Nothing was clicked, and the server failed: that is a stop of its own, once however often it is asked.
  assert.deepEqual(said([...steps([0, 'page', '/']), request(200, 'GET /api/me', 500), request(5200, 'GET /api/me', 500)]), ['opened /', 'something broke 2 times']);
  assert.deepEqual(actsOf([request(5, 'GET /x', 404)]), []);
});

test('an error keeps the last stack it was told with, also for a later step', () => {
  const error = (at: number, stack?: string): Step => ({ at, kind: 'error', text: 'Uncaught Error: no (pay.js:1)', ...stack !== undefined && { stack } });
  const [a, b, c, d] = actsOf([...steps([0, 'click', 'A']), error(1, 'at pay (https://a.test/pay.js:1:9)'), ...steps([2, 'click', 'B']), error(3), ...steps([4, 'click', 'C']), error(5, ''), ...steps([6, 'click', 'D']), { at: 7, kind: 'error', text: 'z' }]);
  assert.deepEqual([a, b, c, d].map(a => a!.causes[0]!.frames.length), [1, 1, 0, 0]);
  assert.deepEqual([plainError(b!.causes[0]!), plainError(c!.causes[0]!)], ['Error: no', 'Error: no (pay.js:1)']);
});

test('a package is known by its folder', () => {
  const of = (file: string) => packageOf({ name: '', file, line: 1, column: 1 });
  assert.deepEqual(['src/pay.ts', 'node_modules/react-dom/x.js', 'node_modules/.pnpm/a@1/node_modules/@b/c/d.js'].map(of), ['', 'react-dom', '@b/c']);
});

test('a moment the app names is in its own words, and does not come between a click and what broke', () => {
  assert.deepEqual(said(steps([0, 'click', 'Pay'], [100, 'moment', 'Payment declined'], [200, 'error', 'x'], [9000, 'moment', 'Gave up'], [9100, 'error', 'y'])), ['clicked Pay, broke', 'Payment declined', 'Gave up', 'something broke']);
  assert.deepEqual(said(steps([0, 'moment', 'Here'], [1, 'error', 'x'])), ['Here', 'something broke']);
});

const late = (at: number, kind: StepKind, text: string, took: number): Step => ({ at, kind, text, took });

test('what is found out later is said of what it is about, and is no problem', () => {
  const acts = actsOf([...steps([0, 'page', '/'], [1000, 'click', 'Save'], [3000, 'click', 'Load']), late(4200, 'slow', '/', 4100), late(6500, 'slow', 'load', 3500), late(8000, 'dead', 'Save', 7000), ...steps([9000, 'fill', 'Email']), late(12000, 'left', 'Email', 3100)]);
  assert.deepEqual(acts.map(a => [wordsOf(a), stampOf(a), a.errors.length]), [['opened /', 'slow, 4.1 s', 0], ['clicked Save', 'nothing happened', 0], ['clicked Load', 'slow, 3.5 s', 0], ['filled in Email', 'never sent', 0]]);
});

test('what broke, and clicking on and on, say more than that nothing happened', () => {
  assert.deepEqual(said([...steps([0, 'click', 'Pay'], [10, 'error', 'x']), late(7000, 'dead', 'Pay', 7000)]), ['clicked Pay, broke']);
  assert.deepEqual(said([...steps([0, 'click', 'Pay'], [10, 'click', 'Pay'], [20, 'click', 'Pay'], [20, 'rage', 'Pay']), late(7000, 'dead', 'Pay', 7000)]), ['clicked Pay 3 times, kept clicking']);
});

test('a form that was closed in the middle of a field has that field, and one that was sent before is left alone', () => {
  assert.deepEqual(said([...steps([0, 'page', '/'], [100, 'fill', 'Name'], [200, 'submit', 'the form']), late(9000, 'left', 'Name', 500)]), ['opened /', 'filled in Name', 'sent the form', 'filled in Name, never sent']);
  // Nothing to say it of.
  assert.deepEqual(said([late(9000, 'dead', 'Gone', 500), late(9000, 'slow', '/gone', 500)]), []);
});

test('going straight back from a page is told, and being sent on by the app is not', () => {
  const went = (away: number, ...did: [number, StepKind, string][]) => said(steps([0, 'page', '/'], [1000, 'page', '/a'], ...did, [1000 + away, 'page', '/']))[1];
  assert.equal(went(3000), 'opened /a, went back');
  assert.equal(went(3000, [3900, 'click', 'Back']), 'opened /a, went back');
  assert.equal(went(3000, [2000, 'fill', 'Name'], [3900, 'click', 'Save']), 'opened /a');
  assert.equal(went(200), 'opened /a');
  assert.equal(went(15000), 'opened /a');
  assert.deepEqual(said(steps([0, 'page', '/'], [1000, 'page', '/a'], [3000, 'page', '/b'])), ['opened /', 'opened /a', 'opened /b']);
});

test('the console is with what was just done, or a stop of its own, and a slow request with its click', () => {
  const acts = actsOf([...steps([0, 'click', 'Save'], [100, 'console', 'bad']), { at: 200, kind: 'request', text: 'GET /x', status: 200, took: 3500 }, { at: 3600, kind: 'request', text: 'GET /x', status: 200, took: 3500 }, ...steps([20000, 'console', 'worse'], [20100, 'console', 'worst'])]);
  assert.deepEqual(acts.map(a => [wordsOf(a), stampOf(a), a.causes.map(c => c.text)]), [['clicked Save', '', ['bad', 'GET /x was slow']], ['an error in the console', '', ['worse', 'worst']]]);
});
