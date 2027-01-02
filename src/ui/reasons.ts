// The card that says why a step broke: the request that failed, the error, and the code that led to it.
import { isBreak, isSlow } from '../broke.ts';
import type { Frame } from '../types.ts';
import { answerOf, packageOf, plainError, stampOf, tookWords, wordsOf, type Act, type Cause } from './acts.ts';
import { icon } from './icons.ts';
import { make } from './shared.ts';

/** More than this is for a console, not for a card. */
const MOST = 5;
/** Built files are one long line, and nobody writes this far to the right. */
const FAR = 300;

function request({ step }: Cause) {
  const line = make('p', 'req');
  line.append(make('span', 'stamp' + (isBreak(step) ? '' : ' wrote'), answerOf(step)), make('span', '', step.text), make('span', 'soft', tookWords(step.took)));
  return line;
}

/** The line of code, with the name where it went wrong marked. */
function source({ code = '', at = 0 }: Frame) {
  const line = make('code', 'src'), name = /^[\w$]+/.exec(code.slice(at))?.[0] ?? '';
  line.append(code.slice(0, at), ...name ? [make('mark', '', name)] : [], code.slice(at + name.length));
  return line;
}

function calls(frames: Frame[]) {
  const box = make('div', 'why'), theirs = frames.map(packageOf), own = theirs.some(p => !p), others = theirs.filter(Boolean);
  let all = !own;
  const list = make('ol', 'calls'), more = make('button', 'link');
  function draw() {
    let first = true;
    list.replaceChildren(...frames.flatMap((f, i) => {
      if (theirs[i] && !all) return [];
      const li = make('li', theirs[i] && own ? 'theirs' : first ? 'top-one' : ''), where = make('span', '', (theirs[i] ? f.file.replace(/.*node_modules\//, '') : /^https?:/.test(f.file) ? f.file.replace(/.*\/(?=.)/, '') : f.file) + ':' + f.line + ':' + f.column);
      where.title = f.file;
      li.append(make('span', '', f.name || 'no name'), where);
      if (first && !(theirs[i] && own)) { first = false; if (f.code) li.append(source(f)); }
      return [li];
    }));
    const names = [...new Set(others)];
    more.textContent = all ? 'hide the packages' : others.length + ' more, in ' + (names.length > 2 ? names.length + ' packages' : names.join(' and '));
  }
  draw();
  more.addEventListener('click', () => { all = !all; draw(); });
  box.append(list);
  if (own && others.length) box.append(more);
  if (!frames.some(f => f.code) && frames[0]!.column > FAR) {
    const note = make('p', 'soft', 'this is the built file. set ');
    note.append(make('code', '', 'sourceMap'), ' on the server to see your own.');
    box.append(note);
  }
  return box;
}

/** The button that copies the problem for a coding agent, the one that opens an issue with it, and what is in them in a few words. */
function handOver(text: () => string, inside: string, issue: string | null) {
  const foot = make('div', 'foot'), copy = make('button', 'btn', 'copy for your agent'), what = make('button', 'link', 'what is in it'), about = make('p', 'soft', inside);
  const says = make('span', 'now'); says.setAttribute('role', 'status');
  about.id = 'inside'; about.hidden = true;
  what.setAttribute('aria-controls', 'inside'); what.setAttribute('aria-expanded', 'false');
  what.addEventListener('click', () => {
    about.hidden = !about.hidden;
    what.setAttribute('aria-expanded', String(!about.hidden));
    what.textContent = about.hidden ? 'what is in it' : 'hide what is in it';
  });
  let calm: ReturnType<typeof setTimeout> | undefined;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text()); } catch {
      // Pages without https have no clipboard. Then it is there to be copied by hand.
      const box = foot.querySelector('textarea') ?? make('textarea');
      box.readOnly = true; box.rows = 4; box.value = text(); box.setAttribute('aria-label', 'The text for your agent');
      foot.append(box); box.focus(); box.select();
      copy.textContent = says.textContent = 'copy it from here';
      return;
    }
    copy.textContent = says.textContent = 'copied, now paste it';
    clearTimeout(calm);
    calm = setTimeout(() => { copy.textContent = 'copy for your agent'; says.textContent = ''; }, 3000);
  });
  foot.append(copy);
  if (issue) {
    const to = make('a', 'btn', 'open an issue');
    to.href = issue; to.target = '_blank'; to.rel = 'noopener noreferrer';
    foot.append(to);
  }
  foot.append(what, about, says);
  return foot;
}

/** `text` is what an agent gets, `inside` says what is in it, and `issue` is where one is opened, if the app says where its code is. */
export function reasons(a: Act, close: () => void, text: () => string, inside: string, issue: string | null): HTMLElement[] {
  const top = make('div', 'top'), shut = make('button', 'btn quiet icon'), body = make('div', 'why'), broke = a.causes.some(c => isBreak(c.step)), asked = a.causes.filter(c => c.step.kind === 'request');
  const calm = asked.some(c => !isSlow(c.step)) ? 'a request failed' : asked.length ? 'a request was slow' : 'an error in the console';
  shut.innerHTML = icon('close'); shut.setAttribute('aria-label', 'Close');
  shut.addEventListener('click', close);
  top.append(make('h3', '', !broke ? calm : stampOf(a) || wordsOf(a)), shut);
  for (const c of a.causes.slice(0, MOST)) {
    if (c.step.kind === 'request') body.append(request(c));
    else { if (c.step.kind === 'console' && (broke || asked.length)) body.append(make('p', 'soft', 'in the console')); body.append(make('p', '', plainError(c) || 'an error without a message')); if (c.frames.length) body.append(calls(c.frames)); }
  }
  if (a.causes.length > MOST) body.append(make('p', 'soft', 'and ' + (a.causes.length - MOST) + ' more'));
  if (broke && a.causes.every(c => c.step.kind === 'request')) body.append(make('p', 'soft', 'the page threw no error after it.'));
  // A visitor who was offline, or an answer like 404, is nothing to fix in the code.
  return broke ? [top, body, handOver(text, inside, issue)] : [top, body];
}
