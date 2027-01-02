import { isBreak, isSlow, requestWords } from '../broke.ts';
import { framesOf } from '../stack.ts';
import type { Frame, Step } from '../types.ts';
import { quote } from './shared.ts';

/** Why something broke, a request that was refused or slow, or what the console said: each once, in the order it happened. */
export interface Cause { step: Step; text: string; frames: Frame[] }

/** One thing the visitor did. The same thing done again is still one thing, with a try for each time. */
export interface Act {
  kind: Exclude<Step['kind'], 'request' | 'dead' | 'slow' | 'left'>;
  text: string;
  /** Where it began and ended, on the visitor's clock. */
  at: number;
  to: number;
  tries: { at: number; broke: boolean }[];
  /** What broke, each message once. */
  errors: string[];
  causes: Cause[];
  rage: boolean;
  /** What else there is to say of it, which is no problem: nothing came of the click, it was slow, the form was never sent, or they went straight back from the page. */
  mark?: 'dead' | 'slow' | 'left' | 'back';
  /** How long it took, when it was slow. */
  took?: number;
}

/** A break this soon after a click is put down to that click, as on the server. */
const SOON = 5000;
/** A form sent this soon after a click was sent by that click. */
const SENT = 500;
/** An error this soon after a request that failed is what came of it, as on the server. */
const CAME_OF = 1000;
/** They went straight back from a page if they were on it for less than this. Shorter than the first, it was the app that sent them on. */
const SENT_ON = 500, QUICK = 10000;

export function actsOf(steps: Step[]): Act[] {
  const acts: Act[] = [], stacks = new Map<string, Frame[]>();
  let refused: { act: Act; at: number } | undefined;
  for (const step of steps) {
    const { at, kind } = step;
    if (kind === 'dead' || kind === 'slow' || kind === 'left') { remark(acts, step); continue; }
    const broke = isBreak(step), text = kind === 'request' ? requestWords(step) : step.text;
    // A stack is only sent when it is not the one that was last sent for the same error.
    if ((kind === 'error' || kind === 'console') && step.stack !== undefined) stacks.set(text, step.frames ?? framesOf(step.stack));
    const cause = (): Cause => ({ step, text, frames: kind !== 'request' ? stacks.get(text) ?? [] : [] });
    const because = (a: Act, attempt = a.tries.at(-1)!) => {
      if (!a.causes.some(c => c.text === text)) a.causes.push(cause());
      if (a === acts.at(-1)) a.to = Math.max(a.to, at);
      if (!broke) return;
      attempt.broke = true;
      if (!a.errors.includes(text)) a.errors.push(text);
    };
    if (kind === 'console') {
      const last = acts.at(-1);
      if (last && (last.kind === kind || at - last.tries.at(-1)!.at <= SOON)) because(last);
      else acts.push({ kind, text, at, to: at, tries: [{ at, broke }], errors: [], causes: [cause()], rage: false });
      continue;
    }
    if (kind === 'request') {
      // It belongs to what was done before it went out, though the answer can be later than the next thing.
      const from = at - (step.took ?? 0), i = acts.findLastIndex(a => a.at <= from), a = acts[i];
      const attempt = a?.tries.findLast(t => t.at <= from);
      if (a && attempt && (a.kind === 'click' || a.kind === 'submit') && from - attempt.at <= SOON) { because(a, attempt); if (broke) refused = { act: a, at }; continue; }
      // One that was only refused has no stop of its own.
      if (!broke) { const near = a ?? acts[0]; if (near) because(near); continue; }
    }
    if (kind === 'error' && refused && at - refused.at <= CAME_OF) { because(refused.act); refused = undefined; continue; }
    const last = acts.at(-1), was = last?.tries.at(-1), since = last ? at - was!.at : 0;
    const same = last?.kind === 'click' && last.text.toLowerCase() === text.toLowerCase();
    const add = () => { last!.tries.push({ at, broke: false }); last!.to = at; };
    if (last && was) {
      if (kind === 'click' && same) { add(); continue; }
      if (kind === 'rage' && same) { last.rage = true; continue; }
      if (kind === 'submit' && last.kind === 'click' && since <= SENT) continue;
      // Going to a field is part of filling it in.
      if (kind === 'fill' && same && !last.errors.length && !last.rage) { last.kind = 'fill'; last.tries = [{ at: last.at, broke: false }]; last.to = at; continue; }
      if (broke) {
        const again = last.kind === 'error' && last.errors[0] === text;
        if (again) add();
        // The app can name a moment between a click and what came of it.
        const by = last.kind === 'moment' ? acts.at(-2) ?? last : last, after = at - by.tries.at(-1)!.at;
        if (again || (kind === 'error' && (by.kind === 'click' || by.kind === 'submit') && after <= SOON)) {
          because(by);
          if (kind === 'request') refused = { act: by, at };
          continue;
        }
      }
    }
    acts.push({ kind: kind === 'rage' ? 'click' : kind === 'request' ? 'error' : kind, text, at, to: at, tries: [{ at, broke }], errors: broke ? [text] : [], causes: broke ? [cause()] : [], rage: kind === 'rage' });
    if (kind === 'request') refused = { act: acts.at(-1)!, at };
  }
  quickBacks(acts);
  return acts;
}

