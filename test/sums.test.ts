import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Visit } from '../src/types.ts';
import { bareOf, bunchesOf, choicesOf, commonOf, daysOf, fineOf, groupsOf, knotsOf, matches, passes, percent, sieve, troubleOf } from '../src/ui/sums.ts';
import { isWhere, keyOf, messageOf, problemsOf, sameOf } from '../src/problems.ts';

const NOW = new Date(2026, 11, 29, 15).getTime(), HOUR = 3600000;
let made = 0;
const visit = (what: Partial<Visit> = {}): Visit => ({ id: String(made++), user: '', first: 0, last: NOW, browser: 'Chrome on Mac', width: 1200, entry: '/', pages: 1, clicks: 0, rages: 0, errors: 0, error: '', after: '', rage: '', reports: 0, report: '', from: 0, to: 0, marks: [], ...what });

test('something that broke counts for more than the clicks around it', () => {
  assert.equal(troubleOf(visit({ errors: 1, rages: 2, reports: 1 })), 'broke');
  assert.equal(troubleOf(visit({ rages: 2, reports: 1 })), 'rage');
  assert.equal(troubleOf(visit({ reports: 1 })), 'wrote');
  assert.equal(troubleOf(visit()), null);
});

test('a visit is only its steps when there is nothing to replay and nothing went wrong or was named', () => {
  assert.ok(bareOf(visit({ replay: 'none' })));
  assert.ok(bareOf(visit({ replay: 'none', marks: [{ at: 0, kind: 'page' }] })));
  assert.ok(!bareOf(visit()) && !bareOf(visit({ replay: 'moments' })));
  for (const what of [{ errors: 1 }, { rages: 1 }, { reports: 1 }, { marks: [{ at: 0, kind: 'moment' as const }] }]) assert.ok(!bareOf(visit({ replay: 'none', ...what })));
});

test('the same trouble is one problem, the most common first', () => {
  const pay = { errors: 1, after: 'Pay', error: 'a' };
  const groups = groupsOf([visit({ rages: 1, rage: 'Logo' }), visit(pay), visit(), visit({ ...pay, error: 'b' }), visit(pay), visit({ errors: 1, error: 'a' })]);
  // Two errors behind one button are two problems, and so is one without a click.
  assert.deepEqual(groups.map(g => [g.kind, g.visits.length, g.visits[0]!.error]), [['broke', 2, 'a'], ['rage', 1, ''], ['broke', 1, 'b'], ['broke', 1, 'a']]);
  // What was clicked and what the browser said are never taken for each other.
  assert.notEqual(keyOf({ kind: 'broke', text: '', after: 'x' }), keyOf({ kind: 'broke', text: 'x', after: '' }));
});

test('a visit with two problems is in both, and what belongs to another problem is not one of its own', () => {
  const b = { kind: 'broke' as const, text: 'b', after: 'Save' }, two = visit({ errors: 2, error: 'a', after: 'Pay', more: [b] });
  const groups = groupsOf([two, visit({ errors: 1, error: 'b', after: 'Save' })]);
  assert.deepEqual(groups.map(g => [g.wrong.text, g.visits.length]), [['b', 2], ['a', 1]]);
  assert.ok(matches(two, 'save') && !matches(two, 'logo'));
  const kinds = (what: Partial<Visit>) => problemsOf(visit(what)).map(w => w.kind + ' ' + w.text);
  // Clicking on and on where it broke is the break. Somewhere else it is not.
  assert.deepEqual(kinds({ errors: 1, error: 'a', after: 'Pay', rages: 2, rage: 'Pay', more: [{ kind: 'rage', text: 'Logo', after: '' }], reports: 1, report: 'help' }), ['broke a', 'rage Logo']);
  assert.deepEqual(kinds({ reports: 1, report: 'help' }), ['wrote help']);
  assert.deepEqual(kinds({}), []);
  // Where in the replay it is, also when the other visits had it in another browser.
  const x = { kind: 'broke' as const, text: "Cannot read properties of null (reading 'vat')", after: '' };
  assert.ok(isWhere(x, { at: 1, kind: 'error', text: "null is not an object (evaluating 'o.vat')" }) && !isWhere(x, { at: 1, kind: 'error', text: 'a' }));
  assert.ok(isWhere({ kind: 'broke', text: 'GET /x answered 500', after: '' }, { at: 1, kind: 'request', text: 'GET /x', status: 500 }));
});

