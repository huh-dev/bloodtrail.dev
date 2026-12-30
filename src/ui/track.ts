// Where the pointer was and which field was in use, read from the recorded events. No page needed here.
import type { ReplayEvent } from '../types.ts';

/** A place on the page, in the frame that `id` is in. Times are milliseconds into the visit. */
export interface Point { at: number; x: number; y: number; id: number; touch: boolean; /** A finger came down here. */ down?: boolean }
/** The time a field had the focus. `filled` is when its value last changed in that time, or -1. */
export interface Turn { id: number; from: number; to: number; filled: number }
/** Whether a field held anything from then on, masked. */
export interface Entry { at: number; id: number; filled: boolean }
/** The time a finger was down. `cut` when the browser took it over to scroll, and stopped saying more. */
interface Hold { from: number; to: number; cut?: boolean }
export interface Track { points: Point[]; clicks: Point[]; touches: Hold[]; turns: Turn[]; entries: Entry[]; pictures: number[] }

// rrweb's numbers, for kinds of events, sources of changes, and what a pointer did.
const PICTURE = 2, CHANGE = 3;
const MOVE = 1, POINTER = 2, INPUT = 5, TOUCH_MOVE = 6, DRAG = 12;
const PRESS = 1, CLICK = 2, FOCUS = 5, BLUR = 6, TOUCH_START = 7, TOUCH_END = 9, TOUCH_CANCEL = 10;
const PLACES = new Set([0, PRESS, CLICK, 3, 4, TOUCH_START, TOUCH_END]);

/** Browsers act out a mouse after a touch, for pages that only know mice. */
const ACTED = 1000;
/** Points come every 50 ms, or 100 in older recordings, while the pointer moves. After a longer gap it rested, and moved only at the end. */
const GLIDE = 150;

const at = (p: { at: number }) => p.at, from = (s: { from: number }) => s.from;

interface Data { source?: number; type?: number; id?: number; x?: number; y?: number; text?: string; stars?: number; pointerType?: number; positions?: { x: number; y: number; id: number; timeOffset: number }[] }

export function trackOf(events: ReplayEvent[], start: number): Track {
  const points: Point[] = [], clicks: Point[] = [], touches: Track['touches'] = [], turns: Turn[] = [], entries: Entry[] = [], pictures: number[] = [];
  let turn: Turn | null = null, finger: Hold | null = null;
  const presses: { at: number; touch: boolean }[] = [];
  const leave = (at: number) => { if (turn) turn.to = at; turn = null; };
  const lift = (at: number) => { if (finger) finger.to = at; finger = null; };
  for (const e of events) {
    const now = e.timestamp - start, d = (e.data ?? {}) as Data;
    // Another page, so nothing on the last one is in use any more.
    if (e.type === PICTURE) { pictures.push(now); leave(now); lift(now); }
    if (e.type !== CHANGE) continue;
    if (d.source === MOVE || d.source === TOUCH_MOVE || d.source === DRAG) {
      for (const p of d.positions ?? []) points.push({ at: now + p.timeOffset, x: p.x, y: p.y, id: p.id, touch: d.source === TOUCH_MOVE });
    } else if (d.source === INPUT && d.id !== undefined) {
      entries.push({ at: now, id: d.id, filled: !!d.stars || /^\*+$/.test(d.text ?? '') });
      if (turn?.id === d.id) turn.filled = now;
    } else if (d.source === POINTER && d.id !== undefined) {
      if (d.type === FOCUS) { leave(now); turns.push(turn = { id: d.id, from: now, to: Infinity, filled: -1 }); }
      if (d.type === BLUR && turn?.id === d.id) leave(now);
      if (d.type === TOUCH_START) { lift(now); touches.push(finger = { from: now, to: Infinity }); }
      if (d.type === TOUCH_START || d.type === PRESS) presses.push({ at: now, touch: d.type === TOUCH_START });
      if (d.type === TOUCH_CANCEL && finger) finger.cut = true;
      if (d.type === TOUCH_END || d.type === TOUCH_CANCEL) lift(now);
      if (d.x === undefined || d.y === undefined || !PLACES.has(d.type!)) continue;
      const point: Point = { at: now, x: d.x, y: d.y, id: d.id, touch: d.type === TOUCH_START || d.type === TOUCH_END || d.pointerType === 2, down: d.type === TOUCH_START };
      points.push(point);
      if (d.type === CLICK) clicks.push(point);
    }
  }
  // Moves are sent in batches, after things that happened between them.
  points.sort((a, b) => a.at - b.at);
  let touched = -Infinity;
  for (const p of points) {
    // rrweb takes a mouse inside a frame for a finger. It is one only if a finger came down.
    p.touch &&= !!presses[lastBy(presses, p.at, at)]?.touch;
    if (p.touch) {
      touched = p.at;
      // Still down while it scrolls the page.
      const hold = touches[lastBy(touches, p.at, from)];
      if (hold?.cut) hold.to = Math.max(hold.to, p.at);
    } else if (p.at - touched < ACTED) p.touch = true;
  }
  return { points, clicks, touches, turns, entries, pictures };
}

/** The place of the last one that has begun by `t`, or -1. They are in order of time. */
export function lastBy<T>(list: T[], t: number, when: (item: T) => number): number {
  let low = 0, high = list.length;
  while (low < high) { const middle = (low + high) >> 1; if (when(list[middle]!) <= t) low = middle + 1; else high = middle; }
  return low - 1;
}

/** Where the pointer is at `t`: `part` of the way from one point to the next. */
export function between({ points }: Track, t: number): { from: Point; to: Point; part: number } | null {
  const i = lastBy(points, t, at), a = points[i], b = points[i + 1];
  if (!a) return null;
  // A finger comes down where it likes. It does not travel there.
  if (!b || b.down || a.touch !== b.touch) return { from: a, to: a, part: 0 };
  const leaves = Math.max(a.at, b.at - GLIDE);
  return { from: a, to: b, part: t <= leaves ? 0 : (t - leaves) / (b.at - leaves) };
}

/** The field in use at `t`. */
export function turnAt({ turns }: Track, t: number): Turn | null {
  const turn = turns[lastBy(turns, t, from)];
  return turn && t < turn.to ? turn : null;
}
export function fingerDown({ touches }: Track, t: number): boolean {
  const touch = touches[lastBy(touches, t, from)];
  return !!touch && t < touch.to;
}
const pageSince = ({ pictures }: Track, t: number) => pictures[lastBy(pictures, t, n => n)] ?? -Infinity;
/** The click at `t`, or the last one before it on the same page. */
export function clickAt(track: Track, t: number): Point | undefined {
  const click = track.clicks[lastBy(track.clicks, t, at)];
  return click && click.at >= pageSince(track, t) ? click : undefined;
}

/** Whether each field that was changed by `t` held anything, on the page that was open then. */
export function entriesAt(track: Track, t: number): Map<number, boolean> {
  const { entries } = track, since = pageSince(track, t), held = new Map<number, boolean>();
  for (let i = lastBy(entries, t, at); i >= 0 && entries[i]!.at >= since; i--) if (!held.has(entries[i]!.id)) held.set(entries[i]!.id, entries[i]!.filled);
  return held;
}
