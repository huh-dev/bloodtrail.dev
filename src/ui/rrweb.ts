// Turns what the recorder sends into the events rrweb's player takes. No page needed here.
// Recordings from before the recorder had a form of its own are rrweb's events already, and go through as they are.
import type { ReplayEvent } from '../types.ts';
import { CHANGE, PICTURE, REST, type Add, type Adopt, type Attrs, type Change, type Doc, type Extra, type Picture, type Rule, type Sent, type Sheet } from '../wire.ts';

// rrweb's numbers, for kinds of events, nodes and changes.
const FULL = 2, STEP = 3, META = 4;
const DOCUMENT = 0, DOCTYPE = 1, ELEMENT = 2, TEXT = 3;
const MUTATION = 0, RULE = 8, ADOPTED = 15;

/** A node as rrweb's player builds it. */
interface Built {
  type: number; id: number; rootId?: number;
  childNodes?: Built[]; compatMode?: string;
  name?: string; publicId?: string; systemId?: string;
  tagName?: string; attributes?: Attrs; isSVG?: true; isCustom?: true; isShadowHost?: true; isShadow?: true;
  textContent?: string;
}
interface Added { parentId: number; nextId: number | null; node: Built }
/** What a node is read in: the document it belongs to, where its addresses start from, and whether it is drawn as SVG. */
interface Around { root: number; base: string; svg: boolean }

/** Names with a hyphen that are not components, and that the player's browser would refuse to make one of. */
const TAKEN = new Set(['annotation-xml', 'color-profile', 'font-face', 'font-face-src', 'font-face-uri', 'font-face-format', 'font-face-name', 'missing-glyph']);
/** Attributes that are an address. */
const LINKS = new Set(['src', 'href', 'poster', 'data', 'background', 'xlink:href']);

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const list = <T>(value: T[] | undefined): T[] => Array.isArray(value) ? value : [];