test('one bug is one problem in every browser, and for every visitor', () => {
  const alike = (...errors: string[]) => assert.deepEqual([...new Set(errors.map(sameOf))].length, 1, errors.map(sameOf).join(' | '));
  const differ = (...errors: string[]) => assert.equal(new Set(errors.map(sameOf)).size, errors.length, errors.map(sameOf).join(' | '));
  // Chrome, Firefox and Safari, each with what it puts around it.
  alike("Uncaught TypeError: Cannot read properties of undefined (reading 'number') (app-3f2a.js:36)", 'TypeError: can\'t access property "number", reply.order is undefined', "TypeError: undefined is not an object (evaluating 'reply.order.number') (app-99.js:1)", "Cannot read property 'number' of undefined");
  alike("TypeError: Cannot read properties of null (reading 'map')", "null is not an object (evaluating 'load(a, b()).items.map(x => x.id')");
  alike("TypeError: Cannot set properties of undefined (setting 'x')", "TypeError: undefined is not an object (evaluating 'a.x = 1')");
  alike('TypeError: cart.add is not a function', "TypeError: cart.add is not a function. (In 'cart.add(1)', 'cart.add' is undefined)");
  alike('ReferenceError: gtag is not defined', "ReferenceError: Can't find variable: gtag");
  alike('TypeError: Failed to fetch', 'TypeError: Load failed', 'TypeError: NetworkError when attempting to fetch resource.');
  alike('TypeError: Failed to fetch dynamically imported module: https://a.example/x-1.js', 'TypeError: error loading dynamically imported module: https://a.example/x-2.js', 'TypeError: Importing a module script failed.');
  alike('PUT /api/orders/12 answered 500', 'PUT /api/orders/7 answered 500');
  alike('no order 5a3b1e00-1111-4222-8333-123456789abc', 'no order 5a3b1e01-1111-4222-8333-123456789abd');
  // What tells two apart stays.
  differ("Cannot read properties of undefined (reading 'a')", "Cannot read properties of undefined (reading 'b')", "Cannot read properties of null (reading 'a')");
  differ('PUT /api/orders/12 answered 500', 'PUT /api/orders/12 answered 503', 'POST /api/orders/12 answered 500', 'PUT /api/v2/orders/12 answered 500');
  differ('Minified React error #418', 'Minified React error #423');
  differ('a deadbeefed word', 'an effaced word', '');
  assert.equal(messageOf('Uncaught (in promise) Error: no (really) (app.js:3)'), 'Error: no (really)');
});

test('what visits have in common is only said when the others do not have it', () => {
  const some = (n: number, what: Partial<Visit> = {}) => Array.from({ length: n }, () => visit(what)), says = (group: Visit[], rest: Visit[]) => commonOf(group, [...rest, ...group]).map(c => c.text);
  const ios = { browser: 'Safari on iOS', width: 390 }, rest = [...some(16), ...some(4, { browser: 'Safari on Mac' }), ...some(2, { ...ios, user: 'a' })];
  assert.deepEqual(says(some(4, ios), rest), ['all 4 on iOS']);
  assert.deepEqual(commonOf(some(4, { ...ios, user: 'a' }), rest).map(c => [c.name, c.here, c.there, c.rest]), [['iOS', 4, 2, 22], ['signed in', 4, 2, 22]]);
  // Everyone is on Chrome, so that says nothing.
  assert.deepEqual(says(some(9), rest), []);
  // Chance: too few of them, too few others, and three of something that is not rare.
  assert.deepEqual(says(some(2, ios), rest), []);
  assert.deepEqual(says(some(4, ios), some(9)), []);
  assert.deepEqual(says(some(3, { user: 'a' }), [...some(6, { user: 'a' }), ...some(8)]), []);
  // Of many, a few can be otherwise. Of few, all have to.
  assert.deepEqual(says([...some(9, ios), ...some(1)], rest), ['9 of 10 on iOS']);
  assert.deepEqual(says([...some(8, ios), ...some(1)], rest), []);
  // A browser that says nothing of itself.
  assert.deepEqual(says(some(5, { browser: '', width: 0 }), rest), []);
});

