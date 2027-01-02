/** What the dashboard says about its shortcuts, in the order they are listed. */
export const SHORTCUTS: [about: string, keys: [keys: string[], what: string][]][] = [
  ['replay', [
    [['space'], 'play or pause'],
    [['←', '→'], '5 seconds back or ahead'],
    [['shift', '←', '→'], 'previous or next step'],
    [[',', '.'], 'a tenth of a second back or ahead'],
    [['home', 'end'], 'the start or the end'],
    [['m'], 'show the moment it went wrong'],
    [['s'], 'change the speed'],
  ]],
  ['dashboard', [
    [['↑', '↓'], 'previous or next visit, or scroll the page'],
    [['1', '–', '3'], 'go to a page'],
    [['/'], 'search visits'],
    [['f'], 'filter visits'],
    [['p'], 'hide or show the visits'],
    [['delete'], 'move the visit to the trash'],
    [['z'], 'undo that'],
    [['esc'], 'close the card or the filters, leave the search, or go back'],
    [['?'], 'show these shortcuts'],
  ]],
];

/** Every way to type, where a key is a letter and not a shortcut. A slider is not one. */
const TYPING = 'input:not([type=range]), textarea, select';

/**
 * What was clicked keeps the focus, and at the next key the browser would draw a ring around it, as if someone had
 * tabbed there. So it is marked, and has none (`BASE` in `styles.ts`) until Tab is pressed or the focus moves on.
 */
export function quiet(root: ShadowRoot, signal: AbortSignal) {
  let pointer = false, marked: Element | null = null;
  const mark = (el: Element | null) => { marked?.removeAttribute('data-clicked'); el?.setAttribute('data-clicked', ''); marked = el; };
  document.addEventListener('pointerdown', () => { pointer = true; }, { signal, capture: true });
  document.addEventListener('keydown', e => {
    // Escape only gives the focus back to what was clicked before.
    if (e.key === 'Escape' || e.ctrlKey || e.metaKey || e.altKey) return;
    pointer = false;
    if (e.key === 'Tab') mark(null);
  }, { signal, capture: true });
  // Each shadow root has its own, since a move of the focus within one is never heard of outside it.
  root.addEventListener('focusin', e => {
    const el = e.target as Element;
    // The browser gives it back by itself when someone returns to the window.
    if (el !== marked) mark(pointer && !el.matches(TYPING) ? el : null);
  }, { signal });
}

/**
 * Listens for shortcuts. The page around `box` has keys of its own, so they count only while the focus is in `box`,
 * or while nothing has the focus and `box` was the last thing pressed. `eager` counts it as pressed from the start.
 * `act` says whether it used the key; the browser and the page then leave it alone.
 */
export function shortcuts(box: HTMLElement, signal: AbortSignal, eager: boolean, act: (key: string, e: KeyboardEvent) => boolean) {
  let pressed = eager, tabbed = false, space = false;
  document.addEventListener('pointerdown', e => { pressed = e.composedPath().includes(box); tabbed = false; }, { signal, capture: true });
  document.addEventListener('keydown', e => { if (e.key === 'Tab') tabbed = true; }, { signal, capture: true });
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    const path = e.composedPath(), at = path[0] as HTMLElement, free = at === document.body || at === document.documentElement;
    if (!(path.includes(box) || (free && pressed)) || !box.checkVisibility()) return;
    if (at.matches(TYPING) || at.isContentEditable) return;
    // Someone who tabbed to a button presses it with space. After a click the button only happens to have the focus,
    // and one that is already chosen has nothing left to do.
    if (e.key === ' ' && tabbed && at.matches('button:not([aria-current], [aria-pressed=true]), a')) return;
    if (!act(e.key.length === 1 ? e.key.toLowerCase() : e.key, e)) return;
    e.preventDefault();
    space = e.key === ' ';
  }, { signal });
  // Firefox presses the button when space is let go, whatever became of the key going down.
  document.addEventListener('keyup', e => { if (e.key === ' ' && space) { e.preventDefault(); space = false; } }, { signal, capture: true });
}
