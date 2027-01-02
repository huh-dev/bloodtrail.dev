// What went wrong in a visit, and when that is the same as in another. No DOM here, so it can be tested as it is.
import type { Visit, Wrong } from './types.ts';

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

/** What went wrong in a visit. Something that broke says more than the clicks around it, and than what was written about it. */
export function problemsOf(v: Visit): Wrong[] {
  return v.errors ? [{ kind: 'broke', text: v.error, after: v.after }] : v.rages ? [{ kind: 'rage', text: v.rage, after: '' }] : v.reports ? [{ kind: 'wrote', text: v.report, after: '' }] : [];
}

/** The same trouble has the same key in every visit. Two bugs behind one button are two problems. */
export const keyOf = ({ kind, text, after }: Wrong) => JSON.stringify(kind === 'broke' ? [kind, after, sameOf(text)] : kind === 'rage' ? [kind, text] : [kind]);
