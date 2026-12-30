// What is drawn over a replayed page: the pointer, its clicks, and the field in use. rrweb's own pointer moves
// in jumps, and it shows nothing for fields. Everything follows from the time, so it is right after any jump.
import type { Replayer } from '@rrweb/replay';
import { between, clickAt, entriesAt, fingerDown, turnAt, type Point, type Track } from './track.ts';

export const OVERLAY = `<div class="over" aria-hidden="true">
  <div class="field" id="field" hidden><i id="caret"></i><span id="typing">typing, hidden</span></div>
  <i class="ripple" id="ripple" hidden></i>
  <i class="finger" id="finger" hidden></i>
  <svg class="pointer" id="pointer" viewBox="0 0 22 22" hidden><path d="M2 1.500 18 11l-7.200 1.400L7.300 19z"/></svg>
</div>`;

const FIELD = 'textarea,select,input:not([type=button],[type=submit],[type=reset],[type=image],[type=hidden],[type=file],[type=checkbox],[type=radio]),[contenteditable]:not([contenteditable="false"])';
// Browsers refuse a masked value in these, so they would look empty, or show a choice nobody made.
const SHY = ['number', 'date', 'datetime-local', 'month', 'week', 'time', 'range', 'color'].map(type => `input[type=${type}]`).join() + ',select';
const MARK = 'data-trail-hidden', WORD = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="44" height="18"><text y="13" font-family="system-ui,sans-serif" font-size="13" fill="#767676">hidden</text></svg>')}")`;
const parts = (...names: string[]) => names.map(name => `[${MARK}]::${name}{visibility:hidden!important}`);

/** Added to the replayed page, for the fields that cannot show a masked value. */
export const HIDDEN = () => [
  `[${MARK}]{color:transparent!important;background-image:${WORD}!important;background-repeat:no-repeat!important;background-position:left center!important;background-origin:content-box!important;background-size:auto!important}`,
  `input[type=range][${MARK}],input[type=color][${MARK}]{appearance:none!important}`,
  ...parts('placeholder', '-webkit-datetime-edit', '-webkit-slider-thumb', '-webkit-color-swatch-wrapper', '-moz-range-thumb', '-moz-range-track', '-moz-color-swatch'),
  // A rule with a part this browser does not know would stop the replay.
].filter(rule => !rule.includes('::') || CSS.supports(`selector(${rule.slice(rule.indexOf('::'), rule.indexOf('{'))})`));

const RIPPLE = 450;
const px = (value: string) => parseFloat(value) || 0;

