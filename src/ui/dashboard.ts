import type { Mark, Visit } from '../types.ts';
import { mountPlayer } from './player.ts';
import { ago, baseOf, get, make, many, open, problem, quote, share, statusOf, type Theme } from './shared.ts';
import { BASE, DASHBOARD } from './styles.ts';

export interface DashboardOptions {
  /** Where the server handler is mounted. Default `/api/bloodtrail`. */
  endpoint?: string;
  /** The visit to open first. Default the latest one. */
  visit?: string | null;
  /** Called when another visit opens, for example to keep it in the address. */
  onVisitChange?: (id: string | null) => void;
  theme?: Theme;
}

export interface Dashboard {
  /** Opens a visit. Null opens the latest one. */
  open(id: string | null): void;
  setTheme(theme: Theme): void;
  destroy(): void;
}

const HTML = `<div class="top" id="top" hidden>
  <nav class="pick" id="pick" aria-label="Visits">
    <button class="btn quiet icon" id="newer" aria-label="Newer visit"><svg aria-hidden="true"><use href="#i-left"/></svg></button>
    <button class="btn chosen" id="menu-open" aria-expanded="false" aria-controls="menu"><span id="picked">choose a visit</span><svg aria-hidden="true"><use href="#i-down"/></svg></button>
    <button class="btn quiet icon" id="older" aria-label="Older visit"><svg aria-hidden="true"><use href="#i-right"/></svg></button>
    <div class="menu" id="menu" hidden>
      <label class="check"><input type="checkbox" id="only"> problems only</label>
      <p class="hint" id="visits-note" role="status" hidden>No visits with problems.</p>
      <ul id="visits"></ul>
    </div>
  </nav>
  <button class="btn quiet" id="remove">delete</button>
</div>
<p class="down" id="down" role="status" hidden></p>
<section class="empty" id="empty" hidden>
  <h2>No visits yet</h2>
  <p>A visit shows up here a few seconds after someone opens your app. If nothing comes in, check that the app calls <code>start()</code> from <code>bloodtrail</code>, or renders <code>&lt;BloodtrailRecorder /&gt;</code>.</p>
</section>
<div class="view" id="view"></div>`;

const EVERY = 5000;

