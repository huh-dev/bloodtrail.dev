/**
 * Reads the page and follows what changes in it, for the recorder. What is new is read once, and what stayed
 * is not read again.
 *
 * Anything private is masked here: what is typed is only counted, `data-trail-mask` turns text into stars, and
 * what is in `data-trail-block` is never read.
 */
import { CHANGE, PICTURE, type Adopt, type Attrs, type Change, type Doc, type Extra, type Picture, type Plain, type Rule, type Sent, type Sheet } from './wire.ts';

/** What happened, as the player takes it: rrweb's own events, and ours for the page and its changes. */
export interface Watched { type: number; timestamp: number; data: object }
export interface Watch {
  /** Tells what is still held back, such as a password that is being typed. */
  settle(): void;
  /** Takes a new picture of the page, and goes on from there. */
  again(): void;
  stop(): void;
}

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
type Root = Document | ShadowRoot;
type Loose = Record<string, unknown>;

const MASK = '[data-trail-mask],[contenteditable]:not([contenteditable="false" i])';
const FIELDS = 'input,textarea,select';
const SVG = 'http://www.w3.org/2000/svg';
/** As many stars as the player draws. */
const MOST = 1e5;
/** Fields whose value is what it says on them. */
const LABELS = new Set(['button', 'submit', 'reset', 'image']);
/** Attributes that hold words, and are as private as the text in a masked element. */
const WORDS = new Set(['alt', 'title', 'placeholder', 'label', 'aria-label', 'aria-description', 'aria-valuetext', 'aria-placeholder', 'aria-roledescription']);
const FOLLOW: MutationObserverInit = { subtree: true, childList: true, attributes: true, characterData: true };

// The elements that are more than their attributes and what is in them.
const FIELD = 1, OPTION = 2, BARE = 3, EMPTY = 4, STYLE = 5, LINK = 6, FRAME = 7, META = 8, DIALOG = 9;
const KIND: Record<string, number | undefined> = Object.assign(Object.create(null), {
  input: FIELD, textarea: FIELD, select: FIELD, option: OPTION,
  // Sent as a name only. A title is not on the page, and can say whose page it is.
  script: BARE, title: BARE,
  noscript: EMPTY, style: STYLE, link: LINK, iframe: FRAME, frame: FRAME, meta: META, dialog: DIALOG,
});
/** rrweb's numbers for what a pointer did. A finger down and up are 7 and 9. */
const DID: Record<string, number> = { pointerup: 0, pointerdown: 1, click: 2, contextmenu: 3, dblclick: 4, focus: 5, blur: 6, pointercancel: 10 };

const stars = (text: string) => text.replace(/\S/g, '*');
const worded = (name: string, kind: number | undefined) => WORDS.has(name) || (name === 'value' && (kind === FIELD || kind === OPTION));
// Addresses often carry tokens and emails after ? and #.
const plain = (url: string) => { try { const u = new URL(url); return u.origin + u.pathname; } catch { return ''; } };
const target = (e: Event) => (e.composedPath?.()[0] ?? e.target) as Node | null;
const above = (n: Node) => n.parentNode ?? (n as ShadowRoot).host ?? null;
const inUse = (el: Element) => (el.getRootNode() as Root).activeElement === el;
const modal = (el: Element) => { try { return el.matches(':modal'); } catch { return false; } };
/** Script written into the page, as in `onclick`. It never runs in a replay, and can have anything in it. */
const handler = (el: Element, name: string) => name.charCodeAt(0) === 111 && name.charCodeAt(1) === 110 && name in el;
const frameOf = (el: Element) => { try { return (el as HTMLIFrameElement).contentDocument; } catch { return null; } };
/** The rules as the browser has them, which is more than the text when script has put rules in. Null for another site's. */
function cssOf(sheet: CSSStyleSheet | null | undefined): string | null {
  try {
    const rules = sheet!.cssRules;
    let css = '';
    for (let i = 0; i < rules.length; i++) css += rules[i]!.cssText;
    return css;
  } catch { return null; }
}
/** The same, rule by rule. */
function rulesOf(sheet: CSSStyleSheet | null | undefined): string[] | null {
  try { return Array.from(sheet!.cssRules, rule => rule.cssText); } catch { return null; }
}
/** Inside a marked element, also when the mark is outside the component or the frame this is in. */
function hidden(n: Node): boolean {
  let at = (n.nodeType === 1 ? n : (n as ShadowRoot).host) as Element | null | undefined;
  while (at) {
    if (at.closest(MASK)) return true;
    const root = at.getRootNode() as { host?: Element; defaultView?: Window | null };
    at = root.host ?? root.defaultView?.frameElement;
  }
  return false;
}
/** Where a rule is: its place in each rule around it, outermost first. */
function placeOf(rule: CSSRule): number[] | null {
  const place: number[] = [];
  for (let r: CSSRule | null = rule; r; r = r.parentRule) {
    const rules = (r.parentRule as CSSGroupingRule | null ?? r.parentStyleSheet)?.cssRules;
    if (!rules) return null;
    place.unshift(Array.prototype.indexOf.call(rules, r));
  }
  return place;
}

