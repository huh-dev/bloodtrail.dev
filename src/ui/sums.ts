// What the dashboard works out from the list of visits. No DOM here, so it can be tested as it is.
import type { Mark, Visit } from '../types.ts';

const DAYS = 14;
export type Trouble = 'broke' | 'rage' | 'wrote';

/** The worst that happened, or null. Something that broke says more than the clicks around it. */
export const troubleOf = (v: Visit): Trouble | null => v.errors ? 'broke' : v.rages ? 'rage' : v.reports ? 'wrote' : null;

/** Nothing to replay and nothing that went wrong or was named: only its steps were kept. These have a list of their own. */
export const bareOf = (v: Visit) => v.replay === 'none' && !troubleOf(v) && !v.marks.some(m => m.kind === 'moment');

/** Visits with the same trouble have the same key. */
export function keyOf(v: Visit) {
  const kind = troubleOf(v);
  return kind && JSON.stringify(kind === 'broke' ? (v.after ? [kind, v.after] : [kind, '', v.error]) : kind === 'rage' ? [kind, v.rage] : [kind]);
}

export interface Group { key: string; kind: Trouble; visits: Visit[] }

/** The same trouble in many visits, most often first. The visits keep their order. */
export function groupsOf(visits: Visit[]): Group[] {
  const groups = new Map<string, Group>();
  for (const v of visits) {
    const key = keyOf(v);
    if (!key) continue;
    const group = groups.get(key) ?? { key, kind: troubleOf(v)!, visits: [] };
    group.visits.push(v);
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.visits.length - a.visits.length || b.visits[0]!.last - a.visits[0]!.last);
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

/** Whether a visit has every word that was searched for. */
export function matches(v: Visit, search: string) {
  const text = [v.user, v.browser, v.entry, v.after, v.error, v.rage, v.report, v.id].join('\n').toLowerCase();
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
  const cut = v.browser.lastIndexOf(' on '), name = part === 'browser' ? (cut < 0 ? v.browser : v.browser.slice(0, cut)) : cut < 0 ? '' : v.browser.slice(cut + 4);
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
