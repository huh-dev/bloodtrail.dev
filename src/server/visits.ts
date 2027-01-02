// What the recorder sends, checked, and how it adds up to a visit. Nothing here touches storage.
import { isBreak } from '../broke.ts';
import { addWrong, wordsOf } from '../problems.ts';
import type { ReplayEvent, Step, StepKind, Visit } from '../types.ts';

const MAX_TEXT = 300, MAX_REPORT = 500, MAX_STACK = 4000, MAX_STEPS = 2000;
/** A break this soon after a click is put down to that click. */
const SOON = 5000;
/** An error this soon after a request that failed is what came of it: one problem, not two. */
const CAME_OF = 1000;
/** The list sends each visit's marks, so there are not endless ones. */
export const MAX_MARKS = 60;
const KINDS = new Set<unknown>(['page', 'click', 'rage', 'error', 'fill', 'submit', 'report', 'request', 'moment', 'dead', 'slow', 'left', 'console']);

/** What a storage keeps for each batch the recorder sent. */
export interface StoredBatch { key: string; steps: Step[]; events: ReplayEvent[] }

/** What a storage keeps for each visit. Only `visit` is ever shown. */
export interface StoredVisit {
  visit: Visit;
  /** The batches it already has, so a resend is harmless. */
  keys: string[];
  bytes: number;
  /** The latest click, for `visit.after`. */
  clicked: Step | null;
  /** When a request last failed, until the error that came of it. */
  failed?: number;
}

export interface Batch extends StoredBatch { visit: string; user: string; browser: string; width: number; /** Only moments of the visit are recorded. */ partial: boolean }

/** Visit ids can become file names, so nothing but 32 lowercase hex digits gets through. */
export const validId = (id: unknown): id is string => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);

const cut = (text: unknown, max: number) => {
  if (typeof text !== 'string') return '';
  // Not in the middle of an emoji.
  return text.length <= max ? text : text.slice(0, max).replace(/[\ud800-\udbff]$/, '');
};
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isTime = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= Number.MAX_SAFE_INTEGER;

function parse(text: string): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}

/** Reads a request body: a JSON line about the batch, then one event a line. Null if it is not ours. */
export function readBatch(body: string): Batch | null {
  const [first = '', ...lines] = body.split('\n');
  const head = parse(first);
  if (!isObject(head) || !validId(head.visit)) return null;
  if (typeof head.key !== 'string' || !/^[\w-]{1,40}$/.test(head.key)) return null;
  if (!Array.isArray(head.steps) || head.steps.length > MAX_STEPS) return null;
  const steps: Step[] = [];
  for (const s of head.steps as unknown[]) {
    if (!isObject(s) || !KINDS.has(s.kind) || !isTime(s.at)) continue;
    const step: Step = { at: s.at, kind: s.kind as StepKind, text: cut(s.text, s.kind === 'report' ? MAX_REPORT : MAX_TEXT) };
    if (step.kind === 'request') {
      step.text = step.text.replace(/^\w+/, method => method.toUpperCase());
      step.status = isTime(s.status) && s.status < 1000 ? Math.floor(s.status) : s.status === -1 ? -1 : 0;
      step.took = isTime(s.took) ? s.took : 0;
    }
    if (step.kind === 'dead' || step.kind === 'slow' || step.kind === 'left') step.took = isTime(s.took) ? s.took : 0;
    if ((step.kind === 'error' || step.kind === 'console') && typeof s.stack === 'string') step.stack = cut(s.stack, MAX_STACK);
    steps.push(step);
  }
  const events: ReplayEvent[] = [];
  for (const line of lines) {
    const e = parse(line);
    if (isObject(e) && typeof e.type === 'number' && isTime(e.timestamp)) events.push(e as unknown as ReplayEvent);
  }
  return {
    visit: head.visit, key: head.key, user: cut(head.user, 100), browser: cut(head.browser, 60),
    width: isTime(head.width) ? head.width : 0, partial: head.partial === true, steps, events,
  };
}

