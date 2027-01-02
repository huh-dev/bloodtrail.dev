/**
 * The bloodtrail recorder. Call `start()` once in the browser, on every page of your app.
 *
 * Anything private has to be masked here, before it leaves the browser: what people type always is, and
 * `data-trail-mask` and `data-trail-block` hide the rest.
 */
import { isBreak } from './broke.ts';
import type { Step, StepKind } from './types.ts';
import { watch, type Watch, type Watched } from './watch.ts';
import { CHANGE, PICTURE, REST } from './wire.ts';

/** The seconds that are recorded around a moment. */
export interface Moments {
  /** What led to it. Default 30. */
  before?: number;
  /** What came of it. Default 10. */
  after?: number;
}

export interface RecorderOptions {
  /** Where the server handler is mounted. Default `/api/bloodtrail`. */
  endpoint?: string;
  /**
   * Your own id for the signed-in user, to find their visits by. `null` means signed out, and leaving it
   * out means not known yet. A new user in the same tab starts a new visit.
   */
  user?: string | null;
  /** Ask the visitor what happened when something breaks, once a visit. Default true. */
  ask?: boolean;
  /**
   * How much of a visit can be replayed: `'all'` of it, or only the `'moments'` around a problem or a `moment()` of
   * your own. The steps of a visit are sent all the same, unless the server does not keep those alone. Default `'all'`.
   */
  record?: 'all' | 'moments' | Moments;
  /**
   * The share of the visits that is recorded, from 0 to 1, such as `0.1` for one in ten. It is drawn once for each tab, and a visit that
   * is being recorded goes on. Default 1.
   */
  share?: number;
  /**
   * Visits shorter than this many seconds are not sent, unless something goes wrong in them or has a name from `moment()`. A visit is as long
   * as the visitor does something. Default 0.
   */
  atLeast?: number;
  /** Notes what the page writes with `console.error`, as steps. A console can hold anything, so only ask for it if yours does not. Default false. */
  console?: boolean;
}

/** `seen` is when the visitor last did something. What the page does by itself is not activity. */
interface Session { id: string; seen: number; user: string; asked: boolean; /** When it began, and whether something in it is worth keeping however short it is. */ began: number; matters?: boolean }
/** `open` while a page is using it. A copied tab comes with a copy of this, and is a visit of its own. */
interface Saved extends Session { done?: boolean; outbox?: string[]; open?: boolean; until?: number; held?: Stretch[]; mum?: boolean; steps?: Step[]; luck?: number }
/** The page and what happened on it from there, not sent yet: each event with its time, and what kind it is. `base` is the size of the picture. */
interface Stretch { at: number; lines: [at: number, line: string, kind: number][]; base: number; size: number }

/** A click on a button or a link that nothing has come of yet. */
interface Hope { el: Element; name: string; at: number; click: Event; /** The form it sent. */ sent?: Event; /** It asked the server for something. */ asks?: boolean; /** The page changes by itself, so a change says nothing about this click. */ restless: boolean }

const STORE = 'bloodtrail', IDLE = 30 * 60e3, EVERY = 4000, BEACON = 60000, HEAVY = 3e6;
/** Until when events are sent if all of a visit is recorded, and how much may wait in the tab's storage for the next page. */
const ALWAYS = 9e15, CARRY = 1e6;
// rrweb's numbers for the start of a picture, and the kinds of events that only matter when they happen.
const START = 4, PRESS = 1, MOVE = 2;
// What counts as long, in milliseconds: until a click is answered, a request, and the page. After GIVE_UP a click is in vain, or when they go on to something else after TIRED.
const SLOW_CLICK = 2000, SLOW_REQUEST = 3000, SLOW_PAGE = 4000, GIVE_UP = 7000, TIRED = 2000;
/** What should do something when it is clicked. What is chosen already, or opens something the page does not change for, need not. */
const ANSWERS = ':is(a[href],button,[role=button],[role=link],input:is([type=button],[type=submit],[type=image])):not([aria-disabled=true],[aria-current]:not([aria-current=false]),[aria-selected=true],[aria-pressed=true],[aria-checked=true],[popovertarget],[commandfor])';
const PRIVATE = '[data-trail-mask],[data-trail-block]';
// Where three quick clicks select the text, or count up a number.
const TEXTS = 'textarea,input:not([type=button],[type=submit],[type=reset],[type=image],[type=checkbox],[type=radio])';

let endpoint = '', asks = true, page = '', installed = false;
let visit: Session | null = null, done = false, closed = false;
let watching: Watch | undefined, timer: ReturnType<typeof setInterval> | undefined;
let batches = 0, sending = false, steps: Step[] = [], events: string[] = [], size = 0, rushed = 0;
// Batches the server has not confirmed. They follow the visitor to the next page.
let outbox: string[] = [];
// The size of the batch on its way, if it gets there even when the page closes.
let flying = 0;
// Batches on their way since the page was hidden. Hiding and closing are told apart, and closing does both.
const parting = new Set<string>();
// What the visitor last did, to tell a break they noticed from one in the background.
let acted = -Infinity, askSoon: ReturnType<typeof setTimeout> | undefined;
let asking: { host: HTMLElement; field: HTMLTextAreaElement; back: Element | null; at: number } | null = null;
// Milliseconds around a moment, or null when all of it is recorded.
let lead: { before: number; after: number } | null = null;
// Events are sent until then. 0 is not now: they wait in `held`, and what is too old to matter is let go.
let until = ALWAYS, held: Stretch[] = [], ending: ReturnType<typeof setTimeout> | undefined, renewing = false;
// The server does not keep a visit that is only steps, so they wait here too, until there is a moment.
let mum = false;
/** The part of the visits that is recorded, and the number this tab drew. */
let share = 1, luck = 1;
/** How long a visit must be, in milliseconds. */
let least = 0;
let hope: Hope | null = null, hoping: ReturnType<typeof setTimeout> | undefined;
/** When the page last changed, and when a page was last opened. */
let stirred = 0, opened = 0;
/** What is being filled in and was not sent: the field they were last in. `pressed` is when a button in it was. */
let form: { el: HTMLFormElement; field: Element; name: string; at: number; pressed: number } | null = null;
/** How often each error has been a moment on this page. */
const known = new Map<string, number>();

