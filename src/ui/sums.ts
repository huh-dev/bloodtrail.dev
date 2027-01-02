// What the dashboard works out from the list of visits. No DOM here, so it can be tested as it is.
import { keyOf, messageOf, problemsOf } from '../problems.ts';
import { quote } from './shared.ts';
import type { Mark, Trouble, Visit, Wrong } from '../types.ts';

const DAYS = 14;

/** The worst that happened, or null. Something that broke says more than the clicks around it. */
export const troubleOf = (v: Visit): Trouble | null => v.errors ? 'broke' : v.rages ? 'rage' : v.reports ? 'wrote' : null;

/** Nothing to replay and nothing that went wrong or was named: only its steps were kept. These have a list of their own. */
export const bareOf = (v: Visit) => v.replay === 'none' && !troubleOf(v) && !v.marks.some(m => m.kind === 'moment');

export interface Group { key: string; kind: Trouble; /** As it was in the latest of its visits. */ wrong: Wrong; visits: Visit[] }

/** The same trouble in many visits, most often first. A visit is in each of its problems, and the visits keep their order. */
export function groupsOf(visits: Visit[]): Group[] {
  const groups = new Map<string, Group>();
  for (const v of visits) for (const wrong of problemsOf(v)) {
    const key = keyOf(wrong), group = groups.get(key) ?? { key, kind: wrong.kind, wrong, visits: [] };
    group.visits.push(v);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.visits.length - a.visits.length || b.visits[0]!.last - a.visits[0]!.last);
}

/** Something the visits of a problem share: `here` of its visits have it, and `there` of the `rest`. */
export interface Shared { name: string; text: string; here: number; there: number; rest: number }

/** The browser and the system of a visit. Either can be empty. */
function browserOf({ browser }: Visit): [browser: string, system: string] {
  const cut = browser.lastIndexOf(' on ');
  return cut < 0 ? [browser, ''] : [browser.slice(0, cut), browser.slice(cut + 4)];
}

const phone = (v: Visit) => v.width > 0 && v.width <= 760;

/** What could be said of a visit: its name, and how it goes on after "all 9". Of each list at most one is told. */
const SAYS: ((v: Visit) => [name: string, words: string][])[] = [
  v => [...new Set([...browserOf(v), v.browser])].filter(Boolean).map((name): [string, string] => [name, 'on ' + name]).concat(phone(v) ? [['phones', 'on phones']] : []),
  v => [v.user ? ['signed in', 'signed in'] : ['not signed in', 'not signed in']],
];
/** With fewer visits than this, in a problem or outside it, everything they share can be chance. */
const LEAST = 3, OTHERS = 10;

/**
 * What the visits of a problem have in common, and the other visits mostly do not: that all are on Chrome says nothing when everyone is.
 * All of them must have it, or four out of five when there are ten or more.
 */
export function commonOf(group: Visit[], all: Visit[]): Shared[] {
  const ids = new Set(group.map(v => v.id)), rest = all.filter(v => !ids.has(v.id));
  if (group.length < LEAST || rest.length < OTHERS) return [];
  return SAYS.flatMap(say => {
    const count = (visits: Visit[]) => { const n = new Map<string, number>(); for (const v of visits) for (const [name] of say(v)) n.set(name, (n.get(name) ?? 0) + 1); return n; };
    const has = count(group), others = count(rest);
    let best: Shared | undefined;
    for (const [name, words] of new Map(group.flatMap(say))) {
      const here = has.get(name)!, there = others.get(name) ?? 0, part = here / group.length, usual = there / rest.length;
      if (part < (group.length < 10 ? 1 : .8) || usual > part / 2 || usual ** here > .05) continue;
      // The one that sets them apart the most.
      if (!best || part - usual > best.here / group.length - best.there / rest.length) best = { name, text: `${here === group.length ? 'all ' + here : here + ' of ' + group.length} ${words}`, here, there, rest: rest.length };
    }
    return best ? [best] : [];
  });
}

export interface Day { from: number; to: number; all: number; bad: number }

/** The last two weeks, today last, as this browser's calendar has them. A visit belongs to the day it ended. */
export function daysOf(visits: Visit[], now = Date.now()): Day[] {
  // By the calendar and not by 24 hours: two days a year are an hour longer or shorter.
  const midnight = (back: number) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back).getTime(); };
  const days = Array.from({ length: DAYS }, (_, i): Day => ({ from: midnight(DAYS - 1 - i), to: midnight(DAYS - 2 - i), all: 0, bad: 0 }));
  for (const v of visits) {
    // The server's clock can be a little ahead of this one.
    const day = v.last >= days[DAYS - 1]!.from ? days[DAYS - 1]! : days.find(d => v.last >= d.from && v.last < d.to);
    if (!day) continue;
    day.all++;
    if (troubleOf(v)) day.bad++;
  }
  return days;
}

