// What the dashboard works out from the list of visits. No DOM here, so it can be tested as it is.
import type { Mark, Visit } from '../types.ts';

const DAYS = 14;
export type Trouble = 'broke' | 'rage' | 'wrote';

/** The worst that happened, or null. Something that broke says more than the clicks around it. */
export const troubleOf = (v: Visit): Trouble | null => v.errors ? 'broke' : v.rages ? 'rage' : v.reports ? 'wrote' : null;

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