/** Fills an element with every visit and a player. Give the element a height; it is at least 480px. */
export function mountDashboard(host: HTMLElement, options: DashboardOptions = {}): Dashboard {
  const base = baseOf(options.endpoint);
  const page = open(host, [BASE, DASHBOARD], HTML, options.theme ?? 'auto'), { $, root, signal } = page;
  const player = mountPlayer($('view'), options.endpoint === undefined ? { theme: options.theme } : { endpoint: options.endpoint, theme: options.theme });
  const only = $<HTMLInputElement>('only');
  let visits: Visit[] | null = null, current: string | null = null, drawn = '';

  const shown = () => (visits ?? []).filter(v => !only.checked || v.errors > 0 || v.rages > 0 || v.reports > 0);
  function strip(v: Visit) {
    const box = make('span', 'strip'), long = v.to - v.from, marks = [...v.marks].sort((a, b) => a.at - b.at), pages = marks.filter(m => m.kind === 'page');
    const put = (m: Mark, width?: string) => { const i = make('i', m.kind); i.style.left = share(m.at - v.from, long); if (width) i.style.width = width; box.append(i); };
    pages.forEach((m, i) => put(m, share((pages[i + 1]?.at ?? v.to) - m.at, long)));
    marks.filter(m => m.kind !== 'page').forEach(m => put(m));
    return box;
  }
  const who = (v: Visit) => v.user || v.browser;

  function draw() {
    if (!visits) return;
    const list = shown(), v = visits.find(v => v.id === current), at = list.findIndex(v => v.id === current);
    $('top').hidden = !visits.length;
    $('empty').hidden = visits.length > 0 || !!current;
    $('view').hidden = !$('empty').hidden;
    $('remove').hidden = !v;
    $<HTMLButtonElement>('newer').disabled = at < 0 ? !list.length : at === 0;
    $<HTMLButtonElement>('older').disabled = at < 0 || at === list.length - 1;
    $('visits-note').hidden = list.length > 0;
    const key = JSON.stringify([list, current, visits.length, Math.floor(Date.now() / 60000)]);
    if (key === drawn) return;
    drawn = key;
    const trouble = v && problem(v);
    $('picked').replaceChildren(...v ? [make('span', '', ago(v.last)), make('span', 'who', who(v) + ', ' + many(v.pages, 'page')), ...trouble ? [make('span', trouble[0], v.errors ? many(v.errors, 'error') : 'kept clicking')] : []] : [make('span', '', 'choose a visit')]);
    const focused = (root.activeElement?.closest('.item') as HTMLElement | null)?.dataset.id;
    $('visits').replaceChildren(...list.map(v => {
      const item = make('button', 'item'), top = make('span', '', ago(v.last) + ' '), what = problem(v);
      item.dataset.id = v.id;
      if (v.id === current) item.setAttribute('aria-current', 'true');
      top.append(make('span', 'who', [v.user, v.entry || 'unknown page', v.browser].filter(Boolean).join(', ')));
      item.append(top, strip(v));
      if (v.reports) item.append(make('span', 'why', quote(v.report)));
      if (what) item.append(make('span', 'why ' + what[0], what[1]));
      const li = make('li'); li.append(item); return li;
    }));
    if (focused) $('visits').querySelector<HTMLElement>(`[data-id="${focused}"]`)?.focus();
  }

  function go(id: string | null, tell = true) {
    if (id === current) return;
    current = id;
    unsure();
    player.show(id);
    draw();
    if (tell) options.onVisitChange?.(id);
  }

  async function refresh() {
    try { ({ visits } = await get(base + '/visits', signal) as { visits: Visit[] }); } catch (e) {
      if (signal.aborted) return;
      const status = statusOf(e);
      $('down').hidden = false;
      $('down').textContent = status === 401 || status === 403 ? 'You do not have permission to watch recordings.' : 'Cannot reach the server. ' + (visits ? 'These visits may be out of date. ' : '') + 'Trying again.';
      return;
    }
    if (signal.aborted) return;
    $('down').hidden = true;
    // Straight to the latest visit, and to the first one that comes in.
    if (!current && visits[0]) go(visits[0].id);
    draw();
  }

  function menu(on: boolean, back = false) {
    if ($('menu').hidden === !on) return;
    $('menu').hidden = !on;
    $('menu-open').setAttribute('aria-expanded', String(on));
    if (on) ($('visits').querySelector<HTMLElement>('[aria-current]') ?? only).focus();
    else if (back) $('menu-open').focus();
  }
  $('menu-open').addEventListener('click', () => menu(!!$('menu').hidden));
  $('visits').addEventListener('click', e => {
    const item = (e.target as Element).closest<HTMLElement>('.item');
    if (item) { go(item.dataset.id!); menu(false, true); }
  });
  $('pick').addEventListener('keydown', e => {
    if (e.key === 'Escape') menu(false, true);
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || $('menu').hidden) return;
    e.preventDefault();
    const stops = [only, ...$('visits').querySelectorAll<HTMLElement>('.item')], at = stops.indexOf(root.activeElement as HTMLElement);
    stops[Math.min(stops.length - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1)))]!.focus();
  });
  document.addEventListener('pointerdown', e => { if (!e.composedPath().includes($('pick'))) menu(false); }, { signal });
  $('pick').addEventListener('focusout', e => { if (e.relatedTarget && !$('pick').contains(e.relatedTarget as Node)) menu(false); });
  const beside = (by: number) => { const list = shown(), at = list.findIndex(v => v.id === current), v = list[at < 0 ? 0 : at + by]; if (v) go(v.id); };
  $('newer').addEventListener('click', () => beside(-1));
  $('older').addEventListener('click', () => beside(1));
  only.addEventListener('change', draw);

  // Deleting asks once, in place.
  let sure: ReturnType<typeof setTimeout> | undefined;
  function unsure() { clearTimeout(sure); sure = undefined; $('remove').textContent = 'delete'; $('remove').classList.remove('sure'); }
  $('remove').addEventListener('click', async () => {
    if (!sure) { $('remove').textContent = 'delete for good?'; $('remove').classList.add('sure'); sure = setTimeout(unsure, 4000); return; }
    const id = current;
    unsure();
    try {
      const r = await fetch(base + '/visits/' + id, { method: 'DELETE', signal });
      if (!r.ok && r.status !== 404) throw new Error(String(r.status));
      // A list that was already on its way can still have it, so take it out here too.
      visits = (visits ?? []).filter(v => v.id !== id);
      if (current === id) go(visits[0]?.id ?? null);
      draw();
    } catch { if (!signal.aborted) $('remove').textContent = 'could not delete'; }
  });

  if (options.visit) go(options.visit, false);
  void refresh();
  const timer = setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, EVERY);
  return {
    open: id => go(id ?? visits?.[0]?.id ?? null, false),
    setTheme(theme) { page.setTheme(theme); player.setTheme(theme); },
    destroy() { clearInterval(timer); clearTimeout(sure); player.destroy(); page.close(); },
  };
}