test('how many went fine is of whole weeks only', () => {
  const visits = [visit(), visit({ errors: 1 }), visit(), visit({ last: NOW - 7 * 24 * HOUR }), visit({ last: NOW - 8 * 24 * HOUR, rages: 1 })], days = daysOf(visits, NOW);
  assert.deepEqual(fineOf(days, 0), { now: { all: 3, fine: 2 }, before: { all: 2, fine: 1 } });
  assert.equal(fineOf(days, days[0]!.from + 1).before, null);
  // A week without visits is nothing to compare with.
  assert.equal(fineOf(daysOf([visit()], NOW), 0).before, null);
  assert.deepEqual([[3, 2], [500, 499], [500, 1], [4, 0], [4, 4]].map(([all, fine]) => percent({ all: all!, fine: fine! })), [66, 99, 1, 0, 100]);
});

test('every visit of the last two weeks is on its own calendar day', () => {
  const at = (back: number, hour: number) => new Date(2026, 11, 29 - back, hour).getTime();
  const days = daysOf([visit(), visit({ last: at(0, 0), errors: 1 }), visit({ last: at(1, 23), rages: 1 }), visit({ last: at(13, 0) }), visit({ last: at(14, 23) }), visit({ last: at(0, 24) + HOUR })], NOW);
  assert.equal(days.length, 14);
  assert.deepEqual([days[13]!.all, days[13]!.bad], [3, 1]);
  assert.deepEqual([days[12]!.all, days[12]!.bad], [1, 1]);
  assert.equal(days[0]!.all, 1);
  assert.equal(days.reduce((n, d) => n + d.all, 0), 5);
  for (let i = 1; i < 14; i++) assert.equal(days[i]!.from, days[i - 1]!.to);
});

test('a search needs every word, in any order and case', () => {
  const v = visit({ user: 'Mia Holm', entry: '/shop', after: 'Pay now' });
  assert.ok(matches(v, '') && matches(v, 'pay MIA') && matches(v, ' shop '));
  assert.ok(!matches(v, 'mia decaf'));
});

test('a filter takes one of what was picked of a part, and every part', () => {
  const v = visit({ browser: 'Samsung Internet on Android', errors: 1, last: NOW - 24 * HOUR }), has = (what: object) => passes(v, { ...sieve(), ...what }, NOW);
  assert.ok(has({}) && has({ browser: ['Chrome', 'Samsung Internet'], system: ['Android'], happened: ['wrote', 'broke'], when: ['last 7 days'] }));
  assert.ok(!has({ system: ['Android'], happened: ['wrote'] }) && !has({ when: ['today'] }) && !has({ browser: ['Chrome'] }));
  // The seventh day back is still in, from its first moment.
  const from = new Date(2026, 11, 23).getTime(), week = { ...sieve(), when: ['last 7 days'] };
  assert.ok(passes(visit({ last: from }), week, NOW) && !passes(visit({ last: from - 1 }), week, NOW));
});

test('the numbers of a filter are what picking it would leave', () => {
  const all = [visit({ errors: 1 }), visit({ browser: 'Safari on iOS', errors: 1 }), visit({ browser: 'Safari on Mac' }), visit({ browser: '' })];
  const of = (picked = sieve(), found = all) => Object.fromEntries(choicesOf(all, found, picked, NOW).map(c => [c.part, c.options.map(o => o.name + ' ' + o.n).join(', ')]));
  // All of them are from today, so there is nothing to pick there.
  assert.deepEqual(of(), { happened: 'broke 2', browser: 'Safari 2, Chrome 1', system: 'Mac 2, iOS 1' });
  assert.deepEqual(of({ ...sieve(), browser: ['Safari'] }), { happened: 'broke 1', browser: 'Safari 2, Chrome 1', system: 'Mac 1, iOS 1' });
  // What was picked stays when no visit has it any more.
  assert.equal(of({ ...sieve(), browser: ['Opera'] }).browser, 'Safari 2, Chrome 1, Opera 0');
  assert.deepEqual(choicesOf([], [], sieve(), NOW), []);
});

