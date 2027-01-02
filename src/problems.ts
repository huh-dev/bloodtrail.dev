// What went wrong in a visit, and when that is the same as in another. Shared by the server and the dashboard, so they count the same.
import { isBreak, requestWords } from './broke.ts';
import type { Problem, Step, Visit, Wrong } from './types.ts';

/** A page that breaks in new ways all the time must not make the list of visits long. */
const MAX_PROBLEMS = 10;

/** An error without what the browser puts before it, and without the file it was in. */
export const messageOf = (error: string) => error.replace(/^Uncaught (?:\(in promise\) )?/, '').replace(/ \([^()\s]*:\d+\)$/, '');

/** The last name in a piece of code: `c` of `a.b(1).c`. */
function lastName(code: string) {
  let was;
  do { was = code; code = code.replace(/\([^()]*\)/g, ''); } while (code !== was);
  return /([\w$]+)['"]?\]?\s*$/.exec(code.replace(/\s=[^=].*$|\(.*$/, ''))?.[1] ?? '';
}

/**
 * What an error is about, alike for the same bug: every browser has words of its own for the common ones, and ids and long numbers are
 * of one visitor. Without this a bug would be a problem for each browser, and each would seem to be that browser's fault.
 */
export function sameOf(error: string): string {
  const text = messageOf(error).replace(/^(?:[A-Z]\w*)?(?:Error|Exception): /, '');
  let m;
  if ((m = /^Cannot (?:read|set) propert(?:y|ies) (?:'([^']*)' )?of (undefined|null)(?: \((?:reading|setting) '([^']*)'\))?/.exec(text))) return `${m[1] ?? m[3] ?? ''} of ${m[2]}`;
  if ((m = /^can't access property (?:"([^"]*)"|(\S+)), .* is (undefined|null)$/.exec(text))) return `${m[1] ?? m[2]} of ${m[3]}`;
  if ((m = /^(undefined|null) is not an object \(evaluating '(.*)'\)$/.exec(text))) return `${lastName(m[2]!)} of ${m[1]}`;
  if ((m = /^(.*?) is not a function\b/.exec(text))) return lastName(m[1]!) + ' is not a function';
  if ((m = /^(\S+) is not defined$|^Can't find variable: (\S+)$/.exec(text))) return (m[1] ?? m[2]) + ' is not defined';
  if (/dynamically imported module|^Importing a module script failed/.test(text)) return 'a script did not load';
  if (/^(?:Failed to fetch|Load failed|NetworkError when attempting to fetch resource)\b/.test(text)) return 'no answer';
  // An id in an address can be short. Elsewhere a short number often says which error it is.
  return text.replace(/\b[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\b/gi, '#').replace(/\b(?=[a-f]*\d)[\da-f]{8,}\b/gi, '#').replace(/\/\d+(?=[/\s]|$)/g, '/#').replace(/\b\d{4,}\b/g, '#');
}

/** What broke, in words. */
export const wordsOf = (s: Step) => s.kind === 'request' ? requestWords(s) : s.text;

const same = (a: Wrong, b: Wrong) => a.kind === b.kind && (a.text === b.text || (a.kind === 'broke' && sameOf(a.text) === sameOf(b.text)));

/** What is kept of a visit's problems: the first error and the first thing that was clicked in vain are in the visit itself, and only others are in `more`. */
function keptOf(v: Visit): Wrong[] {
  return [...v.errors ? [{ kind: 'broke' as const, text: v.error, after: v.after }] : [], ...v.rages ? [{ kind: 'rage' as const, text: v.rage, after: '' }] : [], ...v.more ?? []];
}

/** Adds another problem to a visit, unless it has it already. The same error after another click is still the same one. */
export function addWrong(v: Visit, wrong: Wrong) {
  const kept = keptOf(v);
  if (kept.length < MAX_PROBLEMS && !kept.some(k => same(k, wrong))) v.more = [...v.more ?? [], wrong];
}

/**
 * Everything that went wrong in a visit. Clicking on and on where it broke belongs to the break, and so does what was written in a
 * visit in which something else went wrong.
 */
export function problemsOf(v: Visit): Wrong[] {
  const kept = keptOf(v), broke = kept.filter(k => k.kind === 'broke');
  const found = [...broke, ...kept.filter(k => k.kind === 'rage' && !broke.some(b => b.after === k.text))];
  return found.length || !v.reports ? found : [{ kind: 'wrote', text: v.report, after: '' }];
}

/** The same trouble has the same key in every visit. Two bugs behind one button are two problems. */
export const keyOf = ({ kind, text, after }: Wrong) => JSON.stringify(kind === 'broke' ? [kind, after, sameOf(text)] : kind === 'rage' ? [kind, text] : [kind]);

/** Whether a step is where this went wrong. */
export const isWhere = (wrong: Wrong, s: Step) => wrong.kind === 'broke' ? isBreak(s) && same(wrong, { kind: 'broke', text: wordsOf(s), after: '' })
  : wrong.kind === 'rage' ? s.kind === 'rage' && s.text === wrong.text : s.kind === 'report';

/** A short name for a key (FNV-1a), since a key has the whole error in it. */
function short(key: string) {
  let h = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(key)) h = BigInt.asUintN(64, (h ^ BigInt(byte)) * 0x100000001b3n);
  return h.toString(16).padStart(16, '0');
}

/** The problems of a visit that were not in it before, for `onProblem`. */
export function newIn(now: Visit, before: Visit | undefined): Problem[] {
  const had = new Set(before ? problemsOf(before).map(keyOf) : []);
  // What people write is never the same trouble, so there the visit is the name.
  return problemsOf(now).filter(w => !had.has(keyOf(w))).map(w => ({ id: w.kind === 'wrote' ? now.id : short(keyOf(w)), ...w, text: w.kind === 'broke' ? messageOf(w.text) : w.text }));
}