export function overlay($: <T extends Element = HTMLElement>(id: string) => T) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let track: Track | null = null, replayer: Replayer | null = null, stale = true, pen: CanvasRenderingContext2D | null = null;

  /** From inside a frame of the page to the page itself. */
  function out(node: Node | null | undefined, x: number, y: number): [x: number, y: number, scale: number] {
    let scale = 1;
    for (let frame = node?.ownerDocument?.defaultView?.frameElement as HTMLElement | null | undefined; frame && frame !== replayer!.iframe; frame = frame.ownerDocument.defaultView?.frameElement as HTMLElement | null | undefined) {
      const box = frame.getBoundingClientRect(), k = box.width / frame.offsetWidth || 1;
      x = box.x + (frame.clientLeft + x) * k; y = box.y + (frame.clientTop + y) * k; scale *= k;
    }
    return [x, y, scale];
  }
  const place = (p: Point) => out(replayer!.getMirror().getNode(p.id), p.x, p.y);
  const put = (el: Element, x: number, y: number, more = '') => { (el as HTMLElement).style.transform = `translate(${x}px,${y}px)${more}`; };

  function drawPointer(t: number, k: number, speed: number) {
    const spot = between(track!, t), touch = !!spot?.from.touch;
    $('pointer').toggleAttribute('hidden', !spot || touch);
    $('finger').hidden = !touch || !fingerDown(track!, t);
    if (spot) {
      const [ax, ay] = place(spot.from), [bx, by] = spot.part ? place(spot.to) : [ax, ay];
      put($(touch ? 'finger' : 'pointer'), (ax + (bx - ax) * spot.part) * k, (ay + (by - ay) * spot.part) * k);
    }
    const click = clickAt(track!, t), gone = click ? (t - click.at) / speed / RIPPLE : 1;
    $('ripple').hidden = gone >= 1;
    if (!click || gone >= 1) return;
    const [x, y] = place(click);
    put($('ripple'), x * k, y * k, still.matches ? '' : ` scale(${.5 + gone * .7})`);
    $('ripple').style.opacity = String(1 - gone);
  }

  // Every character of a masked value is the same, so where the text ends can be worked out.
  function caretIn(el: HTMLInputElement | HTMLTextAreaElement): [x: number, y: number, height: number] {
    const css = getComputedStyle(el), many = el.value.length, size = px(css.fontSize), long = el.localName === 'textarea';
    // One from the page itself, which has its fonts.
    if (pen?.canvas.ownerDocument !== el.ownerDocument) pen = el.ownerDocument.createElement('canvas').getContext('2d')!;
    pen.font = `${css.fontStyle} ${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    const one = pen.measureText((el.type === 'password' ? '•' : '*').repeat(20)).width / 20 + px(css.letterSpacing);
    // Not clientLeft and clientWidth for one line: browsers differ on whether those leave out the padding.
    const edge = px(css.borderLeftWidth), left = edge + px(css.paddingLeft), room = (long ? el.clientWidth : el.offsetWidth - edge - px(css.borderRightWidth)) - px(css.paddingLeft) - px(css.paddingRight), tall = size * 1.2;
    if (long) {
      const row = Math.max(1, Math.floor(room / one)), line = px(css.lineHeight) || tall, down = many ? Math.floor((many - 1) / row) : 0;
      return [left + (many - down * row) * one, el.clientTop + px(css.paddingTop) + down * line + (line - tall) / 2 - el.scrollTop, tall];
    }
    const wide = Math.min(many * one, room), end = css.textAlign === 'right' || css.textAlign === 'end' || css.direction === 'rtl';
    return [left + (css.textAlign === 'center' ? (room + wide) / 2 : end && css.direction !== 'rtl' ? room : end ? room - wide : wide), (el.offsetHeight - tall) / 2, tall];
  }

  function drawField(t: number, k: number, playing: boolean) {
    const box = $('field'), turn = turnAt(track!, t), node = turn && replayer!.getMirror().getNode(turn.id);
    const el = node?.nodeType === 1 && (node as Element).matches(FIELD) ? node as HTMLElement : null, r = el?.getBoundingClientRect();
    box.hidden = !r || !r.width || !r.height;
    if (!turn || !el || !r || box.hidden) return;
    const [x, y, scale] = out(el, r.x, r.y), size = k * scale, wide = r.width * size, high = r.height * size;
    const over = box.parentElement!, seen = y * k + high > 0 && y * k < over.clientHeight && x * k + wide > 0 && x * k < over.clientWidth;
    put(box, x * k, y * k);
    box.style.width = wide + 'px'; box.style.height = high + 'px';
    box.style.borderRadius = px(getComputedStyle(el).borderRadius) * size + 'px';
    const tag = $('typing'), typing = seen && t <= turn.filled;
    tag.hidden = !typing;
    if (typing) {
      tag.textContent = el.matches(SHY) && !el.matches('[type=number]') ? 'choosing, hidden' : 'typing, hidden';
      // At the end of the field, above it if there is room, and never outside the page.
      const left = Math.min(Math.max(x * k + wide - tag.offsetWidth, 4), over.clientWidth - tag.offsetWidth - 4);
      put(tag, left - x * k, y * k > tag.offsetHeight + 8 ? -tag.offsetHeight - 6 : high + 6);
    }
    const caret = $('caret'), text = el.matches('input,textarea') && !el.matches(SHY);
    caret.hidden = !text;
    caret.classList.toggle('blink', playing);
    if (!text) return;
    const [left, top, tall] = caretIn(el as HTMLInputElement);
    put(caret, left * size, top * size);
    caret.style.height = tall * size + 'px';
    caret.hidden = top < 0 || top + tall > el.offsetHeight;
  }

  /** Says "hidden" in the fields that hold something they cannot show. */
  function mark(t: number) {
    const held = entriesAt(track!, t), mirror = replayer!.getMirror();
    const look = (page: Document | null) => {
      for (const el of page?.querySelectorAll(SHY) ?? []) {
        const on = held.get(mirror.getId(el)) ?? /^\*+$/.test(el.getAttribute('value') ?? '');
        if (on !== el.hasAttribute(MARK)) el.toggleAttribute(MARK, on);
      }
      for (const frame of page?.querySelectorAll('iframe') ?? []) look(frame.contentDocument);
    };
    look(replayer!.iframe.contentDocument);
  }

  return {
    show(next: Track, on: Replayer) {
      track = next; replayer = on; stale = true;
      on.on('event-cast', e => {
        const { type, data } = e as { type: number; data?: { source?: number; adds?: unknown[]; attributes?: { attributes: object }[] } };
        // A new page, a value, or a change that brings a field or its value.
        if (type === 2 || (type === 3 && (data?.source === 5 || (data?.source === 0 && (data.adds?.length || data.attributes?.some(a => 'value' in a.attributes)))))) stale = true;
      });
    },
    /** After a jump, which can take the marks off. */
    jumped() { stale = true; },
    draw(t: number, k: number, playing: boolean, speed: number) {
      if (!track || !replayer?.iframe.contentDocument) return;
      if (stale) { stale = false; mark(t); }
      drawPointer(t, k, speed); drawField(t, k, playing);
    },
    clear() { track = replayer = null; for (const id of ['field', 'ripple', 'finger', 'pointer']) $(id).toggleAttribute('hidden', true); },
  };
}
