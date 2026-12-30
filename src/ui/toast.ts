// What just happened, on a plate that hangs from the top of the page, or lies at the bottom of a phone. While something
// can be undone blood runs from under it, and is gone when the time is up.
import { icon } from './icons.ts';

/** How long a message stays. What failed stays until it is closed, or something else happens. */
const LASTS = 7000, EASE = 'cubic-bezier(.16, 1, .3, 1)';

/** One run of blood: wide where it leaves the plate, and round at the end. It starts far up, so its top never shows. */
function run(x: number, wide: number, long: number) {
  const r = wide / 2, f = 4, end = x + wide;
  return `<path d="M${x - f} -40H${end + f}V0Q${end} 0 ${end} ${f}V${long - r}A${r} ${r} 0 0 1 ${x} ${long - r}V${f}Q${x} 0 ${x - f} 0Z"/>`;
}

export const TOAST = `<div class="toast" id="toast"><div class="slab" id="slab"><span class="told" id="told" role="status"></span><button class="btn" id="undo" hidden>undo</button><button class="btn quiet icon" id="hush" aria-label="Close the message">${icon('close')}</button><span class="runs" aria-hidden="true"><svg id="runs" viewBox="0 0 84 25">${run(8, 6, 16)}${run(25, 8, 25)}${run(46, 5, 11)}</svg></span></div></div>`;

/** What can be undone. A run of the same `kind` is one message, `all` says how many, and its undo takes all of them back. */
export interface Undo { kind: string; all: (n: number) => string; does?: () => void }

/** `leave` gives the keyboard a place when what it was on is gone. */
export function toasts($: (id: string) => HTMLElement, still: MediaQueryList, leave: () => void) {
  const slab = $('slab'), told = $('told'), undo = $('undo'), runs = $('runs');
  let clock: Animation | undefined, kind = '', acts: (() => void)[] = [], n = 0, over = false;
  const inside = () => slab.matches(':focus-within');
  // Not from under someone's hand.
  const hold = () => { if (over || inside()) clock?.pause(); else if (clock?.playState === 'paused') clock.play(); };

  function hush() {
    const had = inside();
    clock?.cancel(); clock = undefined; kind = ''; acts = []; n = 0;
    slab.classList.remove('on');
    if (had) leave();
  }
  function show(text: string, failed: boolean) {
    const had = inside();
    clock?.cancel();
    told.setAttribute('role', failed ? 'alert' : 'status');
    told.textContent = text;
    undo.hidden = !acts.length;
    slab.classList.toggle('failed', failed); slab.classList.toggle('runny', failed || !!acts.length); slab.classList.add('on');
    if (had && !inside()) leave();
    // The blood is the clock, so what it shows is always right. Without movement it only hangs there.
    const up = { transform: still.matches ? 'none' : 'translateY(-100%)' }, down = { transform: 'none' };
    if (failed) { clock = undefined; runs.animate([up, down], { duration: 700, easing: EASE }); return; }
    clock = runs.animate([{ ...up, easing: EASE }, { ...down, offset: .1 }, up], LASTS);
    clock.onfinish = hush;
    hold();
  }
  slab.addEventListener('pointerenter', e => { over = e.pointerType === 'mouse'; hold(); });
  slab.addEventListener('pointerleave', () => { over = false; hold(); });
  slab.addEventListener('focusin', hold);
  // By then the focus is where it went.
  slab.addEventListener('focusout', () => queueMicrotask(hold));
  $('hush').addEventListener('click', hush);
  undo.addEventListener('click', () => {
    // The first one last, so that is the one that is open again.
    const all = acts.reverse();
    kind = ''; acts = [];
    for (const does of all) does();
  });

  return {
    say(text: string, more?: Undo) {
      n = more && more.kind === kind ? n + 1 : 1;
      if (n === 1) acts = [];
      kind = more?.kind ?? '';
      if (more?.does) acts.push(more.does);
      show(more && n > 1 ? more.all(n) : text, false);
    },
    fail(text: string) { kind = ''; acts = []; show(text, true); },
    close() { clock?.cancel(); },
  };
}