/** Puts what the recorder found out later with what it is about. */
function remark(acts: Act[], { kind, at, text, took = 0 }: Step) {
  const from = at - took, same = (a: Act) => a.text.toLowerCase() === text.toLowerCase();
  if (kind === 'left') {
    const field = acts.findLast(a => a.kind === 'fill' && same(a) && a.to >= from - 50);
    if (field) field.mark = kind;
    // A field is only told of when it is left, and they can have closed the page before that.
    else acts.push({ kind: 'fill', text, at, to: at, tries: [{ at, broke: false }], errors: [], causes: [], rage: false, mark: kind });
    return;
  }
  const a = acts.findLast(a => a.kind === 'click' && same(a) && a.tries.some(t => Math.abs(t.at - from) <= 50)) ?? (kind === 'slow' ? acts.findLast(a => a.kind === 'page' && a.text === text) : undefined);
  if (!a || (kind === 'slow' && (a.mark === 'dead' || (a.took ?? 0) > took))) return;
  a.mark = kind as 'dead' | 'slow';
  if (kind === 'slow') a.took = took;
}

/** Marks the pages they went straight back from, without doing more there than to click once: that can be the way back. */
function quickBacks(acts: Act[]) {
  const pages = acts.flatMap((a, i) => a.kind === 'page' ? [i] : []);
  for (let n = 1; n < pages.length - 1; n++) {
    const i = pages[n]!, next = pages[n + 1]!, a = acts[i]!, was = acts[pages[n - 1]!]!, then = acts[next]!, stayed = then.at - a.at, did = acts[i + 1]!;
    if (!a.mark && was.text === then.text && a.text !== was.text && stayed >= SENT_ON && stayed < QUICK && (next === i + 1 || (next === i + 2 && did.kind === 'click' && !did.errors.length))) a.mark = 'back';
  }
}

const WORDS = { page: 'opened ', click: 'clicked ', rage: 'clicked ', fill: 'filled in ', submit: 'sent ', moment: '' };
export function wordsOf(a: Act) {
  const n = a.kind === 'click' || a.kind === 'error' ? a.tries.length : 1;
  return (a.kind === 'error' ? 'something broke' : a.kind === 'console' ? 'an error in the console' : a.kind === 'report' ? 'wrote ' + quote(a.text) : WORDS[a.kind] + a.text) + (n > 1 ? ' ' + n + ' times' : '');
}

/** What went wrong with it, or what else there is to say of it, in the words of a stamp, or empty. */
export function stampOf(a: Act) {
  const n = a.tries.length, broke = a.tries.filter(t => t.broke).length;
  if (a.kind === 'error') return '';
  if (broke) return n === 1 ? 'broke' : broke === n ? 'broke every time' : 'broke ' + (broke === 1 ? 'once' : broke + ' times');
  if (a.rage) return 'kept clicking';
  return a.mark ? { dead: 'nothing happened', slow: 'slow, ' + long(a.took), left: 'never sent', back: 'went back' }[a.mark] : '';
}

/** The ink of that stamp: red is a problem, tan is someone who clicked in vain, and grey is only good to know. */
export const inkOf = (a: Act) => a.errors.length ? '' : a.rage || a.mark === 'dead' ? ' rage' : ' wrote';

/** What is shown first of why: what broke, before what did not. */
export const firstOf = (a: Act) => a.causes.find(c => isBreak(c.step)) ?? a.causes[0];

/** The package a call is in, or empty for the app's own code. */
export const packageOf = (f: Frame) => /.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(f.file)?.[1] ?? '';

/** An error without what the browser puts before it, and without where it was if its stack says that. */
export function plainError({ text, frames }: Cause) {
  const plain = text.replace(/^Uncaught (?:\(in promise\) )?/, '');
  return frames.length ? plain.replace(/ \([^()\s]*:\d+\)$/, '') : plain;
}

const long = (ms = 0) => ms < 100 ? Math.round(ms) + ' ms' : (ms / 1000).toFixed(1) + ' s';
export const tookWords = (ms = 0) => 'after ' + long(ms);

/** What a request was answered with, in the words of a stamp. */
export const answerOf = (step: Step) => isSlow(step) ? 'slow' : step.status! > 0 ? String(step.status) : step.status ? 'offline' : 'no answer';

/**
 * Where time is on the row of stops. Every stop has the same room, however little time it took, and more of it
 * when something was done again and again: then each try has its own place.
 */
export function layOut(acts: Act[], end: number, opened: (a: Act) => number = a => a.at) {
  const ROOM = 186, READ = 90, BEAD = 18, TRIES = 40;
  const stops: { x: number; width: number; to: number }[] = [], points: [time: number, x: number][] = [];
  // The last thing can be later than the last picture of the page.
  end = Math.max(end, (acts.at(-1)?.at ?? 0) + 1);
  let x = 0;
  acts.forEach((a, i) => {
    const n = a.tries.length, more = n > 1 ? Math.min(420, 30 + n * 11) : 0, next = acts[i + 1]?.at ?? end;
    // An error and a message are more to read.
    const wide = ROOM + Math.max(more, a.causes.length || a.kind === 'report' ? READ : 0);
    stops.push({ x, width: wide, to: x + BEAD + (more && 22 + more) });
    points.push([Math.min(opened(a), next), x + BEAD]);
    if (more) points.push([a.at, x + TRIES], [a.tries[n - 1]!.at, x + BEAD + 22 + more]);
    x += wide;
  });
  const width = x;
  points.push([Math.max(end, points.at(-1)?.[0] ?? 0), Math.max(BEAD, width - BEAD)]);
  const along = (v: number, from: 0 | 1, to: 0 | 1) => {
    const i = points.findLastIndex(p => p[from] <= v), a = points[Math.max(0, i)]!, b = points[i + 1];
    return i < 0 || !b || b[from] === a[from] ? a[to] : a[to] + (b[to] - a[to]) * (v - a[from]) / (b[from] - a[from]);
  };
  return { stops, width, xOf: (t: number) => along(t, 0, 1), timeOf: (at: number) => along(at, 1, 0) };
}