export interface Fine { all: number; fine: number }

/** How many visits went fine in the last 7 days, and in the 7 before. That is null if some of them are no longer there. */
export function fineOf(days: Day[], since: number): { now: Fine; before: Fine | null } {
  const sum = (some: Day[]) => some.reduce((n, d) => ({ all: n.all + d.all, fine: n.fine + d.all - d.bad }), { all: 0, fine: 0 });
  const before = since > days[0]!.from ? null : sum(days.slice(0, -7));
  return { now: sum(days.slice(-7)), before: before?.all ? before : null };
}

/** A share in whole percent. It is only 0 or 100 when it is none or all of them. */
export const percent = ({ all, fine }: Fine) => fine === all ? 100 : fine && Math.max(1, Math.floor(fine / all * 100));

/** Whether a visit has every word that was searched for. */
export function matches(v: Visit, search: string) {
  const text = [v.user, v.browser, v.entry, v.after, v.error, v.rage, v.report, v.id, ...(v.more ?? []).flatMap(m => [m.text, m.after])].join('\n').toLowerCase();
  return search.toLowerCase().split(/\s+/).every(word => text.includes(word));
}

/** What the list can be filtered by, in the order it is shown. */
export const PARTS = ['happened', 'when', 'browser', 'system'] as const;
export type Part = typeof PARTS[number];
/** What was picked of each part. Nothing picked leaves everything in. */
export type Sieve = Record<Part, string[]>;
export const sieve = (): Sieve => ({ happened: [], when: [], browser: [], system: [] });
const FIXED = { happened: ['broke', 'rage clicks', 'wrote', 'moment'], when: ['today', 'last 7 days'] };
/** Anyone can send a browser with a name of its own, so not every one gets a button. */
const MOST = 8;

/** What a visit is, of one part. A visit can have broken and been written about, and today is also in the last 7 days. */
function traits(v: Visit, part: Part, now: number): string[] {
  if (part === 'happened') return FIXED.happened.filter((_, i) => [v.errors, v.rages, v.reports, v.marks.some(m => m.kind === 'moment')][i]);
  if (part === 'when') { const d = new Date(now); return FIXED.when.filter((_, i) => v.last >= new Date(d.getFullYear(), d.getMonth(), d.getDate() - [0, 6][i]!).getTime()); }
  const name = browserOf(v)[part === 'browser' ? 0 : 1];
  return name ? [name] : [];
}

/** Whether a visit has one of what was picked, of every part. `but` leaves one part out. */
export const passes = (v: Visit, picked: Sieve, now = Date.now(), but?: Part) =>
  PARTS.every(part => part === but || !picked[part].length || traits(v, part, now).some(t => picked[part].includes(t)));

export interface Choice { part: Part; options: { name: string; n: number }[] }

/**
 * What there is to pick from in `all`, and how many of `found` each would leave, with what is picked of the other parts. A part that all visits
 * have alike has nothing to pick. What is picked is always there, so it can be taken away again.
 */
export function choicesOf(all: Visit[], found: Visit[], picked: Sieve, now = Date.now()): Choice[] {
  return PARTS.map((part): Choice => {
    const count = (visits: Visit[]) => { const n = new Map<string, number>(); for (const v of visits) for (const t of traits(v, part, now)) n.set(t, (n.get(t) ?? 0) + 1); return n; };
    const has = count(all), left = count(found.filter(v => passes(v, picked, now, part)));
    const names = part === 'happened' || part === 'when' ? FIXED[part].filter(t => has.has(t))
      : [...has].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, MOST).map(([t]) => t);
    const useful = names.filter(t => has.get(t)! < all.length).length > 0;
    for (const t of picked[part]) if (!names.includes(t)) names.push(t);
    return { part, options: useful || picked[part].length ? names.map(name => ({ name, n: left.get(name) ?? 0 })) : [] };
  }).filter(c => c.options.length);
}

/** What the list can be grouped by, in the order it is offered. */
export const WAYS = { problem: 'problem', visitor: 'visitor', day: 'day', browser: 'browser', device: 'phone or desktop' } as const;
export type Way = keyof typeof WAYS;
/** Some of the list under one name. `wrong` is there when it is a problem. */
export interface Bunch { key: string; name: string; wrong?: Wrong; visits: Visit[] }