/** A page is played from another address than it was recorded at, so every address in it is made whole. One that only names a place in the page stays. */
function whole(url: string, base: string): string {
  if (!url || !base || url[0] === '#') return url;
  try { return new URL(url, base).href; } catch { return url; }
}
const INSIDE = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/g;
function wholeCss(css: string, base: string): string {
  if (!base || !css.includes('url(')) return css;
  return css.replace(INSIDE, (_, a?: string, b?: string, c?: string) => 'url("' + whole((a ?? b ?? c ?? '').trim(), base).replace(/"/g, '%22') + '")');
}
/** Pictures in several sizes: addresses, each with how wide or dense it is. An address can have commas in it. */
function wholeSet(set: string, base: string): string {
  const out: string[] = [];
  for (let i = 0; i < set.length;) {
    while (i < set.length && /[\s,]/.test(set[i]!)) i++;
    let end = i;
    while (end < set.length && !/\s/.test(set[end]!)) end++;
    let url = set.slice(i, end), more = '';
    if (url.endsWith(',')) url = url.replace(/,+$/, '');
    else { const stop = set.indexOf(',', end); more = set.slice(end, stop < 0 ? set.length : stop); end = stop < 0 ? set.length : stop; }
    if (url) out.push(whole(url, base) + more.trimEnd());
    i = end;
  }
  return out.join(', ');
}

function attributes(tag: string, from: Attrs | 0, at: Around): Attrs {
  const to: Attrs = {};
  if (!isObject(from)) return to;
  for (const [name, raw] of Object.entries(from)) {
    if (typeof raw !== 'string' || name === '__proto__') continue;
    let value = raw;
    if (name === '_cssText') continue;
    if (LINKS.has(name)) value = whole(value, at.base);
    else if (name === 'srcset' || name === 'imagesrcset') value = wholeSet(value, at.base);
    else if (name === 'style') value = wholeCss(value, at.base);
    // A frame is never loaded, and nothing begins to play by itself.
    else if (name === 'srcdoc' || name === 'autoplay') continue;
    if (name === 'src' && (tag === 'iframe' || tag === 'frame')) continue;
    to[name] = value;
  }
  // A stylesheet's own addresses start from where the stylesheet is.
  if (typeof from._cssText === 'string') {
    to._cssText = wholeCss(from._cssText, tag === 'link' && to.href ? to.href : at.base);
    if (tag === 'link') { delete to.rel; delete to.href; }
  }
  return to;
}

/** Reads what was sent, giving every node the number the recorder gave it. */
function reader(first: number, bases: Map<number, string>) {
  let next = first;
  /** Documents inside frames, which the player takes one by one after what they are in. */
  const frames: (Added | null)[] = [];

  function node(sent: Sent, at: Around, shadow?: true): Built {
    if (typeof sent === 'string') return { type: TEXT, id: next++, textContent: sent, ...(at.root && { rootId: at.root }), ...(shadow && { isShadow: shadow }) };
    const extra = isObject(sent) ? sent as unknown as Extra : null, el = extra ? extra.el : sent;
    if (!Array.isArray(el)) throw new Error('not a node');
    const id = next++, name = String(el[0]), tag = /^[a-zA-Z][\w:.-]*$/.test(name) ? name : 'div';
    const svg = at.svg || tag === 'svg' || !!extra?.svg, inside: Around = svg === at.svg && tag !== 'foreignObject' ? at : { ...at, svg: svg && tag !== 'foreignObject' };
    const built: Built = { type: ELEMENT, id, tagName: tag, attributes: attributes(tag, el[1], at), childNodes: [] };
    if (at.root) built.rootId = at.root;
    if (svg) built.isSVG = true;
    else if (tag.includes('-') && /^[a-z][a-z0-9._-]*$/.test(tag) && !TAKEN.has(tag)) built.isCustom = true;
    if (shadow) built.isShadow = true;
    if (extra && Array.isArray(extra.shadow)) {
      built.isShadowHost = true;
      for (const kid of extra.shadow) built.childNodes!.push(node(kid, inside, true));
    }
    for (let i = 2; i < el.length; i++) built.childNodes!.push(node(el[i] as Sent, inside));
    if (extra && isObject(extra.frame)) {
      const slot = frames.push(null) - 1;
      frames[slot] = { parentId: id, nextId: null, node: doc(extra.frame, at.base) };
    }
    return built;
  }

  function doc(sent: Doc, outer: string): Built {
    const id = next++, top = id === 1, kids: Built[] = [], base = typeof sent.base === 'string' ? sent.base : outer;
    const at: Around = { root: top ? 0 : id, base, svg: false };
    if (!top) bases.set(id, base);
    if (Array.isArray(sent.doc)) kids.push({ type: DOCTYPE, id: next++, name: String(sent.doc[0] ?? 'html'), publicId: String(sent.doc[1] ?? ''), systemId: String(sent.doc[2] ?? ''), ...(at.root && { rootId: at.root }) });
    for (const kid of list(sent.kids)) kids.push(node(kid, at));
    return { type: DOCUMENT, id, childNodes: kids, ...(sent.quirks && { compatMode: 'BackCompat' }) };
  }

  /** rrweb's player takes one node at a time: an element, then what is in it. */
  function flat(to: Added[], parentId: number, nextId: number | null, built: Built) {
    const kids = built.childNodes ?? [];
    to.push({ parentId, nextId, node: built.type === ELEMENT ? { ...built, childNodes: [] } : built });
    if (built.type === ELEMENT) for (const kid of kids) flat(to, built.id, null, kid);
  }

  function add(to: Added[], [parent, before, sent, frame]: Add, base: string) {
    const parentId = Math.abs(parent), at: Around = { root: frame || 0, base: (frame && bases.get(frame)) || base, svg: false };
    if (isObject(sent) && 'doc' in sent) { frames.push({ parentId, nextId: null, node: doc(sent as Doc, base) }); return; }
    flat(to, parentId, before || null, node(sent as Sent, at, parent < 0 ? true : undefined));
  }

  return { node, doc, add, frames };
}

const step = (timestamp: number, data: object): ReplayEvent => ({ type: STEP, timestamp, data });
const attach = (timestamp: number, frames: (Added | null)[]) => frames.filter((f): f is Added => f !== null).map(f => step(timestamp, { source: MUTATION, texts: [], attributes: [], removes: [], adds: [f], isAttachIframe: true }));

/** Stylesheets made in script, and where they are used. A sheet goes with the first that uses it. */
function adopted(timestamp: number, sheets: Sheet[] | undefined, adopt: Adopt[] | undefined, base: string): ReplayEvent[] {
  const fresh = new Map(list(sheets).filter(Array.isArray).map(([id, rules]) => [id, list(rules).map((rule, index) => ({ rule: wholeCss(String(rule), base), index }))]));
  return list(adopt).filter(Array.isArray).map(([where, ids]) => {
    const styleIds = list(ids).filter(id => typeof id === 'number'), styles = [];
    for (const styleId of styleIds) { const rules = fresh.get(styleId); if (rules && fresh.delete(styleId)) styles.push({ styleId, rules }); }
    return step(timestamp, { source: ADOPTED, id: Math.abs(where), styleIds, styles });
  });
}

function picture(timestamp: number, data: Picture, base: string, bases: Map<number, string>): ReplayEvent[] {
  const { doc, frames } = reader(1, bases);
  const node = doc(data.page, base);
  return [
    { type: FULL, timestamp, data: { node, initialOffset: { left: Number(data.x) || 0, top: Number(data.y) || 0 } } },
    ...attach(timestamp, frames), ...adopted(timestamp, data.sheets, data.adopt, base),
  ];
}

function change(timestamp: number, data: Change, base: string, bases: Map<number, string>): ReplayEvent[] {
  const { add, frames } = reader(Number(data.at) || 0, bases), out: ReplayEvent[] = [];
  const removes = [], adds: Added[] = [], texts = [], changed = new Map<number, Record<string, string | null>>();
  for (const group of list(data.removes)) {
    const [parent = 0, ...ids] = list(group);
    for (const id of ids) removes.push({ parentId: Math.abs(parent), id, ...(parent < 0 && { isShadow: true }) });
  }
  for (const one of list(data.adds)) if (Array.isArray(one)) add(adds, one, base);
  for (const [id, text] of list(data.texts).filter(Array.isArray)) texts.push({ id, value: String(text) });
  for (const [id, name, value] of list(data.attrs).filter(Array.isArray)) {
    // A stylesheet with new text is sent again as a whole, and never as a change.
    if (typeof name !== 'string' || name === '__proto__' || name === '_cssText') continue;
    let to = changed.get(id);
    if (!to) changed.set(id, to = {});
    to[name] = typeof value === 'string' ? value : null;
  }
  const attributes = [...changed].map(([id, to]) => {
    for (const [name, value] of Object.entries(to)) {
      if (value === null) continue;
      if (LINKS.has(name)) to[name] = whole(value, base);
      else if (name === 'srcset' || name === 'imagesrcset') to[name] = wholeSet(value, base);
      else if (name === 'style') to[name] = wholeCss(value, base);
    }
    return { id, attributes: to };
  });
  if (removes.length || adds.length || texts.length || attributes.length) out.push(step(timestamp, { source: MUTATION, texts, attributes, removes, adds }));
  out.push(...attach(timestamp, frames), ...adopted(timestamp, data.sheets, data.adopt, base));
  for (const [of, at, text] of list<Rule>(data.rules).filter(Array.isArray)) {
    const which = of < 0 ? { styleId: -of } : { id: of };
    // The addresses in a rule start from the page. That is not right for a rule put into a stylesheet from elsewhere.
    if (at === null) out.push(step(timestamp, { source: RULE, ...which, replaceSync: wholeCss(String(text ?? ''), base) }));
    else out.push(step(timestamp, { source: RULE, ...which, ...(typeof text === 'string' ? { adds: [{ rule: wholeCss(text, base), index: at }] } : { removes: [{ index: at }] }) }));
  }
  return out;
}

/** The events as rrweb's player takes them. An event that cannot be read is left out. */
export function forPlayer(events: ReplayEvent[]): ReplayEvent[] {
  if (!events.some(e => e.type === PICTURE || e.type === CHANGE)) return events;
  const out: ReplayEvent[] = [], bases = new Map<number, string>();
  let base = '';
  for (const e of events) {
    if (e.type === REST) continue;
    const data = e.data as { base?: unknown } | undefined;
    if (e.type !== PICTURE && e.type !== CHANGE) {
      if (e.type === META && typeof data?.base === 'string') base = data.base;
      out.push(e);
      continue;
    }
    try {
      if (!isObject(data)) continue;
      if (e.type === PICTURE) { bases.clear(); out.push(...picture(e.timestamp, data as unknown as Picture, base, bases)); continue; }
      if (typeof data.base === 'string') base = data.base;
      out.push(...change(e.timestamp, data as unknown as Change, base, bases));
    } catch { /* sent by a browser, so it can be anything */ }
  }
  return out;
}

/** The parts of a visit that were not recorded, out of `from` to `to`. Each ends where there is a picture again. */
export function restsOf(events: ReplayEvent[], from: number, to: number): { from: number; to: number }[] {
  const rests: { from: number; to: number }[] = [];
  let since: number | null = from;
  const end = (at: number) => { if (since !== null && at > since) rests.push({ from: since, to: at }); since = null; };
  for (const { type, timestamp } of events) {
    if (type === REST) since ??= timestamp;
    else if (type === META || type === PICTURE || type === FULL) end(timestamp);
  }
  end(to);
  return rests;
}