/** Something went wrong in it, or the app named a moment in it. */
const matters = (v: Visit) => v.errors + v.rages + v.reports > 0 || v.marks.some(m => m.kind === 'moment');

/** Only its steps were kept, and none of them matters. */
export const isBare = (v: Visit) => v.replay === 'none' && !matters(v);
/** Whether a batch has nothing in it but steps like that. */
export const onlySteps = (b: Batch) => b.partial && !b.events.length && !b.steps.some(s => isBreak(s) || s.kind === 'rage' || s.kind === 'report' || s.kind === 'moment');

/**
 * The visits there is no room for, out of all of them, latest first. The latest half always stays, since those can
 * still be going on. In the rest of the room, visits with a problem or a moment go before others.
 */
export function overLimit(visits: Visit[], max: number): Visit[] {
  const half = Math.ceil(max / 2), rest = visits.slice(half), first = (v: Visit) => matters(v) && !v.trashed;
  return [...rest.filter(first), ...rest.filter(v => !first(v))].slice(max - half);
}

/** From when on every visit is still there. Before that `overLimit` may have left only those that matter. 0 if there was room for all. */
export function wholeSince(visits: Visit[], max: number): number {
  if (visits.length < max) return 0;
  return visits[Math.max(Math.ceil(max / 2) - 1, visits.findLastIndex(v => !matters(v)))]?.last ?? 0;
}

/** The visit with one more batch counted in. */
export function addBatch(found: StoredVisit | null, batch: Batch, got: number, bytes: number): StoredVisit {
  const v: Visit = found ? { ...found.visit, marks: [...found.visit.marks] } : {
    id: batch.visit, user: '', first: got, last: got, browser: batch.browser, width: batch.width, entry: '',
    pages: 0, clicks: 0, rages: 0, errors: 0, error: '', after: '', rage: '', reports: 0, report: '', from: 0, to: 0, marks: [],
  };
  let clicked = found?.clicked ?? null, failed = found?.failed;
  v.last = Math.max(v.last, got);
  if (batch.user) v.user = batch.user;
  // One page can record all of a visit and the next only moments of it.
  if (batch.partial || v.replay) v.replay = batch.events.length || (found && v.replay !== 'none') ? 'moments' : 'none';
  for (const s of batch.steps) {
    if (!v.from || s.at < v.from) v.from = s.at;
    v.to = Math.max(v.to, s.at);
    const came = s.kind === 'error' && failed !== undefined && s.at - failed <= CAME_OF, broke = isBreak(s) && !came;
    if (came) failed = undefined; else if (broke && s.kind === 'request') failed = s.at;
    if ((broke || s.kind === 'page' || s.kind === 'rage' || s.kind === 'report' || s.kind === 'moment') && v.marks.length < MAX_MARKS) v.marks.push({ at: s.at, kind: broke ? 'error' : s.kind });
    if (s.kind === 'page' && !v.pages++) v.entry = s.text;
    if (s.kind === 'click') { v.clicks++; clicked = s; }
    if (s.kind === 'rage') { if (v.rages++) addWrong(v, { kind: 'rage', text: s.text, after: '' }); else v.rage = s.text; }
    if (s.kind === 'report') { v.reports++; v.report = s.text; }
    if (broke) {
      // A slow answer counts from when it was asked for.
      const text = wordsOf(s), after = clicked && clicked.at <= s.at && s.at - (s.took ?? 0) - clicked.at <= SOON ? clicked.text : '';
      if (v.errors++) addWrong(v, { kind: 'broke', text, after }); else { v.error = text; v.after = after; }
    }
  }
  return { visit: v, keys: [...found?.keys ?? [], batch.key], bytes: (found?.bytes ?? 0) + bytes, clicked, ...failed !== undefined && { failed } };
}