/** The list in groups, and in each the visits keep their order. Only by problem can a visit be in more than one. */
export function bunchesOf(visits: Visit[], way: Way, now = Date.now()): Bunch[] {
  if (way === 'problem') {
    const say = ({ kind, text, after }: Wrong) => kind === 'broke' ? 'broke' + (after ? ' after ' + quote(after) : ': ' + messageOf(text)) : kind === 'rage' ? 'kept clicking ' + quote(text) : 'wrote';
    const groups = groupsOf(visits), names = groups.map(g => say(g.wrong)), fine = visits.filter(v => !troubleOf(v));
    // Two errors behind one button are told apart by what they say.
    const bunches = groups.map(({ key, wrong, visits }, i): Bunch => ({ key, wrong, visits, name: names.indexOf(names[i]!) === names.lastIndexOf(names[i]!) ? names[i]! : messageOf(wrong.text) || names[i]! }));
    return fine.length ? [...bunches, { key: 'fine', name: 'went fine', visits: fine }] : bunches;
  }
  const midnight = (at: number, back = 0) => { const d = new Date(at); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back).getTime(); };
  const of = (v: Visit): [key: string, name: string] => {
    if (way === 'visitor') return [v.user, v.user || 'not signed in'];
    if (way === 'browser') { const [name] = browserOf(v); return [name, name || 'another browser']; }
    if (way === 'device') return v.width > 0 ? phone(v) ? ['phone', 'phones'] : ['desktop', 'desktops'] : ['', 'unknown size'];
    // The server's clock can be a little ahead of this one.
    const day = midnight(Math.min(v.last, now));
    return [String(day), day === midnight(now) ? 'today' : day === midnight(now, 1) ? 'yesterday' : new Date(day).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }).toLowerCase().replace(',', '')];
  };
  const bunches = new Map<string, Bunch>();
  for (const v of visits) {
    const [key, name] = of(v), bunch = bunches.get(key) ?? { key, name, visits: [] };
    bunch.visits.push(v);
    bunches.set(key, bunch);
  }
  if (way === 'day') return [...bunches.values()].sort((a, b) => Number(b.key) - Number(a.key));
  // Those nothing is known of come last, and the visitors with the most trouble first.
  const bad = (b: Bunch) => way === 'visitor' ? b.visits.filter(troubleOf).length : 0;
  return [...bunches.values()].sort((a, b) => Number(!a.key) - Number(!b.key) || bad(b) - bad(a) || b.visits.length - a.visits.length);
}

export interface Knot { kind: 'error' | 'rage' | 'report' | 'moment'; n: number; at: number; width: number }

/**
 * What went wrong on the line of a visit, and the moments the app named. What would lie on top of each other there is one knot, with how many it
 * was. `at` is its middle and `width` its size, as parts of the line.
 */
export function knotsOf(v: Pick<Visit, 'from' | 'to' | 'marks'>): Knot[] {
  const long = v.to - v.from, GAP = .02;
  const lay = (marks: Mark[]) => {
    const count = (kind: Mark['kind']) => marks.filter(m => m.kind === kind).length;
    // The clicks before a break belong to it.
    const kind = count('error') ? 'error' as const : count('rage') ? 'rage' as const : count('report') ? 'report' as const : 'moment' as const, n = count(kind);
    const parts = marks.map(m => long > 0 ? Math.min(1, Math.max(0, (m.at - v.from) / long)) : 0), a = Math.min(...parts), b = Math.max(...parts);
    // Room for the number.
    const width = Math.max(b - a, n > 9 ? .12 : n > 1 ? .085 : .035);
    return { marks, kind, n, width, at: Math.min(1 - width / 2, Math.max(width / 2, (a + b) / 2)) };
  };
  const knots = v.marks.filter(m => m.kind !== 'page').sort((a, b) => a.at - b.at).map(m => lay([m]));
  for (let i = 1; i < knots.length;) {
    const a = knots[i - 1]!, b = knots[i]!;
    if (b.at - b.width / 2 - a.at - a.width / 2 >= GAP) { i++; continue; }
    knots.splice(i - 1, 2, lay([...a.marks, ...b.marks]));
    // It is wider now, so it can reach the one before.
    i = Math.max(1, i - 1);
  }
  return knots.map(({ kind, n, at, width }) => ({ kind, n, at, width }));
}
