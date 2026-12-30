import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Visit } from '../src/types.ts';
import { bareOf, choicesOf, daysOf, groupsOf, keyOf, knotsOf, matches, passes, sieve, troubleOf } from '../src/ui/sums.ts';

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
  const groups = groupsOf([visit({ rages: 1, rage: 'Logo' }), visit(pay), visit(), visit({ ...pay, error: 'b' }), visit({ errors: 1, error: 'a' })]);
  assert.deepEqual(groups.map(g => [g.kind, g.visits.length]), [['broke', 2], ['rage', 1], ['broke', 1]]);
  // What was clicked and what the browser said are never taken for each other.
  assert.notEqual(keyOf(visit({ errors: 1, after: 'x' })), keyOf(visit({ errors: 1, error: 'x' })));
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