test('by problem a visit is in each of its problems, and those that went fine are in one group at the end', () => {
  const two = visit({ errors: 1, error: 'a', after: 'Pay', more: [{ kind: 'rage', text: 'Logo', after: '' }] }), fine = visit();
  const told = bunchesOf([fine, two, visit({ errors: 1, error: 'Uncaught Error: a', after: 'Pay' }), visit({ errors: 1, error: 'c' }), visit({ reports: 1, report: 'hm' })], 'problem', NOW).map(b => [b.name, b.visits.length]);
  assert.deepEqual(told[0], ['broke after \u201cPay\u201d', 2]);
  assert.deepEqual(told.slice(1, -1).sort(), [['broke: c', 1], ['kept clicking \u201cLogo\u201d', 1], ['wrote', 1]]);
  assert.deepEqual(told.at(-1), ['went fine', 1]);
  // Two errors behind one button would have the same name.
  assert.deepEqual(bunchesOf([visit({ errors: 1, error: 'x', after: 'Pay' }), visit({ errors: 1, error: 'y', after: 'Pay' })], 'problem', NOW).map(b => b.name).sort(), ['x', 'y']);
  assert.deepEqual(bunchesOf([], 'problem', NOW), []);
});

test('by anything else every visit is in one group, and what is not known comes last', () => {
  const bad = { errors: 1, error: 'a' };
  const some = [visit({ last: NOW + 9 * HOUR, browser: '' }), visit({ user: 'ann', width: 390 }), visit({ user: 'ann', last: NOW - 16 * HOUR, browser: 'Safari on iOS', width: 760 }), visit({ user: 'bo', ...bad, last: NOW - 48 * HOUR, width: 0 }), visit({ last: NOW - 48 * HOUR, browser: 'Chrome on Windows' }), visit({ last: NOW - 48 * HOUR })];
  const by = (way: Parameters<typeof bunchesOf>[1]) => bunchesOf(some, way, NOW).map(b => [b.name, b.visits.length]);
  // Who had trouble comes before who came more often.
  assert.deepEqual(by('visitor'), [['bo', 1], ['ann', 2], ['not signed in', 3]]);
  // The server's clock can be ahead: that is still today.
  assert.deepEqual(by('day'), [['today', 2], ['yesterday', 1], ['sunday 27 dec', 3]]);
  assert.deepEqual(by('browser'), [['Chrome', 4], ['Safari', 1], ['another browser', 1]]);
  assert.deepEqual(by('device'), [['desktops', 3], ['phones', 2], ['unknown size', 1]]);
});

test('what went wrong close together is one knot with a number, and knots never overlap', () => {
  const marks = (...of: [number, 'page' | 'error' | 'rage' | 'report' | 'moment'][]) => ({ from: 0, to: 1000, marks: of.map(([at, kind]) => ({ at, kind })) });
  assert.deepEqual(knotsOf(marks([0, 'page'], [300, 'error'], [310, 'error'], [312, 'rage'], [600, 'rage'], [900, 'report'])).map(k => [k.kind, k.n]), [['error', 2], ['rage', 1], ['report', 1]]);
  assert.deepEqual(knotsOf(marks([300, 'moment'], [305, 'error'], [600, 'moment'], [900, 'moment'], [905, 'report'])).map(k => [k.kind, k.n]), [['error', 1], ['moment', 1], ['report', 1]]);
  const many = knotsOf(marks(...Array.from({ length: 60 }, (_, i): [number, 'error'] => [(i * i * 37) % 1001, 'error'])));
  assert.equal(many.reduce((n, k) => n + k.n, 0), 60);
  for (const [i, k] of many.entries()) {
    assert.ok(k.at - k.width / 2 >= -1e-9 && k.at + k.width / 2 <= 1 + 1e-9);
    if (i) assert.ok(k.at - k.width / 2 > many[i - 1]!.at + many[i - 1]!.width / 2);
  }
  // A visit with no length, and one with nothing wrong.
  assert.equal(knotsOf({ from: 5, to: 5, marks: [{ at: 5, kind: 'error' }, { at: 5, kind: 'error' }] })[0]!.n, 2);
  assert.deepEqual(knotsOf(marks([0, 'page'])), []);
});
