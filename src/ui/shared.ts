import { quiet } from './keys.ts';
import type { Visit } from '../types.ts';
import { useFonts } from './fonts.ts';
import { INK } from './icons.ts';

/** `auto` follows the visitor's system. */
export type Theme = 'light' | 'dark' | 'auto';

/** Fills a host element with a sealed-off page of its own. `off` ends every listener when it is taken down. */
export function open(host: HTMLElement, styles: string[], html: string, theme: Theme) {
  // Closed off and marked before it is on the page, so a recorder on this same page never records a recording.
  const box = document.createElement('div'), root = box.attachShadow({ mode: 'open' });
  box.setAttribute('data-trail-block', '');
  root.adoptedStyleSheets = styles.map(css => { const sheet = new CSSStyleSheet(); sheet.replaceSync(css); return sheet; });
  root.innerHTML = `${INK}<div class="app" data-trail-block>${html}</div>`;
  const over = new AbortController(), { signal } = over, light = matchMedia('(prefers-color-scheme: light)');
  const paint = () => { box.dataset.theme = theme === 'auto' ? (light.matches ? 'light' : 'dark') : theme; };
  light.addEventListener('change', paint, { signal });
  paint();
  quiet(root, signal);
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

/** A problem in a few words. */
export function problem(v: Visit): [tone: string, text: string] | null {
  if (v.errors) return ['bad', 'broke' + (v.after ? ' after ' + quote(v.after) : v.error ? ': ' + v.error : '')];
  if (v.rages) return ['warn', 'kept clicking ' + quote(v.rage)];
  return null;
}
