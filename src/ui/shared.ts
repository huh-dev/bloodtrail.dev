import type { StepKind, Visit } from '../types.ts';
import { useFonts } from './fonts.ts';
import { INK } from './icons.ts';

/** `auto` follows the visitor's system. */
export type Theme = 'light' | 'dark' | 'auto';

const ICONS = `<svg hidden>
  <symbol id="i-play" viewBox="0 0 20 20"><path d="M6 3.500v13l10.500-6.500z" fill="currentColor"/></symbol>
  <symbol id="i-pause" viewBox="0 0 20 20"><path d="M5 3.500h3.500v13H5zM11.500 3.500H15v13h-3.500z" fill="currentColor"/></symbol>
  <symbol id="i-left" viewBox="0 0 20 20"><path d="M12.600 4 14 5.400 9.400 10l4.600 4.600-1.400 1.400-6-6z" fill="currentColor"/></symbol>
  <symbol id="i-right" viewBox="0 0 20 20"><path d="M7.400 4 6 5.400 10.600 10 6 14.600 7.400 16l6-6z" fill="currentColor"/></symbol>
  <symbol id="i-down" viewBox="0 0 20 20"><path d="M4 7.400 5.400 6l4.600 4.600L14.600 6 16 7.400l-6 6z" fill="currentColor"/></symbol>
</svg>`;

/** Fills a host element with a sealed-off page of its own. `off` ends every listener when it is taken down. */
export function open(host: HTMLElement, styles: string[], html: string, theme: Theme) {
  // Closed off and marked before it is on the page, so a recorder on this same page never records a recording.
  const box = document.createElement('div'), root = box.attachShadow({ mode: 'open' });
  box.setAttribute('data-trail-block', '');
  root.adoptedStyleSheets = styles.map(css => { const sheet = new CSSStyleSheet(); sheet.replaceSync(css); return sheet; });
  root.innerHTML = `${INK}${ICONS}<div class="app" data-trail-block>${html}</div>`;
  const over = new AbortController(), { signal } = over, light = matchMedia('(prefers-color-scheme: light)');
  const paint = () => { box.dataset.theme = theme === 'auto' ? (light.matches ? 'light' : 'dark') : theme; };
  light.addEventListener('change', paint, { signal });
  paint();
  host.replaceChildren(box);
  useFonts(box);
  return {
    root, signal, box,
    $: <T extends Element = HTMLElement>(id: string) => root.getElementById(id) as unknown as T,
    setTheme(next: Theme) { theme = next; paint(); },
    close() { over.abort(); box.remove(); },
  };
}

export function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text?: string): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

export const baseOf = (endpoint = '/api/bloodtrail') => endpoint.replace(/\/+$/, '');

export async function get(path: string, signal: AbortSignal): Promise<unknown> {
  const r = await fetch(path, { signal });
  if (!r.ok) throw Object.assign(new Error(path), { status: r.status });
  return r.json();
}
export const statusOf = (error: unknown) => (error as { status?: number }).status;

export const many = (n: number, one: string) => n + ' ' + one + (n === 1 ? '' : 's');
export const quote = (text: string) => '\u201c' + text + '\u201d';
export const share = (t: number, of: number) => (of > 0 ? Math.min(100, Math.max(0, t / of * 100)) : 0) + '%';
export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60);
  return (h ? h + ':' + String(m % 60).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0');
}
export function ago(ms: number) {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : many(Math.floor(s / 86400), 'day') + ' ago';
}

export const TONES: Partial<Record<StepKind, string>> = { error: 'bad', rage: 'warn' };

/** A problem in plain words. The browser's own message is among the steps. */
export function problem(v: Visit): [tone: string, text: string] | null {
  if (v.errors) return ['bad', 'something broke' + (v.after ? ' after clicking ' + quote(v.after) : '') + (v.errors > 1 ? ', ' + v.errors + ' times' : '')];
  if (v.rages) return ['warn', 'kept clicking ' + quote(v.rage) + ', and nothing seemed to happen'];
  return null;
}