const hex = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
const load = (): Saved | null => { try { return JSON.parse(sessionStorage.getItem(STORE)!) as Saved | null; } catch { return null; } };
const save = (more?: Partial<Saved>) => { try { sessionStorage.setItem(STORE, JSON.stringify({ ...visit, luck, open: !closed, until, ...more })); return true; } catch { return false; /* full or blocked: the visit just ends with this page */ } };

// Addresses often carry tokens and emails after ? and #.
const bare = (url: string) => { try { const u = new URL(url, document.baseURI); return u.origin === location.origin ? u.pathname : u.origin + u.pathname; } catch { return ''; } };
const tidy = (text: unknown) => String(text ?? '').replace(/\s+/g, ' ').trim();
const noQueries = (text: string) => text.replace(/(https?:\/\/[^\s?#)"']+)[?#][^\s)"':]*/g, '$1');
const short = (text: string, n = 60) => text.length > n ? text.slice(0, n - 1) + '…' : text;
// People paste them anyway.
const scrub = (text: string) => tidy(text).replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[email]').replace(/\d(?:[ -]?\d){11,}/g, '[number]').replace(/(https?:\/\/[^\s?#]+)[?#]\S*/g, '$1');
const nameOf = (user: string | null) => String(user ?? '').slice(0, 100);

function browser() {
  const ua = navigator.userAgent;
  const name = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\/|FxiOS/.test(ua) ? 'Firefox' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const on = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
  return on ? name + ' on ' + on : name;
}

// A label can wrap its field. Take only the words.
const ownText = (el: Element) => Array.from(el.childNodes).filter(n => n.nodeType === 3 || (n instanceof Element && !n.matches('input,select,textarea') && !n.querySelector('input,select,textarea'))).map(n => n.textContent).join(' ');

// What a thing is called on the page. Never what was typed in it.
function label(el: Element): string {
  if (el.closest(PRIVATE)) return 'something hidden';
  const field = el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement ? el : null;
  const tag = field?.labels?.[0];
  if (tag && (tag.closest(PRIVATE) || tag.querySelector(PRIVATE))) return 'something hidden';
  const named = tidy(el.getAttribute('aria-label') || (tag && ownText(tag)) || el.getAttribute('title') || el.getAttribute('alt'));
  if (named) return short(named);
  if (field) return field.matches('[type=submit],[type=button]') ? short(tidy(field.value)) : short(tidy(field.getAttribute('placeholder') || field.name || 'a field'));
  if ((el as HTMLElement).isContentEditable) return 'a text field';
  if (el.querySelector(PRIVATE)) return el.tagName.toLowerCase();
  // A label around a filled-in field or an editor would give away what was typed.
  if (el.querySelector('select,textarea,[contenteditable]:not([contenteditable="false"])')) return short(tidy(ownText(el))) || el.tagName.toLowerCase();
  return short(tidy((el as HTMLElement).innerText)) || el.tagName.toLowerCase();
}

const idle = () => !!visit && Date.now() - visit.seen > IDLE;

/** Notes one step. Gives back whether it is something that broke. */
function step(kind: StepKind, text: string, more?: Pick<Step, 'status' | 'took' | 'stack'>) {
  if (!visit || done || idle()) return;
  const one = { at: Date.now(), kind, text: text.slice(0, kind === 'report' ? 500 : 300), ...more }, bad = isBreak(one);
  steps.push(one);
  if (bad || kind === 'rage' || kind === 'report' || kind === 'moment') visit.matters = true;
  if (bad) {
    // A page that keeps breaking would be recorded all the time.
    const same = text.replace(/\d+/g, '#'), times = known.get(same) ?? 0;
    if (times < 3 && !(times && until)) { known.set(same, times + 1); capture(one.at - (one.took ?? 0)); }
  } else if (kind === 'rage' || kind === 'moment') capture(one.at);
  // What went wrong was before they began to write.
  else if (kind === 'report') capture(asking?.at ?? one.at);
  // The first pages of a long wait matter least.
  if (mum && steps.length > 1000) steps.shift();
  // What broke is sent at once, but a page that keeps breaking does not send a request for each. The server takes 2000 steps at a time.
  if (steps.length >= 1000 || (bad && Date.now() - rushed > 1000)) { rushed = Date.now(); void flush(); }
  return bad;
}

// Asking the visitor
const ASK_CSS = `
  :host { all: initial; position: fixed; width: 0; height: 0; z-index: 2147483647; }
  * { box-sizing: border-box; }
  form { position: fixed; right: 16px; bottom: 16px; width: 340px; max-width: calc(100vw - 32px); max-height: calc(100vh - 32px); overflow: auto; margin: 0; padding: 16px; display: grid; gap: 12px; border: 1px solid #8a8a8a; border-radius: 8px; background: #fff; color: #1a1a1a; font: 400 15px/1.45 system-ui, sans-serif; text-align: left; box-shadow: 0 4px 16px #0003; animation: in .15s ease-out; }
  @keyframes in { from { opacity: 0; } }
  [hidden] { display: none !important; }
  #news { position: fixed; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .head { display: flex; align-items: start; justify-content: space-between; gap: 8px; }
  label { padding-top: 8px; font-size: 17px; font-weight: 600; line-height: 1.3; }
  p { margin: 0; color: #555; font-size: 14px; }
  #s { color: #1a1a1a; }
  #s:empty { display: none; }
  textarea { display: block; width: 100%; min-height: 84px; padding: 8px 10px; border: 1px solid #767676; border-radius: 6px; background: #fff; color: inherit; font: inherit; font-size: 16px; resize: vertical; }
  button { min-height: 44px; padding: 8px 16px; border: 1px solid #1a1a1a; border-radius: 6px; background: #1a1a1a; color: #fff; font: inherit; font-weight: 600; cursor: pointer; transition: background .15s; }
  button:hover { background: #404040; }
  button[aria-disabled=true] { background: #595959; cursor: default; }
  .close { flex: none; width: 44px; margin: -6px -8px 0 0; padding: 0; border-color: transparent; background: none; color: #555; }
  .close:hover { background: #eee; }
  .close svg { display: block; margin: auto; }
  :focus-visible { outline: 2px solid #1a1a1a; outline-offset: 2px; }
  @media (prefers-reduced-motion: reduce) { form { animation: none; } button { transition: none; } }`;
const ASK_HTML = `<form novalidate data-trail-block aria-labelledby="q">
  <div class="head"><label for="t" id="q">Did something go wrong?</label><button type="button" class="close" aria-label="Close"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13"/></svg></button></div>
  <textarea id="t" rows="3" maxlength="500" aria-describedby="n s" placeholder="What were you trying to do?"></textarea>
  <p id="n">Sent with a recording of this visit, so it can be fixed. Leave out passwords and card numbers.</p>
  <p role="status" id="s"></p>
  <button type="submit">Send</button>
</form><span role="status" id="news"></span>`;

function hush() {
  clearTimeout(askSoon); askSoon = undefined;
  if (!asking) return;
  const { host, back } = asking, held = host.shadowRoot!.activeElement;
  asking = null;
  host.remove();
  if (held && back?.isConnected) (back as HTMLElement).focus?.({ preventScroll: true });
}

// `called` is true when the visitor asked for it, so the text field may take the focus.
function ask(called: boolean): boolean {
  askSoon = undefined;
  if (!visit || done) return false;
  if (asking) { if (called) asking.field.focus(); return true; }
  visit.asked = true;
  save();
  const host = document.createElement('bloodtrail-ask');
  host.setAttribute('data-trail-block', '');
  const root = host.attachShadow({ mode: 'open' });
  // A constructed sheet also works on sites whose security policy refuses inline styles.
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(ASK_CSS);
  root.adoptedStyleSheets = [sheet];
  root.innerHTML = ASK_HTML;
  const form = root.querySelector('form')!, field = root.querySelector('textarea')!, status = root.getElementById('s')!, send = root.querySelector<HTMLButtonElement>('[type=submit]')!;
  asking = { host, field, back: document.activeElement, at: Date.now() };
  root.querySelector('.close')!.addEventListener('click', hush);
  // Typing here must not set off the app's own shortcuts.
  for (const name of ['keydown', 'keyup', 'keypress'] as const) host.addEventListener(name, e => { e.stopPropagation(); if (name === 'keydown' && e.key === 'Escape' && !e.isComposing) hush(); });
  let busy = false;
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const text = scrub(field.value);
    if (!text) { status.textContent = 'Write a few words first.'; field.focus(); return; }
    busy = true;
    send.setAttribute('aria-disabled', 'true');
    send.textContent = 'Sending';
    status.textContent = '';
    const sent = await deliver(text);
    if (asking?.host !== host) return;
    if (sent === 'lost') { status.textContent = 'This could not be sent. Recording has stopped for this visit.'; send.hidden = true; return; }
    root.getElementById('q')!.textContent = 'Thank you';
    status.tabIndex = -1;
    status.textContent = sent === 'sent' ? 'Your message was sent.' : 'You seem to be offline. Your message will be sent when you are back, if you keep this tab open.';
    if (root.activeElement) status.focus();
    field.hidden = send.hidden = root.getElementById('n')!.hidden = true;
    if (sent === 'sent') setTimeout(() => { if (asking?.host === host) hush(); }, 6000);
  });
  document.documentElement.append(host);
  if (called) field.focus();
  // Read out, since it appears without taking the focus. A live region only reports what changes in it.
  else setTimeout(() => { root.getElementById('news')!.textContent = 'Did something go wrong? You can write what happened in a form at the end of this page.'; }, 200);
  return true;
}

// Whether the server really has it.
async function deliver(text: string): Promise<'sent' | 'waiting' | 'lost'> {
  if (!visit || done) return 'lost';
  step('report', text);
  pack();
  const mine = outbox[outbox.length - 1]!;
  void flush();
  for (const until = Date.now() + 5000; Date.now() < until;) {
    await new Promise(r => setTimeout(r, 100));
    if (done || !visit) return 'lost';
    if (!outbox.includes(mine)) return 'sent';
  }
  return 'waiting';
}

// Asks once a visit, and only about something the visitor is likely to have noticed.
function broke() {
  if (!asks || !visit || visit.asked || done || asking || askSoon) return;
  if (Date.now() - acted > 5000) return;
  askSoon = setTimeout(ask, 500, false);
}

// Sending

/** Too short to be worth anything so far, so it waits here. Not when that is a lot: then it is no longer nothing. */
const early = (v: Partial<Session>) => !v.matters && v.seen! - v.began! < least && size + outbox.reduce((n, b) => n + b.length, 0) < HEAVY;

/** Lets go of all that was not sent. */
const drop = () => { steps = []; events = []; outbox = []; size = 0; };

function pack() {
  if (!visit || mum || (!steps.length && !events.length)) return;
  const head = { visit: visit.id, key: page + '-' + ++batches, user: visit.user, browser: browser(), width: innerWidth, steps, ...(lead && { partial: true }) };
  outbox.push([JSON.stringify(head), ...events].join('\n'));
  steps = []; events = []; size = 0;
  save();
}

// `error` for redirects: a sign-in page answering 200 would look like the recording had arrived.
// No headers of our own, which would cost another site a second request. The server knows gzip by its first bytes.
const post = (body: string | ArrayBuffer, keepalive: boolean) => fetch(endpoint + '/trail', { method: 'POST', body, keepalive, credentials: 'same-origin', redirect: 'error' });

/** The server has it, or gives back the steps of a visit that has nothing else yet. */
function took(body: string, status: number, mine: Session | null) {
  if (!outbox.includes(body)) return;
  outbox = outbox.filter(b => b !== body);
  if (status !== 202 || visit !== mine) return;
  const read = (body: string) => JSON.parse(body.split('\n', 1)[0]!) as { visit: string; steps: Step[] };
  // In order, and no more than the server takes at a time.
  const { visit: id, steps: back } = read(body), join = (more: Step[]) => [...back, ...more].sort((a, b) => a.at - b.at).slice(-1500);
  if (id !== mine?.id) return;
  // With what is sent next, so a moment that is waiting there comes with all that was before it.
  const next = outbox[0], head = next && !parting.has(next) && read(next);
  if (head && head.visit === id) outbox[0] = JSON.stringify({ ...head, steps: join(head.steps) }) + next.slice(next.split('\n', 1)[0]!.length);
  else steps = join(steps);
  // Not if there has been a moment since, which is on its way.
  mum = !until && !events.length && !outbox.length;
}

/** Compressed by the browser, away from the page's own thread. As it is, if it is short or the browser cannot. */
async function squeeze(body: string): Promise<string | ArrayBuffer> {
  if (body.length < 1000 || typeof CompressionStream === 'undefined') return body;
  try { return await new Response(new Blob([body]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(); } catch { return body; }
}

async function flush() {
  if (done || !visit || early(visit)) return;
  pack();
  if (sending) return;
  sending = true;
  while (outbox.length && !done) {
    const body = outbox[0]!;
    if (parting.has(body)) break;
    const small = await squeeze(body);
    // Recording can have stopped meanwhile, and then nothing more may be sent.
    if (outbox[0] !== body) continue;
    const mine: Session | null = visit, bytes = typeof small === 'string' ? small.length : small.byteLength;
    let status = 0;
    if (bytes < BEACON) flying = bytes;
    try { status = (await post(small, bytes < BEACON)).status; } catch { /* offline: try again later */ }
    flying = 0;
    // Refused for good, unless a new visit has started meanwhile.
    if ([401, 403, 404, 405, 413].includes(status) && visit === mine) {
      console.warn(`bloodtrail: ${endpoint}/trail answered ${status}, so this visit is not recorded${status === 413 ? ' any further. It is over `maxVisitBytes`, or this page is too large to send.' : `. Check that the handler is mounted there${status === 403 ? ' and that this site is in `origins`' : ''}.`}`);
      end();
      break;
    }
    if (status === 0 || status === 429 || status >= 500) {
      // Away for too long: stop, rather than fill the visitor's memory.
      if (outbox.reduce((n, b) => n + b.length, 0) > 2 * HEAVY) end();
      break;
    }
    took(body, status, mine);
  }
  sending = false;
}

function leave() {
  if (done || !visit) return;
  // What was typed in a password is told now, since the field is never left.
  watching?.settle();
  pack();
  // Whatever is not confirmed is sent again from the next page. The server ignores repeats.
  let room = CARRY, from = held.length;
  while (from && (room -= held[from - 1]!.size) > 0) from--;
  // The storage is the app's too, and can be full. Then only the lead-up is lost.
  const waiting = { outbox, mum, ...(mum && { steps }) };
  if (!save({ ...waiting, held: held.slice(from) })) save(waiting);
  if (early(visit)) return;
  // Not compressed: there is no time to wait for it.
  room = BEACON - flying;
  for (const [i, body] of outbox.entries()) {
    if (body.length > room || (i === 0 && flying)) continue;
    room -= body.length;
    if (parting.has(body)) continue;
    parting.add(body);
    const mine = visit;
    post(body, true).then(r => { if (r.ok) took(body, r.status, mine); }, () => {}).finally(() => parting.delete(body));
  }
}

/** Ends this visit for good: nothing more is recorded until it would have ended by itself. */
function end() {
  done = true;
  if (!asking) hush();
  halt();
  save({ done: true });
}
function halt() {
  watching?.stop(); watching = undefined;
  clearInterval(timer);
  begun();
  drop();
  form = null; answered();
}

// Recording

function put(line: string) {
  // The server takes only so much at a time.
  if (events.length && size + line.length > HEAVY) pack();
  events.push(line);
  size += line.length;
}

function keep(event: Watched) {
  const { type, timestamp: at } = event, line = JSON.stringify(event);
  // What waits has to begin with a picture, so the end of a moment is where the next picture is.
  if (type === START && until && at >= until) rest(at);
  if (until) {
    put(line);
    if (type === PICTURE || size > HEAVY) queueMicrotask(flush);
    return;
  }
  if (type === START) held.push({ at, lines: [], base: 0, size: 0 });
  const last = held[held.length - 1];
  if (!last) return;
  const { source, type: did } = event.data as { source?: number; type?: number };
  // A field that is in use stays so. Any other press is over at once.
  last.lines.push([at, line, type !== 3 ? 0 : source === 2 ? (did === 5 || did === 6 ? 0 : PRESS) : source === 1 || source === 6 || source === 12 ? MOVE : 0]);
  last.size += line.length;
  if (type === PICTURE) last.base = last.size;
  // Someone who writes to us writes about what was before that.
  const from = (asking?.at ?? at) - lead!.before;
  while (held[1] && (held[1].at <= from || held.reduce((n, h) => n + h.size, 0) > HEAVY)) held.shift();
  // A new picture when the changes weigh more than the page itself, so a page that is still is not read again.
  const grown = last.size - last.base;
  if (renewing || !last.base || (grown < HEAVY / 2 && (grown < Math.max(last.base, 1e5) || at - last.at < 10e3))) return;
  renewing = true;
  const renew = () => { renewing = false; if (!until) watching?.again(); };
  // When the page has nothing better to do. Not every browser can say when that is.
  if (typeof requestIdleCallback === 'function') requestIdleCallback(renew, { timeout: 2000 }); else setTimeout(renew);
}

/** Nothing is sent from here on, until there is a moment. */
function rest(at = Date.now()) {
  clearTimeout(ending);
  until = 0;
  put(JSON.stringify({ type: REST, timestamp: at }));
}
/** The moment is over: the page is read again, and with that `keep` begins to hold back. */
function over() {
  until = Math.min(until, Date.now());
  watching?.again();
}
function endLater() {
  clearTimeout(ending);
  ending = setTimeout(over, until - Date.now());
}

/** Sends what has been held back, from `cut` on. The page as it was then is the picture with what had happened to it. */
function release(cut: number) {
  while (held[1] && held[1].at <= cut) held.shift();
  for (const { lines } of held) {
    let moved = -1;
    lines.forEach(([at, , kind], i) => { if (at < cut && kind === MOVE) moved = i; });
    lines.forEach(([at, line, kind], i) => {
      if (at >= cut) put(line);
      // The time is the first number after the type.
      else if (!kind || i === moved) put(line.replace(/"timestamp":\d+/, '"timestamp":' + cut));
    });
  }
  held = [];
}

/** Something happened that is worth a replay: sends what led to it, and what comes of it. */
function capture(at: number) {
  if (!lead) return;
  mum = false;
  const was = until;
  until = Math.max(until, Date.now() + lead.after);
  endLater();
  if (!was) release(at - lead.before);
}

/** Where a visit begins, or where the page before left off: in the middle of a moment, or waiting for one. */
function begun(from?: Saved | null) {
  clearTimeout(ending);
  known.clear();
  held = [];
  until = lead ? 0 : ALWAYS;
  if (mum || from?.mum) steps = from?.steps ?? [];
  mum = !!lead && !!from?.mum;
  if (!lead || !from) return;
  const were = from.until ?? 0;
  if (were > Date.now() && were !== ALWAYS) { until = were; endLater(); }
  else if (were) rest();
  else if (Array.isArray(from.held)) held = from.held;
}

function tune({ record, share: part, atLeast, console: logs }: RecorderOptions) {
  const seconds = (n: unknown, or: number) => Math.min(typeof n === 'number' && n >= 0 ? n : or, 3600) * 1000;
  share = typeof part === 'number' && part >= 0 ? part : 1;
  least = seconds(atLeast, 0);
  logging = !!logs;
  if (logging) listenIn();
  const was = lead, { before, after }: Moments = typeof record === 'object' && record || {};
  lead = record && record !== 'all' ? { before: seconds(before, 30), after: seconds(after, 10) } : null;
  if (!visit || done || !was === !lead) return;
  if (lead) over();
  else { mum = false; clearTimeout(ending); const waited = !until; until = ALWAYS; if (waited) release(Date.now()); }
}

/** Takes a picture of the page and follows it from there. */
function record() {
  watching?.stop();
  watching = undefined;
  if (!visit || done) return;
  watching = watch(event => {
    // Nobody is there: nothing is kept until they are back, and then there is a new picture.
    if (done || !visit || idle()) return;
    noticed(event);
    keep(event);
  }, () => {
    if (done || !visit) return;
    if (idle()) renew(); else visit.seen = Date.now();
  });
}

const fresh = (user = ''): Session => { const now = Date.now(); failed = 0; stacks.clear(); slow.clear(); logged.clear(); return { id: hex(16), seen: now, began: now, user, asked: false }; };

// Half an hour in which the visitor did nothing, or someone else signing in, is a new visit with a fresh picture of the page.
function renew(user = visit?.user) {
  // Too short to be kept.
  if (visit && early(visit)) drop(); else { pack(); void flush(); }
  form = null; answered();
  hush();
  const mine = visit = fresh(user);
  begun();
  save();
  queueMicrotask(() => { if (visit === mine) { step('page', bare(location.href)); record(); } });
}

// Clicks nothing comes of

/** Something came of the last click. `slowly` is whether it may be told how long that took: only if the page changed, and not by itself. */
function answered(slowly = false) {
  const was = hope;
  hope = null;
  clearTimeout(hoping);
  if (was && slowly && !was.restless && Date.now() - was.at >= SLOW_CLICK) step('slow', was.name, { took: Date.now() - was.at });
}
/** Nothing has. Not told of what the browser is still fetching, or of what may have been drawn where the recorder cannot see it. */
function inVain() {
  const was = hope;
  if (!was) return;
  const { el, click, sent, asks, at } = was;
  // The server is slow, which is another thing.
  if (asks && waiting && !document.hidden) { clearTimeout(hoping); hoping = setTimeout(inVain, 1000); return; }
  answered();
  const away = sent ? !sent.defaultPrevented : !click.defaultPrevented && el.matches('a:not([href="#"],[href^="javascript:" i])');
  if (!away && !document.hidden && !document.querySelector('canvas')) step('dead', was.name, { took: Date.now() - at });
}
/** What the recorder saw of the page, which costs nothing more to look at. */
function noticed({ type, timestamp, data }: Watched) {
  if (type === CHANGE) {
    stirred = timestamp;
    answered(true);
    // Taken off the page with what was filled in, and never sent.
    if (form && !form.el.isConnected) gaveUp();
  } else if (hope && type === 3 && [3, 5].includes((data as { source: number }).source)) answered();
}
function gaveUp() {
  const was = form;
  form = null;
  if (was) step('left', was.name, { took: Date.now() - was.at });
}

/** A link to where they are already. */
const here = (el: Element) => { const to = (el as HTMLAnchorElement).href; return typeof to === 'string' && el.getAttribute('href') !== '#' && to.split('#')[0] === location.href.split('#')[0]; };

const recent: { el: Element; t: number }[] = [];
function onClick(e: MouseEvent) {
  const path = e.composedPath();
  if (!visit || done || path.some(n => n instanceof Element && n.localName === 'bloodtrail-ask')) return;
  const from = path[0], at = from instanceof Element ? from : e.target;
  if (!(at instanceof Element)) return;
  const before = acted, now = acted = Date.now();
  const el = at.closest('a,button,input,select,textarea,label,summary,[role=button],[role=link],[role=tab],[onclick]') || at;
  // Inside a component of its own, the element that hides it can be further out.
  const hidden = path.some(n => n instanceof Element && n.matches(PRIVATE));
  const name = hidden ? 'something hidden' : el === document.documentElement || el === document.body ? 'the page' : label(el);
  if (hope && hope.el !== el) {
    // They waited for it, and went on.
    if (now - hope.at >= TIRED && !hope.asks) inVain(); else hope.restless = true;
  }
  step('click', name);
  if (form && (el as HTMLButtonElement).form === form.el && el.matches('button,[type=submit],[type=button],[type=image]')) form.pressed = now;
  if (e.isTrusted && hope?.el !== el && el.matches(ANSWERS) && !here(el)) {
    answered();
    // What changed a while after the last thing they did was the page's own doing.
    hope = { el, name, at: now, click: e, restless: now - stirred < GIVE_UP && stirred - before > 1500 };
    hoping = setTimeout(inVain, GIVE_UP);
  }
  if (el.matches(TEXTS) || (el as HTMLElement).isContentEditable) return;
  recent.push({ el, t: e.timeStamp });
  if (recent.length > 3) recent.shift();
  if (recent.length === 3 && recent.every(c => c.el === el) && e.timeStamp - recent[0]!.t < 1000) { step('rage', name); recent.length = 0; broke(); }
}

// The last stack for each message. The same one again is not sent again.
const stacks = new Map<string, string>();
/** The calls that led to an error, without its message and without queries: those can be private. */
function stackOf(error: unknown, text: string) {
  if (!(error instanceof Error)) return;
  const stack = String(error.stack).replace(error.message, '').split('\n')
    .filter(line => /^\s*(at .+|.*@\S+|\w+:\/\/\S+):\d+:\d+\)?$/.test(line)).slice(0, 12)
    .map(line => line.trim().replace(/(:\/\/[^\s?#]+)[?#].*?(:\d+:\d+\)?)$/, '$1$2')).join('\n').slice(0, 4000);
  if (!stack || stacks.get(text) === stack) return;
  stacks.set(text, stack);
  return { stack: stacks.size > 100 ? '' : stack };
}

/** The slow requests that were told of on this page. */
const slow = new Set<string>();
let failed = 0, waiting = 0, left = 0;
const leaving = () => { left = Date.now() + 10000; };
/** Follows one request. What comes back is told how it ended: with a status, 0 for no answer, or nothing if it was called off. */
function follow(method: string, address: unknown) {
  const from = Date.now();
  let to: string | undefined;
  const where = () => to ??= bare(address as string), ours = () => where().startsWith(bare(endpoint) + '/');
  // The visitor waits for it if it comes of what they just did, or of a page that just opened. Others, such as one that is always open, are the page's own.
  const wanted = from - Math.max(acted, opened) < 1000;
  if (hope && from - hope.at < 1000 && !ours()) hope.asks = true;
  // Many forms are sent like this, and not as a form.
  if (form && !/^(get|head)$/i.test(method) && (where()[0] === '/' || from - form.pressed < 5000) && !ours()) form = null;
  // Only while there is a request: some browsers do not keep a page to go back to when it listens for this.
  if (!waiting++) addEventListener('beforeunload', leaving);
  return (status?: number) => {
    if (!--waiting) removeEventListener('beforeunload', leaving);
    // A browser gives up what is under way when the visitor goes to another page.
    const took = Date.now() - from, good = !!status && status < 400;
    if (status === undefined || (good ? took < SLOW_REQUEST || !wanted : !status && (closed || Date.now() < left))) return;
    // Only what begins as a path or as http. A page that keeps asking a server that is down does not have to tell every time.
    if (!/^[/h]/.test(where()) || ours()) return;
    const text = scrub(method + ' ' + where().replace(/[^/]+(@|%40)[^/]+/g, '[email]'));
    // A slow one once a page, or it would be told all day.
    if (good ? slow.has(text) || slow.size > 50 : ++failed > 100) return;
    if (good) slow.add(text);
    if (step('request', text, { status: status || (navigator.onLine ? 0 : -1), took })) broke();
  };
}

function fault(message: unknown, error: unknown, where = '') {
  const text = short(noQueries(tidy(message)), 240) + where;
  step('error', text, stackOf(error, text));
}

/** What was told of the console on this page, and whether it may be. */
const logged = new Set<string>();
let logging = false, listening = false;
/** Notes what is written with `console.error`. Only its words: an object can have anything in it. */
function listenIn() {
  if (listening) return;
  listening = true;
  const write = console.error, word = (a: unknown) => a instanceof Error || (typeof a !== 'object' && typeof a !== 'function') || !a ? String(a) : 'an object';
  console.error = function (this: unknown, ...args: unknown[]) {
    write.apply(this, args);
    if (logging && visit && !done && logged.size < 50) try {
      const rest = [...args], first = typeof rest[0] === 'string' ? (rest.shift() as string).replace(/%[sdifoOc]/g, sign => rest.length ? sign === '%c' ? (rest.shift(), '') : word(rest.shift()) : sign) : '';
      // Cut first, so a long one costs no more than a short one.
      const text = short(scrub([first, ...rest.map(word)].join(' ').slice(0, 2000)), 240);
      if (!text || logged.has(text)) return;
      logged.add(text);
      step('console', text, stackOf(args.find(a => a instanceof Error), text));
    } catch { /* one that cannot be put in words */ }
  };
}

/** Tells how long the page took to show, if that was long: when the largest thing on it was drawn. */
function showing() {
  const types = globalThis.PerformanceObserver?.supportedEntryTypes ?? [], type = ['largest-contentful-paint', 'paint'].find(t => types.includes(t));
  // Nothing is drawn in a tab that is not looked at.
  let hidden = document.hidden || performance.getEntriesByType('visibility-state').some(e => e.name === 'hidden'), shown = 0;
  if (!type || hidden) return;
  const see = new PerformanceObserver(list => { for (const e of list.getEntries()) shown = e.startTime; });
  see.observe({ type, buffered: true });
  document.addEventListener('visibilitychange', () => { hidden = true; }, { once: true });
  // What is drawn after the page has loaded is its own doing.
  const loaded = () => setTimeout(() => {
    see.disconnect();
    const load = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming & { activationStart?: number } | undefined, took = Math.round(shown - (load?.activationStart ?? 0));
    if (load && !hidden && took >= SLOW_PAGE) step('slow', bare(load.name), { took });
  }, 1000);
  if (document.readyState === 'complete') loaded(); else addEventListener('load', loaded, { once: true });
}

/** Listens to the page's requests. They go out and come back as they would without this. */
function requests() {
  const ask = window.fetch;
  window.fetch = function (this: unknown, ...args: Parameters<typeof fetch>) {
    // An address has none of what a Request has.
    const [input, init] = args, asked = input as Partial<Request> | undefined;
    const end = follow(init?.method ?? asked?.method ?? 'GET', asked?.url ?? input);
    // What is handed on settles the same way, so an error nobody catches is still reported as one.
    return ask.apply(this as Window, args).then(
      // An answer the page may not look into has no status either.
      answer => { end(answer.status || undefined); return answer; },
      // An app can call it off with a reason of its own. Out of time is not called off.
      (error: unknown) => { end((init?.signal ?? asked?.signal)?.aborted && (error as Error | null)?.name !== 'TimeoutError' ? undefined : 0); throw error; },
    );
  };
  const xhr = XMLHttpRequest.prototype, open = xhr.open;
  xhr.open = function (this: XMLHttpRequest, ...args: unknown[]) {
    this.addEventListener('loadstart', () => {
      const end = follow(args[0] as string, args[1]), over = new AbortController();
      // Before the page hears of it: it can use the same one again right away, and then the status is gone.
      for (const name of ['load', 'error', 'timeout', 'abort']) this.addEventListener(name, () => { over.abort(); end(name === 'abort' ? undefined : this.status); }, { capture: true, signal: over.signal });
    }, { once: true });
    return open.apply(this, args as Parameters<XMLHttpRequest['open']>);
  };
}

/** Keeps the form that is being filled in, from the first field something is written in. A search is not a form to them. */
function typed(e: Event) {
  const el = e.target;
  if (form && el === form.field) { form.at = Date.now(); return; }
  if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) || !el.form) return;
  // What the browser fills in by itself does not say how it was typed.
  if (form?.el !== el.form && (!(e as InputEvent).inputType || !el.matches(TEXTS) || el.matches('[type=search],[type=range],[type=file],[role=search] *,search *'))) return;
  // Its name is read while it is on the page, where it can be marked as private.
  form = { el: el.form, field: el, name: label(el), at: Date.now(), pressed: form?.el === el.form ? form.pressed : 0 };
}

let path = '';
function moved() {
  const now = bare(location.href);
  if (now === path) return;
  path = now;
  opened = Date.now(); slow.clear();
  answered(true);
  step('page', path);
}

/** Listens to the page. Once: everything here does nothing while there is no visit. */
function install() {
  if (installed) return;
  installed = true;
  requests();
  showing();
  // Script that clicks a link to fetch a file, or a field to pick one. The browser answers, and the page does not change.
  const press = HTMLElement.prototype.click;
  HTMLElement.prototype.click = function () { answered(); press.call(this); };
  // The browser's own boxes are an answer too.
  for (const name of ['alert', 'confirm', 'prompt'] as const) {
    const was = window[name] as (...args: unknown[]) => unknown;
    (window as unknown as Record<string, unknown>)[name] = (...args: unknown[]) => { answered(); return was.apply(window, args); };
  }
  // Other answers the page itself shows nothing of: another window, a sound, a field that is not right, a popover. Later on, it is the visitor who goes to another field.
  for (const name of ['focusin', 'invalid', 'toggle', 'play', 'pause', 'fullscreenchange', 'beforeprint']) addEventListener(name, e => { if (hope && (e.type !== 'focusin' || Date.now() - hope.at < TIRED)) answered(); }, true);
  addEventListener('blur', e => { if (e.target === window) answered(); });
  for (const name of ['pushState', 'replaceState'] as const) {
    const was = history[name];
    history[name] = function (this: History, ...args: Parameters<History['pushState']>) { was.apply(this, args); moved(); };
  }
  addEventListener('popstate', moved);
  addEventListener('click', onClick, true);
  addEventListener('change', e => { if (e.target instanceof Element && e.target.matches('input,select,textarea')) step('fill', label(e.target)); }, true);
  addEventListener('input', typed, true);
  addEventListener('submit', e => { if (e.target instanceof Element) { acted = Date.now(); if (hope) hope.sent = e; if (form?.el === e.target) form = null; step('submit', e.target.closest(PRIVATE) ? 'something hidden' : e.target.getAttribute('aria-label') || 'the form'); } }, true);
  addEventListener('error', e => {
    if (!e.message) return;
    const where = e.filename ? ' (' + bare(e.filename).split('/').pop() + ':' + e.lineno + ')' : '';
    fault(e.message, e.error, where);
    // Browsers report this one for layouts that work fine.
    if (!/^ResizeObserver loop/.test(e.message)) broke();
  });
  addEventListener('unhandledrejection', e => {
    const reason = e.reason as { message?: unknown; name?: unknown } | undefined;
    // An error in words says what kind it is too.
    fault(reason instanceof Error ? reason : reason?.message ?? reason, reason);
    if (reason?.name !== 'AbortError') broke();
  });
  addEventListener('pagehide', () => { closed = true; answered(); gaveUp(); leave(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') leave(); });
  // Back from the browser's page cache: carry on.
  addEventListener('pageshow', e => { closed = false; if (e.persisted && visit && !done) { const last = load(); begun(last?.id === visit.id ? last : null); save(); step('page', path); record(); } });
}

/**
 * Starts recording, or carries on with this tab's visit. Call it when the visitor has agreed, if you need
 * their consent. Does nothing on the server, or in browsers that send Global Privacy Control.
 */
export function start(options: RecorderOptions = {}): void {
  if (typeof window === 'undefined') return;
  endpoint = new URL(options.endpoint ?? '/api/bloodtrail', location.href).href.replace(/\/+$/, '');
  asks = options.ask !== false;
  tune(options);
  if (visit) { identify(options.user); return; }
  if ((navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
  const old = load(), recentVisit = old && Date.now() - old.seen < IDLE ? old : null;
  // The server refused this visit.
  if (recentVisit?.done) return;
  const user = options.user === undefined ? undefined : nameOf(options.user);
  const same = recentVisit && !recentVisit.open && /^[0-9a-f]{32}$/.test(recentVisit.id) && (user === undefined || !recentVisit.user || recentVisit.user === user) ? recentVisit : null;
  luck = old?.luck ?? Math.random();
  if (!same && luck >= share) {
    // Kept, or every page would draw again and nobody would stay out for long.
    try { sessionStorage.setItem(STORE, JSON.stringify({ luck })); } catch { /* then it does */ }
    return;
  }
  page = hex(4); batches = 0; done = false;
  visit = same ? { id: same.id, seen: Date.now(), user: user ?? same.user ?? '', asked: !!same.asked, began: same.began, matters: same.matters } : fresh(user ?? recentVisit?.user);
  // The visit before this one can have been too short.
  outbox = [];
  if (Array.isArray(old?.outbox) && (same || !early(old))) outbox = old.outbox;
  begun(same);
  save();
  install();
  path = bare(location.href);
  opened = Date.now();
  step('page', path);
  timer = setInterval(flush, EVERY);
  begin();
}

/** The picture is taken when the whole page is there. */
function begin() {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin, { once: true });
  else if (visit && !watching) record();
}

/**
 * Stops recording and forgets the visit in this tab. What was already sent stays on the server.
 * `start()` after this begins a new visit.
 */
export function stop(): void {
  if (typeof window === 'undefined') return;
  hush();
  halt();
  visit = null; done = false;
  try { sessionStorage.removeItem(STORE); } catch { /* blocked: there is nothing there */ }
}

/** Says who the visitor is once you know, or `null` when they sign out. Someone else starts a new visit. */
export function identify(user: string | null | undefined): void {
  if (!visit || done || user === undefined) return;
  const name = nameOf(user);
  if (visit.user === name) return;
  if (visit.user) renew(name);
  else { visit.user = name; save(); }
}

/**
 * Names something that happened, such as a declined payment. It is a step of the visit, and with `record: 'moments'`
 * it is recorded with what led to it. Does nothing if nothing is being recorded.
 */
export function moment(name: string): void {
  if (typeof window !== 'undefined') step('moment', short(scrub(name), 100) || 'a moment');
}

/** Opens the question "Did something go wrong?", from a button of your own. False if nothing is being recorded. */
export const report = (): boolean => ask(true);

/** The id of the visit being recorded, to keep with a support ticket or an error report. */
export const currentVisit = (): string | null => visit && !done ? visit.id : null;