/**
 * Sends the page as it is, then every change to it, the pointer, the scrolling and what is typed.
 * If following a change fails, what is known of the page cannot be trusted, so it begins again with a new picture.
 * `touched` is called for whatever the visitor does, also where nothing about it is sent.
 */
export function watch(emit: (event: Watched) => void, touched: () => void): Watch {
  let left = 2, now!: Watch;
  const begin = (): Watch => now = open(emit, touched, () => { now.stop(); if (left-- > 0) begin(); });
  begin();
  return { settle: () => now.settle(), again: () => now.again(), stop: () => { left = 0; now.stop(); } };
}

/** Whether this page has been read before. By then it can be scrolled, and a field can be in use. */
let seen = false;

function open(emit: (event: Watched) => void, touched: () => void, failed: () => void): Watch {
  const off = new AbortController(), undo: (() => void)[] = [];
  let on = true;
  // The number each node has in the player. One that is taken out and put back gets a new number.
  let ids = new WeakMap<Node, number>();
  let next = 1;
  /** Elements whose insides are not followed, and those left out altogether. */
  let closed = new WeakSet<Node>(), blocked = new WeakSet<Node>();
  /** The rules of each <style> whose text has changed, as the player has them. Forgotten when script puts a rule in. */
  let written = new WeakMap<Element, string[]>();
  /** Stylesheets made in script. */
  let made = new WeakMap<CSSStyleSheet, number>(), adopters = new WeakSet<Root>();
  let nextSheet = 1;
  /** What each field was last said to hold: how many characters, or -1 and -2 for ticked and not. */
  let known = new WeakMap<Element, number>();
  const passwords = new WeakSet<Element>(), held = new Set<Field>();
  const docs = new Set<Document>(), entered = new WeakSet<object>();
  // What waits for the next look at the page.
  const attached = new Set<Element>(), loaded = new Set<Element>(), adopting = new Set<Root>();
  /** Rules put into stylesheets, by the element or the number of the stylesheet. */
  let rules: [of: Node | number, at: Rule[1], text?: string][] = [], queued = false;
  /** The event being written, for the stylesheets met on the way. */
  let out: { sheets?: Sheet[]; adopt?: Adopt[] } = {};
  let address = '', base = '';
  /** What is scrolled when the page is read again. Null the first time, when that is not worth asking every element. */
  let far: Node[] | null = null;

  const send = (type: number, data: object) => { if (on) emit({ type, timestamp: Date.now(), data }); };
  const act = (data: object) => send(3, data);
  // Nothing here may throw into the page: it would be recorded as an error of the page's own.
  const safe = <E>(fn: (e: E) => void) => (e: E) => { if (on) try { fn(e); } catch { /* one thing less in the replay */ } };
  const refOf = (n: Node) => { const id = ids.get(n); return id === undefined ? undefined : n.nodeType === 11 ? -id : id; };
  const soon = () => { if (!queued) { queued = true; queueMicrotask(() => { queued = false; if (on) changed(watcher.takeRecords()); }); } };

  // Reading

  function element(n: Element, masked: boolean): Sent {
    const id = next++, tag = n.localName, kind = KIND[tag], list = n.attributes;
    ids.set(n, id);
    let attrs: Attrs | 0 = 0, block = false;
    for (let i = 0; i < list.length; i++) {
      const a = list[i]!, name = a.name;
      if (handler(n, name)) continue;
      (attrs ||= {})[name] = a.value;
      if (name === 'data-trail-block') block = true;
      else if (name === 'data-trail-mask' || (name === 'contenteditable' && a.value.toLowerCase() !== 'false')) masked = true;
    }
    if (block) {
      // Only its size, and its class, which can be what places it. The player sets the size of what is inside the padding.
      const box = n.getBoundingClientRect(), css = getComputedStyle(n), edge = (...sides: string[]) => css.boxSizing === 'border-box' ? 0 : sides.reduce((sum, side) => sum + (parseFloat(css.getPropertyValue('padding-' + side)) || 0) + (parseFloat(css.getPropertyValue('border-' + side + '-width')) || 0), 0);
      const kept: Attrs = { rr_width: +(box.width - edge('left', 'right')).toFixed(2) + 'px', rr_height: +(box.height - edge('top', 'bottom')).toFixed(2) + 'px' };
      if (attrs && attrs.class !== undefined) kept.class = attrs.class;
      closed.add(n); blocked.add(n);
      return [tag, kept];
    }
    if (far && n !== document.scrollingElement && (n.scrollTop || n.scrollLeft)) far.push(n);
    if (masked && attrs) for (const name in attrs) if (worded(name, kind)) attrs[name] = stars(attrs[name]!);
    switch (kind) {
      case BARE: closed.add(n); return [tag, 0];
      case EMPTY: closed.add(n); return [tag, attrs];
      case FIELD: {
        const el = n as HTMLInputElement, type = el.type, has: Attrs = attrs || {};
        if (type === 'password') passwords.add(el);
        // Halfway through a password: told when the field is left, as always.
        if (inUse(el) && secret(el)) { delete has.value; delete has.checked; held.add(el); }
        else if (type === 'checkbox' || type === 'radio') {
          if (el.checked) has.checked = ''; else delete has.checked;
          known.set(el, el.checked ? -1 : -2);
        } else if (!LABELS.has(type)) {
          // What it holds now, which is not always what its attribute says.
          const many = el.value.length;
          if (many) has.value = '*'.repeat(Math.min(many, MOST)); else delete has.value;
          known.set(el, many);
        }
        attrs = has;
        // The text in a textarea is what it held at first.
        if (tag === 'textarea') { closed.add(n); return [tag, attrs]; }
        break;
      }
      // Which one is chosen is as private as what is typed.
      case OPTION: if (attrs) delete attrs.selected; break;
      case META: {
        // The few that change how the page looks. The others can hold tokens.
        const name = attrs && attrs.name?.toLowerCase();
        if (name !== 'viewport' && name !== 'color-scheme' && name !== 'theme-color') attrs = 0;
        break;
      }
      case DIALOG: if ((n as HTMLDialogElement).open) (attrs ||= {}).rr_open_mode = modal(n) ? 'modal' : 'non-modal'; break;
      case STYLE: {
        const css = cssOf((n as HTMLStyleElement).sheet);
        if (css) (attrs ||= {})._cssText = css;
        closed.add(n);
        return [tag, attrs];
      }
      case LINK: {
        const sheet = (n as HTMLLinkElement).sheet;
        // Not a stylesheet in use: nothing for the player to fetch.
        if (sheet ? sheet.disabled : !/(^|\s)stylesheet(\s|$)/i.test((attrs && attrs.rel) || '')) attrs = 0;
        else if (sheet) {
          // The file may be gone when this is played. Another site's cannot be read, so the player fetches that one.
          const css = cssOf(sheet);
          if (css) (attrs ||= {})._cssText = css;
        }
        return [tag, attrs];
      }
      case FRAME: {
        // Never loaded by the player. A frame of this site is read as a page of its own.
        if (attrs) { delete attrs.src; delete attrs.srcdoc; }
        closed.add(n);
        const doc = frameOf(n);
        return doc ? { el: [tag, attrs], frame: page(doc, masked) } : [tag, attrs];
      }
    }
    const el: Plain = [tag, attrs], root = n.shadowRoot;
    if (!root) { into(n, masked, el); return el; }
    const extra: Extra = { el, shadow: [] };
    enter(root, id);
    into(root, masked, extra.shadow!);
    into(n, masked, el);
    return extra;
  }

  function into(parent: Node, masked: boolean, list: { push(node: Sent): unknown }) {
    for (let c = parent.firstChild; c; c = c.nextSibling) {
      const type = c.nodeType;
      if (type === 1) list.push(element(c as Element, masked));
      else if (type === 3) { ids.set(c, next++); list.push(masked ? stars((c as Text).data) : (c as Text).data); }
    }
  }

  function read(n: Node, masked: boolean): Sent {
    if (n.nodeType !== 1) { ids.set(n, next++); return masked ? stars((n as Text).data) : (n as Text).data; }
    const sent = element(n as Element, masked);
    // The player cannot tell from its name that this is drawn as SVG, when what it is put into was sent before.
    return (n as Element).namespaceURI === SVG && (n as Element).localName !== 'svg' && Array.isArray(sent) ? { el: sent, svg: 1 } : sent;
  }

  function page(doc: Document, masked: boolean): Doc {
    const id = next++, type = doc.doctype, d: Doc = { doc: 0, kids: [] };
    ids.set(doc, id);
    if (type) { ids.set(type, next++); d.doc = [type.name, type.publicId, type.systemId]; }
    if (doc.compatMode !== 'CSS1Compat') d.quirks = 1;
    const from = doc === document ? base : plain(doc.baseURI);
    if (from !== base) d.base = from;
    if (doc !== document) far?.push(doc);
    enter(doc, id);
    into(doc, masked, d.kids);
    return d;
  }

  /** Begins to follow a document or the tree of a component. */
  function enter(root: Root, id: number) {
    if (root.nodeType === 11) ids.set(root, id);
    adopted(root);
    if (entered.has(root)) return;
    entered.add(root);
    watcher.observe(root, FOLLOW);
    const win = (root as Document).defaultView;
    // A stylesheet or a frame that has loaded is told to the document and never to the window.
    hear(root, 'load', arrived);
    if (root.nodeType === 9 && win) { docs.add(root as Document); listen(win); patch(win); }
    // These do not leave the tree they happen in.
    else if (root.nodeType === 11) { hear(root, 'scroll', scrolled); hear(root, 'change', filled); }
  }

  function adopted(root: Root) {
    const list = root.adoptedStyleSheets, where = refOf(root);
    if (!list || where === undefined || (!list.length && !adopters.has(root))) return;
    const now: number[] = [];
    for (const sheet of list) {
      let id = made.get(sheet);
      if (!id) {
        made.set(sheet, id = nextSheet++);
        (out.sheets ||= []).push([id, rulesOf(sheet) ?? []]);
      }
      now.push(id);
    }
    adopters.add(root);
    (out.adopt ||= []).push([where, now]);
  }

  function picture() {
    address = document.baseURI; base = plain(address);
    out = {}; far = seen ? [] : null;
    send(4, { href: location.pathname, base, width: innerWidth, height: innerHeight });
    const data: Picture = { page: page(document, false), x: Math.round(scrollX), y: Math.round(scrollY) };
    send(PICTURE, Object.assign(data, out));
    for (const n of far ?? []) scroll(n);
    far = null;
    const field = seen && document.activeElement, id = field && ids.get(field);
    if (id && KIND[field.localName] === FIELD) act({ source: 2, type: DID.focus, id });
    seen = true;
  }

  // Following

  function changed(records: MutationRecord[]) {
    try { follow(records); } catch { failed(); }
  }

  function follow(records: MutationRecord[]) {
    const start = next, d: Change = {}, removes = new Map<number, number[]>();
    const added = new Set<Node>(), again = new Set<Element>(), touched = new Map<Element, Set<string>>(), texts = new Set<Node>(), rewritten = new Set<Element>();
    const take = (from: Node, n: Node) => {
      const id = ids.get(n);
      if (id === undefined) return;
      ids.delete(n);
      const ref = refOf(from);
      if (ref === undefined) return;
      const list = removes.get(ref);
      if (list) list.push(id); else removes.set(ref, [ref, id]);
    };
    out = d;
    if (records.length) later();

    for (const r of records) {
      const t = r.target;
      if (r.type === 'childList') {
        if (closed.has(t)) { if ((t as Element).localName === 'style') rewritten.add(t as Element); continue; }
        for (const n of r.removedNodes) take(t, n);
        for (const n of r.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) added.add(n);
      } else if (r.type === 'attributes') {
        const name = r.attributeName!, el = t as Element;
        if (name === 'data-trail-mask' || name === 'data-trail-block' || name === 'contenteditable' || el.localName === 'link') again.add(el);
        else { const names = touched.get(el); if (names) names.add(name); else touched.set(el, new Set([name])); }
      } else {
        const p = t.parentNode as Element | null;
        if (p && p.localName === 'style' && closed.has(p)) rewritten.add(p); else texts.add(t);
      }
    }

    // A tree a component got after it was read.
    for (const host of attached) {
      const root = host.shadowRoot, id = ids.get(host);
      if (!root || id === undefined || closed.has(host) || entered.has(root)) continue;
      enter(root, id);
      for (let c = root.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 || c.nodeType === 3) added.add(c);
    }
    attached.clear();
    // A <style> with new text. Libraries write their rules into one a few at a time, so when rules were only put in
    // or only taken out, those are told. Otherwise it is read again as a whole.
    for (const el of rewritten) {
      const was = written.get(el), now = rulesOf((el as HTMLStyleElement).sheet);
      if (now) written.set(el, now);
      let same = 0, end = 0;
      if (was && now) {
        const least = Math.min(was.length, now.length);
        while (same < least && was[same] === now[same]) same++;
        while (end < least - same && was[was.length - 1 - end] === now[now.length - 1 - end]) end++;
      }
      if (!was || !now || (same + end < was.length && same + end < now.length)) { again.add(el); continue; }
      for (let i = was.length - end; i-- > same;) rules.push([el, i]);
      for (let i = same; i < now.length - end; i++) rules.push([el, i, now[i]!]);
    }
    // A stylesheet that has loaded and can be read.
    for (const el of loaded) if (el.localName === 'link' && cssOf((el as HTMLLinkElement).sheet)) again.add(el);
    // A mark that changes what may be read, a link that becomes a stylesheet, a stylesheet with new text: taken out and
    // read again. The player keeps what a stylesheet is given later, also when it goes back to before.
    for (const el of again) { const from = el.parentNode; if (from && ids.has(el)) { take(from, el); added.add(el); } }

    // The page as it is now decides what is new. A node the player has keeps its number only if neither it
    // nor anything around it was put in during this change.
    const lives = new Map<Node, boolean>(), masks = new Map<Node, boolean>();
    const live = (p: Node) => {
      let ok = lives.get(p);
      if (ok !== undefined) return ok;
      ok = !closed.has(p);
      for (let a: Node | null = p; ok && a; a = above(a)) {
        const id = ids.get(a);
        ok = id !== undefined && id < start && !added.has(a);
        if (a.nodeType === 9) break;
      }
      lives.set(p, ok);
      return ok;
    };
    const masked = (p: Node) => { let m = masks.get(p); if (m === undefined) masks.set(p, m = hidden(p)); return m; };

    for (const n of added) {
      if (ids.get(n)! >= start || !n.isConnected) continue;
      const p = n.parentNode!;
      if (!live(p)) continue;
      // What is new from here on, up to the next node the player has. Written last first, so each has the one after it.
      const run = [n];
      let before = 0;
      for (let s = n.nextSibling; s; s = s.nextSibling) {
        const id = ids.get(s);
        if (added.has(s) && !(id! >= start)) run.push(s);
        else if (id !== undefined) { before = id; break; }
      }
      const ref = refOf(p)!, mask = masked(p), doc = p.nodeType === 9 ? p as Document : p.ownerDocument!, frame = doc === document ? 0 : ids.get(doc);
      for (let i = run.length; i--;) {
        const at = next, node = read(run[i]!, mask);
        (d.adds ||= []).push(frame ? [ref, before, node, frame] : [ref, before, node]);
        before = at;
      }
    }
    // A frame that went to another page.
    for (const el of loaded) {
      const id = ids.get(el), doc = frameOf(el);
      if (el.localName === 'link' || id === undefined || id >= start || !doc || entered.has(doc) || blocked.has(el) || !el.isConnected) continue;
      (d.adds ||= []).push([id, 0, page(doc, masked(el))]);
    }
    loaded.clear();
    if (next > start) d.at = start;
    if (removes.size) d.removes = [...removes.values()];

    for (const [el, names] of touched) {
      const id = ids.get(el);
      if (id === undefined || id >= start || blocked.has(el) || !el.isConnected) continue;
      for (const name of names) attribute(el, id, name, d);
    }
    for (const t of texts) {
      const id = ids.get(t), p = t.parentNode;
      if (id !== undefined && id < start && p && t.isConnected) (d.texts ||= []).push([id, masked(p) ? stars((t as Text).data) : (t as Text).data]);
    }
    for (const root of adopting) if (root.isConnected) adopted(root);
    adopting.clear();
    // What was read again in this change has its rules already.
    for (const [of, at, text] of rules) {
      const id = typeof of === 'number' ? of : ids.get(of);
      if (id !== undefined && id < start) (d.rules ||= []).push(text === undefined ? [id, at] : [id, at, text]);
    }
    rules = [];

    if (!Object.keys(d).length) return;
    if (document.baseURI !== address) {
      address = document.baseURI;
      const from = plain(address);
      if (from !== base) d.base = base = from;
    }
    send(CHANGE, d);
  }

  function attribute(el: Element, id: number, name: string, d: Change) {
    const kind = KIND[el.localName];
    let value = el.getAttribute(name);
    if (handler(el, name) || kind === BARE || kind === META || (kind === FRAME && (name === 'src' || name === 'srcdoc')) || (kind === OPTION && name === 'selected')) return;
    if (kind === FIELD && name === 'value') {
      const type = (el as HTMLInputElement).type;
      if (type !== 'checkbox' && type !== 'radio' && !LABELS.has(type)) {
        // Frameworks write what is typed back into the page. The field tells it itself, when it may be told.
        if (inUse(el)) return;
        if (value) value = '*'.repeat(Math.min(value.length, MOST));
      }
    }
    if (value && worded(name, kind) && hidden(el)) value = stars(value);
    (d.attrs ||= []).push([id, name, value]);
    if (kind === DIALOG && name === 'open' && value !== null) d.attrs.push([id, 'rr_open_mode', modal(el) ? 'modal' : 'non-modal']);
  }

  // Fields

  const secret = (el: Element) => passwords.has(el) || el.matches('[type=password],[autocomplete*=password]') || hidden(el);

  /** Tells what a field holds, if that is news. `left` when the visitor is done with it. */
  function tell(el: Field, left = false) {
    const id = ids.get(el), type = el.type;
    if (id === undefined || LABELS.has(type)) return;
    const tick = type === 'checkbox' || type === 'radio', state = tick ? ((el as HTMLInputElement).checked ? -1 : -2) : el.value.length;
    if (type === 'password') passwords.add(el);
    if (known.get(el) === state) return;
    // How a password is typed, key by key, says something about it. Told once, when the field is left.
    if (!left && inUse(el) && secret(el)) { held.add(el); return; }
    known.set(el, state);
    act(tick ? { source: 5, id, text: hidden(el) ? stars(el.value) : el.value, isChecked: state === -1 } : state ? { source: 5, id, stars: state, isChecked: false } : { source: 5, id, text: '', isChecked: false });
  }
  function filled(e: Event) {
    const el = target(e) as Element | null;
    if (el?.nodeType === 1 && KIND[el.localName] === FIELD) { settled(); tell(el as Field); }
    later();
  }
  // Script can fill in and empty fields without a word to anyone, so they are looked at again after anything happens.
  let looking: ReturnType<typeof setTimeout> | undefined;
  function later() { looking ??= setTimeout(safe(look), 300); }
  function look() {
    looking = undefined;
    for (const doc of docs) {
      if (!doc.defaultView) { docs.delete(doc); continue; }
      for (const el of doc.querySelectorAll(FIELDS)) tell(el as Field);
    }
  }

  // The pointer

  /** The nearest node the player has. */
  function near(n: Node | null): Node | null {
    while (n && !ids.has(n)) n = above(n);
    return n;
  }
  /** What something happened on, or 0 if it is left out or not on the page. */
  function spot(e: Event): number {
    const n = target(e), at = n?.nodeType === 1 ? near(n) : null;
    return at && !blocked.has(at) ? ids.get(at)! : 0;
  }

  // Where it goes, every 50 ms, sent twice a second.
  let moves: { x: number; y: number; id: number; timeOffset: number }[] = [], source = 1, movedAt = 0, moving: ReturnType<typeof setTimeout> | undefined;
  function moved(e: Event) {
    const now = Date.now();
    if (now - movedAt < 50) return;
    const kind = e.type === 'touchmove' ? 6 : e.type === 'drag' ? 12 : 1, at = kind === 6 ? (e as TouchEvent).changedTouches[0] : e as MouseEvent;
    if (!at) return;
    if (kind !== source) gone();
    source = kind; movedAt = now;
    const on = near(target(e));
    moves.push({ x: Math.round(at.clientX), y: Math.round(at.clientY), id: on ? ids.get(on)! : 0, timeOffset: now });
    moving ??= setTimeout(safe(gone), 500);
  }
  function gone() {
    clearTimeout(moving); moving = undefined;
    if (!moves.length) return;
    const now = Date.now();
    for (const m of moves) m.timeOffset -= now;
    act({ source, positions: moves });
    moves = [];
  }

  /** What the last press was made with: rrweb's 0 for a mouse, 1 for a pen and 2 for a finger. */
  let last: number | null = null;
  function pressed(e: Event) {
    const id = spot(e), name = e.type;
    if (!id) return;
    settled();
    if (name === 'focus' || name === 'blur') {
      const el = target(e) as Field;
      if (name === 'blur' && held.delete(el)) tell(el, true);
      act({ source: 2, type: DID[name], id });
      return;
    }
    const p = e as PointerEvent, by = p.pointerType === 'mouse' ? 0 : p.pointerType === 'pen' ? 1 : p.pointerType === 'touch' ? 2 : null;
    let type = DID[name]!, said = by;
    if (by !== null) {
      if (by === 2 && type < 2) type = type ? 7 : 9;
      // Only a finger is taken over by the browser, to scroll.
      else if (type === 10) return;
      last = by;
      if (type > 6 || (type < 2 && by === 0)) said = null;
    } else if (type === 2) { said = last; last = null; }
    act({ source: 2, type, id, x: Math.round(p.clientX), y: Math.round(p.clientY), ...(said !== null && { pointerType: said }) });
    if (type === 2) later();
  }

  // At once when it begins, then every 150 ms while it goes on.
  const scrolledAt = new WeakMap<Node, number>(), scrolling = new Set<Node>();
  let settling: ReturnType<typeof setTimeout> | undefined;
  function scrolled(e: Event) {
    const t = target(e), now = Date.now();
    if (!t) return;
    if (now - (scrolledAt.get(t) ?? 0) < 150) { scrolling.add(t); settling ??= setTimeout(safe(settled), 150); return; }
    scrolledAt.set(t, now);
    scroll(t);
  }
  function scroll(t: Node) {
    const id = ids.get(t), win = (t as Document).defaultView;
    if (id === undefined || blocked.has(t)) return;
    if (t.nodeType === 9 && win) act({ source: 3, id, x: Math.round(win.scrollX), y: Math.round(win.scrollY) });
    else if (t.nodeType === 1) act({ source: 3, id, x: Math.round((t as Element).scrollLeft), y: Math.round((t as Element).scrollTop) });
  }
  /** Where things have scrolled to is told before what happens next, so the two stay in order. */
  function settled() {
    clearTimeout(settling); settling = undefined;
    if (!scrolling.size) return;
    const now = Date.now();
    for (const t of scrolling) { scrolledAt.set(t, now); scroll(t); }
    scrolling.clear();
  }

  let sizing: ReturnType<typeof setTimeout> | undefined;
  function sized() { sizing ??= setTimeout(safe(() => { sizing = undefined; act({ source: 4, width: innerWidth, height: innerHeight }); }), 200); }

  /** A stylesheet or a frame has loaded. */
  function arrived(e: Event) {
    const el = e.target as Element | null, kind = el?.nodeType === 1 && KIND[el.localName];
    if ((kind === LINK || kind === FRAME) && ids.has(el!)) { loaded.add(el!); soon(); }
  }

  function hear(to: EventTarget, names: string, fn: (e: Event) => void) {
    for (const name of names.split(' ')) to.addEventListener(name, safe(fn), { capture: true, passive: true, signal: off.signal });
  }
  function listen(win: Window) {
    hear(win, 'pointerdown pointermove keydown wheel', e => { if (e.isTrusted) touched(); });
    hear(win, 'mousemove touchmove drag', moved);
    hear(win, 'pointerdown pointerup pointercancel click dblclick contextmenu focus blur', pressed);
    hear(win, 'scroll', scrolled);
    hear(win, 'input change', filled);
    if (win === window) hear(win, 'resize', sized);
  }

  // What changes a page without changing its elements: rules put into stylesheets, and trees given to components.

  function ruled(sheet: CSSStyleSheet | null, place: number[] | null, at: number, text?: unknown) {
    if (!sheet) return;
    const owner = sheet.ownerNode, mine = made.get(sheet);
    if (owner ? !ids.has(owner) : !mine) return;
    if (owner) written.delete(owner as Element);
    const where = place ? place.length ? [...place, at] : at : null, of = owner ?? -mine!;
    rules.push(text === undefined ? [of, where] : [of, where, String(text)]);
    soon();
  }

  function patch(win: Window) {
    const { CSSStyleSheet: Sheets, CSSGroupingRule: Groups, Element: Elements, Document: Docs, ShadowRoot: Shadows } = win as unknown as Record<string, { prototype: Loose } | undefined>;
    /** Runs `after` when the page's own call has gone through. */
    const wrap = (proto: Loose | undefined, name: string, after: (self: never, args: never) => void) => {
      const was = proto?.[name] as ((...args: unknown[]) => unknown) | undefined;
      if (!proto || typeof was !== 'function') return;
      const ours = function (this: unknown, ...args: unknown[]) {
        const got = was.apply(this, args);
        if (on) try { after(this as never, args as never); } catch { /* the page's call is done */ }
        return got;
      };
      proto[name] = ours;
      // Someone may have wrapped it after us. Then ours stays, and does nothing.
      undo.push(() => { if (proto[name] === ours) proto[name] = was; });
    };
    const inside = (rule: CSSGroupingRule, at: number, text?: string) => { const place = placeOf(rule); if (place) ruled(rule.parentStyleSheet, place, at, text); };
    wrap(Sheets?.prototype, 'insertRule', (sheet: CSSStyleSheet, [text, at = 0]: [string, number?]) => ruled(sheet, [], at, text));
    wrap(Sheets?.prototype, 'deleteRule', (sheet: CSSStyleSheet, [at]: [number]) => ruled(sheet, [], at));
    for (const name of ['replace', 'replaceSync']) wrap(Sheets?.prototype, name, (sheet: CSSStyleSheet, [text]: [string]) => ruled(sheet, null, 0, text));
    wrap(Groups?.prototype, 'insertRule', (rule: CSSGroupingRule, [text, at = 0]: [string, number?]) => inside(rule, at, text));
    wrap(Groups?.prototype, 'deleteRule', (rule: CSSGroupingRule, [at]: [number]) => inside(rule, at));
    wrap(Elements?.prototype, 'attachShadow', (host: Element) => { attached.add(host); soon(); });
    for (const proto of [Docs?.prototype, Shadows?.prototype]) {
      const was = proto && Object.getOwnPropertyDescriptor(proto, 'adoptedStyleSheets');
      if (!proto || !was?.set || !was.configurable) continue;
      const set = function (this: Root, sheets: CSSStyleSheet[]) {
        was.set!.call(this, sheets);
        if (on && ids.has(this)) { adopting.add(this); soon(); }
      };
      Object.defineProperty(proto, 'adoptedStyleSheets', { ...was, set });
      undo.push(() => { if (Object.getOwnPropertyDescriptor(proto, 'adoptedStyleSheets')?.set === set) Object.defineProperty(proto, 'adoptedStyleSheets', was); });
    }
  }

  const watcher = new MutationObserver(records => { if (on) changed(records); });
  const stop = () => {
    if (!on) return;
    try { gone(); } catch { /* stopping anyway */ }
    on = false;
    watcher.disconnect();
    off.abort();
    for (const back of undo) back();
    for (const timer of [looking, moving, settling, sizing]) clearTimeout(timer);
  };
  try { picture(); } catch { stop(); }
  return {
    settle() {
      if (on) try {
        changed(watcher.takeRecords());
        gone(); settled();
        for (const el of held) tell(el, true);
        held.clear();
      } catch { /* the page is closing */ }
    },
    again() {
      if (!on) return;
      try {
        changed(watcher.takeRecords());
        // That can have begun again already.
        if (!on) return;
        gone(); settled();
        // The numbers begin again too. What is listened to stays, so this can be done all day.
        ids = new WeakMap(); closed = new WeakSet(); blocked = new WeakSet(); written = new WeakMap(); made = new WeakMap(); adopters = new WeakSet(); known = new WeakMap();
        held.clear();
        next = nextSheet = 1;
        picture();
      } catch { failed(); }
    },
    stop,
  };
}
