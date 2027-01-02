import type { Visit, Wrong } from '../types.ts';
import { bloodChart, dayName } from './blood.ts';
import { icon, LOGO, type IconName } from './icons.ts';
import { SHORTCUTS, shortcuts } from './keys.ts';
import { isWhere, keyOf, messageOf, problemsOf } from '../problems.ts';
import { mountPlayer } from './player.ts';
import { daysToPick, drawKept, pictures, SETTINGS, type Limits, type Rules } from './settings.ts';
import { ago, baseOf, get, make, many, open, problem, quote, share, statusOf, type Theme } from './shared.ts';
import { BASE, DASHBOARD } from './styles.ts';
import { TOAST, toasts } from './toast.ts';
import { bareOf, bunchesOf, choicesOf, commonOf, daysOf, fineOf, groupsOf, knotsOf, matches, passes, PARTS, percent, sieve, troubleOf, WAYS, type Bunch, type Day, type Fine, type Group, type Part, type Shared, type Way } from './sums.ts';

export interface DashboardOptions {
  /** Where the server handler is mounted. Default `/api/bloodtrail`. */
  endpoint?: string;
  /** The visit to open first. Without one it starts at the overview. */
  visit?: string | null;
  /** Called when another visit opens, or none is open any more, for example to keep it in the address. */
  onVisitChange?: (id: string | null) => void;
  /** Where the back button leads, such as `/admin`. Without it there is none. */
  back?: string;
  theme?: Theme;
}

export interface Dashboard {
  /** Opens a visit. Null goes to the overview. */
  open(id: string | null): void;
  setTheme(theme: Theme): void;
  destroy(): void;
}

const PAGES = ['overview', 'replays', 'settings'] as const satisfies readonly IconName[];
type Page = typeof PAGES[number];

/** The visits, and what narrows them down. */
const RAIL = `<nav class="rail" id="rail" aria-label="Visits" hidden>
    <div class="tools" id="tools">
      <div class="seek"><label class="find">${icon('find')}<input type="search" id="search" placeholder="search visits" aria-label="Search visitors, pages and problems"></label><button class="btn quiet icon" id="filter" aria-expanded="false" aria-controls="filters">${icon('filter')}</button></div>
      <div class="filters" id="filters" role="group" aria-label="Filters" hidden></div>
      <div class="seg" id="which" role="group" aria-label="Which visits"><button data-only="">all <span id="all"></span></button><button data-only="problems">problems <span id="bad"></span></button><button data-only="steps" id="bare" title="Visits where nothing happened that is worth a replay" hidden>steps <span id="bares"></span></button></div>
      <div class="by" id="by"><button class="btn" id="way" aria-haspopup="menu" aria-expanded="false" aria-controls="ways"><span><span class="soft" id="way-how"></span><span id="way-name"></span></span><span class="chevron">${icon('down')}</span></button><div class="menu" id="ways" role="menu" aria-label="Group the visits by" hidden>${Object.entries({ none: 'nothing', ...WAYS }).map(([way, name]) => `<button role="menuitemradio" tabindex="-1" data-way="${way}">${icon('tick')}${name}</button>`).join('')}</div></div>
      <button class="btn chip" id="picked" hidden><span class="cut" id="picks"></span>${icon('close')}</button>
      <button class="btn chip" id="chip" hidden><span class="cut" id="only"></span>${icon('close')}</button>
      <p class="soft" id="alike" hidden></p>
    </div>
    <div class="tools" id="tossed" hidden><button class="btn" id="empty-trash">empty the trash</button></div>
    <div class="list" id="list" tabindex="-1"><div class="glide" id="glide" hidden></div><div id="rows"></div><p class="soft" id="none" role="status" hidden>no visits match.</p><button class="link" id="more" hidden></button></div>
  </nav>`;

const HTML = `<aside class="side">
  <a class="btn quiet leave" id="leave" aria-label="Back to the app" hidden>${icon('left')}<b>back</b></a>
  <div class="logo" role="img" aria-label="bloodtrail">${LOGO}</div>
  <nav class="nav" id="nav" aria-label="Dashboard"><i class="here" id="here" hidden></i>${PAGES.map(p => `<button data-page="${p}">${icon(p)}<b>${p}</b>${p === 'replays' ? '<span class="count" id="count" hidden></span>' : ''}</button>`).join('')}</nav>
</aside>
<div class="panel" id="panel">
  <h2 class="cap" id="title">Replays</h2>
  <div class="wait" id="wait" aria-hidden="true" hidden>${'<div class="sk"></div>'.repeat(5)}</div>
  ${RAIL}
  <button class="folder" id="folder" hidden></button>
</div>
<div class="main" id="main">
  <p class="down" id="down" role="status" hidden></p>
  <div class="crumb"><button class="btn quiet icon" id="fold" aria-controls="panel">${icon('panel')}</button><p class="cut"><span class="soft" id="where"></span><span id="what"></span></p></div>
  <section id="overview" aria-label="Overview" tabindex="-1" hidden>
    <div class="band"><div><h2 class="lede" id="lede"></h2><p class="soft" id="span"></p><p class="soft" id="cut-off" hidden>older ones are not counted. the settings say how many are kept.</p><p class="soft" id="no-steps" hidden>visits with only steps are not saved, so they are not counted.</p><p class="key" aria-hidden="true"><span><i class="all"></i>all visits</span><span><i></i>with a problem</span></p></div><div class="well" id="chart"></div></div>
    <div class="band"><div><h3 class="cap">Problems</h3><p class="soft">the same trouble in many visits, most often first.</p><button class="link" id="all-problems">see all problems</button></div><div id="o-problems"></div></div>
    <div class="band"><div><h3 class="cap">Latest replays</h3><button class="link" data-page="replays">see all replays</button></div><div id="o-visits"></div></div>
  </section>
  <section class="watch" id="watch" aria-label="Replays" tabindex="-1" hidden>
    <div class="open"><button class="btn quiet" id="close">${icon('left')}<span id="close-to"></span></button><div class="view" id="view"></div></div>
  </section>
  ${SETTINGS}
  <section class="page" id="empty" tabindex="-1" aria-label="No visits yet" hidden><h2 class="cap">No visits yet</h2><p class="soft">open your app, and your visit shows up here. nothing? check that it calls <code>start()</code>.</p></section>
  <section id="loading" aria-hidden="true" hidden>${[290, 170, 230].map(h => `<div class="band"><div><div class="sk" style="height:22px;width:70%"></div></div><div class="sk" style="height:${h}px"></div></div>`).join('')}</section>
</div>
<dialog class="help" id="help" aria-labelledby="help-title">
  <div class="top"><h2 class="cap" id="help-title">Shortcuts</h2><button class="btn quiet icon" id="help-close" aria-label="Close">${icon('close')}</button></div>
  ${SHORTCUTS.map(([about, keys]) => `<h3 class="soft">${about}</h3><dl>${keys.map(([keys, what]) => `<div><dt>${keys.map(k => k === '–' ? k : `<kbd>${k}</kbd>`).join(' ')}</dt><dd>${what}</dd></div>`).join('')}</dl>`).join('')}
</dialog>
${TOAST}`;

const EVERY = 5000;
/** Of fewer visits than this, percent would say more than there is to say. */
const FEW = 10;
const STAMPS = { broke: 'broke', rage: 'rage clicks', wrote: 'wrote' };
const who = (v: Visit) => v.user || v.browser || 'someone';

/** What a viewer has chosen for this browser. Without storage it lasts as long as the page. */
const KEPT = 'bloodtrail:dashboard';
interface Kept { theme?: Theme; blood?: 'off'; panel?: 'off'; keys?: 'off'; /** By problem when it is left out. */ group?: Way | 'none' }
function kept(): Kept { try { return JSON.parse(localStorage.getItem(KEPT) ?? '{}') as Kept; } catch { return {}; } }
function keep(what: Kept) { try { localStorage.setItem(KEPT, JSON.stringify(what)); } catch { /* it is only a preference */ } }

/** Fills an element with every visit and a player. Give the element a height; it is at least 480px. */
export function mountDashboard(host: HTMLElement, options: DashboardOptions = {}): Dashboard {
  const base = baseOf(options.endpoint), mine = kept(), still = matchMedia('(prefers-reduced-motion: reduce)');
  let appTheme = options.theme ?? 'auto';
  const view = open(host, [BASE, DASHBOARD], HTML, mine.theme ?? appTheme), { $, root, signal } = view, app = $('main').parentElement!;

  if (options.back) { $<HTMLAnchorElement>('leave').href = options.back; $('leave').hidden = false; }

  // What the player gets for the visit it plays: the trash, or the ways out of it.
  const tool = make('span', 'tool'), toss = make('button', 'btn quiet icon'), restore = make('button', 'btn', 'restore'), forever = make('button', 'btn', 'delete for good');
  toss.innerHTML = icon('bin'); toss.setAttribute('aria-label', 'Move to the trash');
  tool.append(toss, restore, forever);
  /** Every visit the server has, those that are not in the trash, and those that are, the latest thrown away first. */
  let visits: Visit[] | null = null, since = 0, limits: Limits = {}, rules: Rules | undefined, live: Visit[] = [], trashed: Visit[] = [];
  /** Whether the list shows the trash. */
  let binned = false, refused = false, page: Page = 'overview', current: string | null = null;
  let day: Day | null = null, unfolded: string | null = null, only: '' | 'problems' | 'steps' = '', group: { key: string; name: string; wrong: Wrong } | null = null, groups: Group[] = [], shown: Visit[] = [], picked = sieve();
  /** What is on the screen already, by part, so nothing is drawn again under someone's hands. */
  const drawn = new Map<string, string>();
  /** The section that shows, and whether a visit has taken the place of the list, on a phone. */
  let on = '', opened = false;
  /** How the list is grouped now, and its groups. `within` has the group of each of `shown`, and `among` is the one the open visit was opened from: with two problems it is in two. */
  let way: Way | null = null, bunches: Bunch[] = [], within: string[] = [], among = '';
  /** The groups that were opened, and those that were closed while every one is open. */
  const unshut = new Set<string>(), shut = new Set<string>();
  let at: HTMLElement | null = null, spot: [Visit, number] | null = null;

  const player = mountPlayer($('view'), { ...options.endpoint !== undefined && { endpoint: options.endpoint }, theme: mine.theme ?? appTheme }, {
    tool,
    time(now) { const v = current && visits?.find(v => v.id === current); spot = v ? [v, now] : null; follow(); },
    sought: step => { const wrong = group?.wrong ?? bunches.find(b => b.key === among)?.wrong; return !!wrong && isWhere(wrong, step); },
    box: view.box, keys,
  });
  const chart = bloodChart($('chart'), one => { day = one; group = null; only = ''; picked = sieve(); $<HTMLInputElement>('search').value = ''; turn('replays'); });
  chart.setBlood(!mine.blood);
  const shots = pictures($('settings'));

  function keys() { return !mine.keys && !$<HTMLDialogElement>('help').open; }
  /** The dot on the open visit's line. */
  function follow() { if (at && spot) at.style.left = share(spot[1] - spot[0].from, spot[0].to - spot[0].from); }
  function strip(v: Visit) {
    const line = make('span', v.replay === 'none' ? 'strip bare' : 'strip');
    // The words below it say what happened.
    line.setAttribute('aria-hidden', 'true');
    for (const { kind, n, at, width } of knotsOf(v)) {
      const i = make('i', kind, n > 1 ? String(n) : '');
      i.style.left = at * 100 + '%';
      if (n > 1) i.style.width = width * 100 + '%';
      line.append(i);
    }
    return line;
  }
  function stamp(kind: Group['kind']) { const box = make('span'); box.append(make('span', 'stamp ' + kind, STAMPS[kind])); return box; }
  /** A problem in the words of its latest visit, and how it came about. */
  function named({ kind, wrong }: Group) { return kind === 'broke' ? messageOf(wrong.text) || 'an error without a message' : kind === 'rage' ? 'kept clicking ' + quote(wrong.text) : 'wrote about a problem nothing else shows'; }
  function cameOf({ kind, wrong }: Group) { return kind === 'broke' ? (wrong.after ? 'after clicking ' + quote(wrong.after) : 'with no click just before it') : kind === 'rage' ? 'and nothing happened' : quote(wrong.text); }
  const alikeIn = (g: Group) => commonOf(g.visits, live.filter(v => v.last >= since));
  function brief(v: Visit) { const p = problem(v); return make('span', 'what cut ' + (p ? p[0] : 'soft'), p ? p[1] : v.replay === 'none' ? 'no problems, only the steps' : 'no problems'); }
  function line(id: string, ...parts: Element[]) { const b = make('button', 'line'); b.dataset.id = id; b.append(...parts); return b; }

  /** Redraws a list only when it changed. What stays keeps the focus, and moves to its new place. */
  function fill(id: string, key: unknown, rows: () => Element[]) {
    const now = JSON.stringify(key), box = $(id), first = !drawn.has(id);
    if (drawn.get(id) === now) return false;
    drawn.set(id, now);
    const name = (n: Element) => { const { id, within } = (n as HTMLElement).dataset; return within ? within + '\n' + id : id; }, tops = new Map([...box.children].map(n => [name(n), (n as HTMLElement).offsetTop]));
    const active = root.activeElement, part = active && box.contains(active) ? active.closest('[data-id]') : null, focused = part ? name(part) : undefined;
    const nth = part ? [...part.querySelectorAll('button')].indexOf(active as HTMLButtonElement) : -1;
    box.replaceChildren(...rows());
    const back = focused !== undefined && [...box.querySelectorAll('[data-id]')].find(n => name(n) === focused);
    if (back) (back.querySelectorAll('button')[Math.max(0, nth)] ?? back.querySelector('button') ?? back as HTMLElement).focus({ preventScroll: true });
    if (first || !tops.size) return true;
    for (const n of box.children as HTMLCollectionOf<HTMLElement>) {
      const was = tops.get(name(n));
      if (was === undefined) n.animate([{ opacity: 0 }, { opacity: 1 }], 240);
      else if (was !== n.offsetTop && !still.matches && n.offsetTop < 3000) n.animate([{ transform: `translateY(${was - n.offsetTop}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    }
    return true;
  }

  /** What is known about a problem, before any of its visits is opened. */
  function details(g: Group, alike: Shared[]) {
    const box = make('div', 'details'), shares = make('div', 'shares'), latest = make('div'), watch = make('button', 'btn strong', g.visits.length === 1 ? 'watch the visit' : `watch the ${g.visits.length} visits`);
    shares.append(make('p', 'soft', alike.length ? 'what these visits have in common' : g.visits.length < 3 ? 'too few visits to say what they have in common.' : 'nothing sets these visits apart from the others.'));
    for (const { name, here, there, rest } of alike) {
      const part = make('div', 'sharing');
      part.append(make('span', 'name', name));
      for (const [whose, n, of] of [['these visits', here, g.visits.length], ['other visits', there, rest]] as const) {
        const bar = make('span', 'meter'), i = make('i');
        i.style.width = share(n, of); bar.append(i);
        part.append(make('span', 'soft', whose), bar, make('span', 'of', `${n} of ${of}`));
      }
      shares.append(part);
    }
    latest.append(...g.visits.slice(0, 3).map(v => {
      const b = make('button', 'line');
      b.dataset.visit = v.id; b.append(make('span', 'cut', who(v)), strip(v), make('span', 'soft', ago(v.last)));
      return b;
    }));
    watch.dataset.watch = '';
    box.append(make('p', 'soft from', cameOf(g) + ', last ' + ago(g.visits[0]!.last)), shares, latest, watch);
    return box;
  }
  /** Problems as rows. One unfolds to what is known about it, and from there to its visits. */
  function drawProblems(minute: number, some: Group[]) {
    const alike = some.map(alikeIn);
    fill('o-problems', [minute, some.map((g, i) => [g.key, alike[i], g.visits.map(v => [v.id, v.last])])], () => some.length ? some.map((g, i) => {
      const item = make('div', 'problem'), b = make('button', 'line'), fold = make('div', 'fold'), inner = make('div'), chevron = make('span', 'chevron');
      item.dataset.id = g.key; fold.id = 'fold-' + i; b.setAttribute('aria-controls', fold.id);
      chevron.innerHTML = icon('down');
      b.append(make('span', 'n', String(g.visits.length)), stamp(g.kind), make('span', 'what cut', named(g)), make('span', 'alike soft cut', alike[i]!.map(c => c.text).join(', ')), chevron);
      inner.append(details(g, alike[i]!)); fold.append(inner); item.append(b, fold);
      crease(item, g.key === unfolded);
      return item;
    }) : [make('p', 'soft', 'nothing has gone wrong.')]);
  }
  /** Opens or closes what is folded in below a button. */
  function crease(item: HTMLElement, open: boolean) {
    const [b, fold] = item.children as HTMLCollectionOf<HTMLElement>;
    b!.setAttribute('aria-expanded', String(open)); fold!.inert = !open;
  }

  /** Whether visits are missing from the last 14 days. */
  const short = () => since > daysOf([])[0]!.from;
  function span() {
    if (!short()) return 'in the last 14 days';
    const at = new Date(since), today = at.toDateString() === new Date().toDateString();
    return 'since ' + (today ? at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + ' today' : dayName({ from: since, to: since }));
  }
  function drawOverview(minute: number) {
    const whole = live.filter(v => v.last >= since), days = daysOf(whole);
    const { now, before } = fineOf(days, since), few = now.all < FEW || (!!before && before.all < FEW), part = (f: Fine) => few ? `${f.fine} of ${f.all}` : percent(f) + '%';
    const more = fill('lede', [few, now], () => {
      const text = make('span');
      text.append(make('span', 'n', now.all ? part(now) : 'no'), few ? (now.all === 1 ? ' visit' : ' visits') : ' of visits', now.all ? ' went fine' : '');
      return [text];
    });
    if (more && !still.matches) $('lede').querySelector('.n')!.animate([{ opacity: 0, transform: 'translateY(-12px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    $('span').textContent = (since > days.at(-7)!.from ? span() : 'in the last 7 days') + '.' + (before ? ` ${part(before)} in the 7 before.` : ''); $('cut-off').hidden = !short(); $('no-steps').hidden = rules?.keepSteps !== false;
    chart.show(whole, since);
    drawProblems(minute, groups.slice(0, 5));
    const watchable = live.filter(v => v.replay !== 'none'), latest = (watchable.length ? watchable : live).slice(0, 5);
    fill('o-visits', [minute, latest], () => latest.map(v => line(v.id, make('span', 'cut', who(v)), brief(v), strip(v), make('span', 'soft', ago(v.last)))));
  }

  /** What there is to filter by. The buttons stay while there is the same to pick from, and only their numbers change. */
  function drawFilters(near: Visit[]) {
    const names = PARTS.flatMap(p => picked[p]), choices = choicesOf(live, near, picked), box = $('filters'), button = $('filter');
    button.hidden = !choices.length;
    if (!choices.length) box.hidden = true;
    const open = !box.hidden, label = (open ? 'Hide' : 'Show') + ' the filters' + (names.length ? ', ' + names.length + ' picked' : '');
    button.setAttribute('aria-expanded', String(open)); button.setAttribute('aria-label', label); button.classList.toggle('on', names.length > 0);
    button.title = 'Filter visits' + (mine.keys ? '' : ' (f)');
    $('picked').hidden = !names.length; $('picks').textContent = names.join(', ');
    $('picked').title = names.join(', '); $('picked').setAttribute('aria-label', 'Clear the filters: ' + names.join(', '));
    fill('filters', choices.map(c => [c.part, c.options.map(o => o.name)]), () => choices.map(({ part, options }) => {
      const row = make('div', 'part'), title = make('span', 'soft', part), picks = make('div', 'picks');
      row.dataset.id = part; row.setAttribute('role', 'group'); row.setAttribute('aria-label', part);
      title.setAttribute('aria-hidden', 'true');
      for (const { name } of options) {
        const b = make('button', 'pick'), text = make('span', 'cut', name);
        b.dataset.name = name; b.append(text, make('span', 'n'));
        picks.append(b);
      }
      row.append(title, picks);
      return row;
    }));
    const buttons = box.querySelectorAll<HTMLElement>('.pick');
    choices.flatMap(c => c.options.map(o => ({ ...o, on: picked[c.part].includes(o.name) }))).forEach(({ n, on }, i) => {
      const b = buttons[i]!;
      b.lastElementChild!.textContent = String(n); b.setAttribute('aria-pressed', String(on)); b.classList.toggle('none', !n && !on);
    });
  }
  function drawWatch(minute: number) {
    const search = $<HTMLInputElement>('search').value.trim(), bad = live.filter(troubleOf).length, bare = live.filter(bareOf).length;
    $('tools').hidden = binned; $('tossed').hidden = !binned || !trashed.length;
    $('chip').hidden = !day && !group;
    $('only').textContent = group ? group.name : day ? 'only ' + dayName(day) : '';
    $('chip').title = group?.name ?? '';
    const same = groups.find(g => g.key === group?.key), alike = same ? alikeIn(same) : [];
    $('alike').hidden = !alike.length; $('alike').textContent = alike.map(c => c.text).join(', ');
    for (const [id, n] of [['all', live.length - bare], ['bad', bad], ['bares', bare]] as const) $(id).textContent = n > 999 ? Math.floor(n / 1000) + 'k+' : String(n);
    // Not taken away while it is the one that is picked.
    $('bare').hidden = !bare && only !== 'steps';
    for (const b of $('which').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.only === only));
    const inOnly = (v: Visit) => only === 'problems' ? !!troubleOf(v) : bareOf(v) === (only === 'steps');
    const near = binned ? trashed : live.filter(v => (!group || problemsOf(v).some(w => keyOf(w) === group!.key)) && (!day || (v.last >= day.from && (v.last < day.to || day.to > Date.now()))) && matches(v, search));
    const found = binned ? near : near.filter(v => passes(v, picked)), sifted = PARTS.some(p => picked[p].length);
    if (!binned) drawFilters(near.filter(inOnly));
    shown = binned ? found : found.filter(inOnly);
    // Those that were left out, where someone looks for them.
    const more = binned || only || (shown.length && !search && !day && !sifted) ? 0 : found.length - shown.length;
    $('more').hidden = !more; $('more').textContent = `${shown.length ? more + ' more' : more === 1 ? '1 visit' : more + ' visits'} with only the steps`;
    $('none').hidden = shown.length > 0;
    $('none').textContent = binned ? 'the trash is empty.' : !live.length ? 'no visits.' : !only && !search && !day && !sifted ? 'nothing to replay yet.' : 'no visits match.';
    // The visits of one problem are not grouped by it once more.
    const wanted = mine.group ?? 'problem';
    way = binned || (group && wanted === 'problem') || !Object.hasOwn(WAYS, wanted) ? null : wanted as Way;
    bunches = way ? bunchesOf(shown, way) : [];
    within = bunches.flatMap(b => b.visits.map(() => b.key));
    if (way) shown = bunches.flatMap(b => b.visits);
    $('by').hidden = !live.length; $('list').classList.toggle('bunched', !!way);
    $('way-how').textContent = way ? 'grouped by ' : 'not grouped'; $('way-name').textContent = way ? WAYS[way] : '';
    for (const b of $('ways').children as HTMLCollectionOf<HTMLElement>) { b.setAttribute('aria-checked', String(b.dataset.way === (way ?? 'none'))); b.hidden = b.dataset.way === 'problem' && !!group; }
    // What the heading of the group says is not said again.
    const told = !!group || way === 'problem';
    const row = (v: Visit, inside = '') => {
      const item = make('div', 'item'), b = make('button', 'row'), quick = make('button', 'quick'), trouble = problem(v);
      item.dataset.id = v.id;
      if (way) item.dataset.within = inside;
      // One that went fine has nothing on its line.
      b.classList.toggle('fine', !binned && !troubleOf(v) && !v.marks.some(m => m.kind === 'moment'));
      b.append(make('span', 'who cut', way === 'visitor' ? v.browser || 'someone' : who(v)), make('span', 'when', way === 'day' ? new Date(v.last).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ago(v.last)), strip(v));
      if (told ? v.report : v.report && !trouble) b.append(make('span', 'says', quote(v.report)));
      if (!told && trouble) b.append(make('span', 'cut ' + trouble[0], trouble[1]));
      if (v.replay === 'none' && (binned || only !== 'steps')) b.append(make('span', 'soft', 'only the steps'));
      if (v.trashed) b.append(make('span', 'soft', 'deleted ' + ago(v.trashed)));
      // Not on the way with Tab: that would be two stops for every visit, and the open one has the same in the player.
      quick.tabIndex = -1; quick.innerHTML = icon(binned ? 'undo' : 'bin');
      quick.title = binned ? 'Restore' : 'Move to the trash'; quick.setAttribute('aria-label', quick.title + ', ' + who(v));
      item.append(b, quick);
      return item;
    };
    if (fill('rows', [minute, binned, group?.key, only, way, bunches.map(b => [b.key, b.name, b.visits.length]), shown], () => way ? bunches.map((g, i) => {
      const bunch = make('div', 'bunch'), b = make('button', 'heading'), fold = make('div', 'fold'), inner = make('div'), chevron = make('span', 'chevron');
      bunch.dataset.id = g.key; fold.id = 'bunch-' + i; b.setAttribute('aria-controls', fold.id);
      b.title = g.name + (g.wrong?.kind === 'broke' && !g.name.includes(messageOf(g.wrong.text)) ? ': ' + messageOf(g.wrong.text) : '');
      chevron.innerHTML = icon('down');
      b.append(make('span', 'cut ' + (g.wrong ? { broke: 'bad', rage: 'warn', wrote: '' }[g.wrong.kind] : ''), g.name), make('span', 'n', String(g.visits.length)), chevron);
      inner.append(...g.visits.map(v => row(v, g.key))); fold.append(inner); bunch.append(b, fold);
      crease(bunch, isOpen(g.key));
      return bunch;
    }) : shown.map(v => row(v)))) at = null;
    creases();
    mark();
  }
  /** Every group is open while someone searches, or when there is only one. */
  const loose = () => bunches.length === 1 || !!$<HTMLInputElement>('search').value.trim();
  const isOpen = (key: string) => loose() ? !shut.has(key) : unshut.has(key);
  function creases() { if (way) for (const b of $('rows').children as HTMLCollectionOf<HTMLElement>) crease(b, isOpen(b.dataset.id!)); }
  /** Opens a group for a visit in it. Nobody pressed its heading, so it is open at once, and its rows have their places. */
  function ease(key: string) {
    if (!way || isOpen(key)) return;
    unshut.add(key); shut.delete(key);
    for (const b of $('rows').children as HTMLCollectionOf<HTMLElement>) if (b.dataset.id === key) b.classList.remove('pressed');
    creases();
  }
  const items = () => $('rows').querySelectorAll<HTMLElement>('.item');
  const rowAt = (i: number) => items()[i]?.querySelector<HTMLElement>('.row');
  /** Where a visit is in the list: in the group it was opened from, or else in the first that has it. */
  function placeOf(id: string | null, key: string) { const i = shown.findIndex((v, i) => v.id === id && within[i] === key); return i < 0 ? shown.findIndex(v => v.id === id) : i; }
  const place = () => placeOf(current, among);
  /** Opens the visit at a place in the list. */
  function pick(i: number) { among = within[i] ?? ''; choose(shown[i]!.id); }
  /** Opens the group the open visit is in, so it can be seen in the list. */
  function reach() { const i = place(); if (i < 0) return; among = within[i] ?? ''; ease(among); mark(); }
  /** Scrolls to the open visit. Counted from where its row will rest: it may still be on its way there. */
  function settle() {
    const list = $('list'), row = items()[place()];
    let y = row?.offsetHeight ?? 0;
    for (let n: HTMLElement | null = row ?? null; n && n !== list; n = n.offsetParent as HTMLElement | null) y += n.offsetTop;
    list.scrollTop = Math.max(0, y - list.clientHeight);
  }

  /** Shows which visit is open. */
  function mark() {
    const rows = items(), row = rows[place()];
    for (const r of rows) if (r === row) r.firstElementChild!.setAttribute('aria-current', 'true'); else r.firstElementChild!.removeAttribute('aria-current');
    const strip = row?.querySelector('.strip');
    if (at?.parentElement !== strip) { at?.remove(); at = null; if (strip) { at = make('i', 'at'); strip.append(at); follow(); } }
    const glide = $('glide'), fresh = glide.hidden;
    // Out of sight it has no place yet, and in a group its place moves when one above it is opened. There the row has the colour itself.
    glide.hidden = !!way || !row?.offsetHeight;
    if (!row || glide.hidden) return;
    if (fresh) glide.style.transition = 'none';
    glide.style.height = row.offsetHeight + 'px'; glide.style.transform = `translateY(${row.offsetTop}px)`;
    if (fresh) { void glide.offsetHeight; glide.style.transition = ''; }
  }

  /** Gives the panel its room. Only the replays have one, and it goes when it was hidden, or on a phone, where a visit takes its place. */
  function lay(still = false) {
    const wide = app.clientWidth, phone = wide <= 760, can = page === 'replays' && (on === 'watch' || (on === 'loading' && !phone)), off = !can || (phone ? opened : mine.panel === 'off');
    app.classList.toggle('alone', off);
    const fold = $('fold'), name = off ? 'Show the visits' : 'Hide the visits';
    fold.hidden = phone || !can;
    fold.title = name + (mine.keys ? '' : ' (p)'); fold.setAttribute('aria-label', name); fold.setAttribute('aria-expanded', String(!off));
    const now = $('nav').querySelector<HTMLElement>('[aria-current]'), here = $('here'), jump = still || here.hidden;
    here.hidden = !now?.offsetHeight;
    if (!now || here.hidden) return;
    if (jump) here.style.transition = 'none';
    Object.assign(here.style, { transform: `translate(${now.offsetLeft}px,${now.offsetTop}px)`, width: now.offsetWidth + 'px', height: now.offsetHeight + 'px' });
    if (jump) { void here.offsetHeight; here.style.transition = ''; }
  }
  function crumb(of: string | undefined) { $('where').textContent = of ? (binned ? 'trash' : page) + ' / ' : ''; $('what').textContent = of ?? (binned ? 'trash' : page); }

  function drawSettings(minute: number) {
    $('kept').hidden = refused;
    $('keeping').hidden = refused || !rules;
    if (rules) {
      const { keepSteps, fixed } = rules, { keepDays } = limits, set = (name: string) => fixed.includes(name) ? `set with ${name} on the server.` : 'for everyone, not only for you.';
      fill('s-days', daysToPick(keepDays), () => daysToPick(keepDays).map(n => { const b = make('button', '', n ? many(n, 'day') : 'never'); b.dataset.value = String(n ?? ''); return b; }));
      for (const [id, name, value] of [['s-steps', 'keepSteps', keepSteps ? 'on' : 'off'], ['s-days', 'keepDays', String(keepDays ?? '')]] as const) {
        for (const b of $(id).children as HTMLCollectionOf<HTMLButtonElement>) { b.setAttribute('aria-pressed', String(b.dataset.value === value)); b.disabled = fixed.includes(name); }
      }
      $('keep-about').textContent = (keepSteps ? 'when only the moments are recorded, a visit without one is saved as its pages and clicks. ' : 'when only the moments are recorded, a visit without one is not saved and not counted. those already saved stay until they are too old. ') + set('keepSteps');
      $('days-about').textContent = 'for good, also from the trash. ' + set('keepDays');
    }
    fill('kept', [visits && minute, limits, rules, visits?.map(v => [v.id, v.last, !!v.trashed])], () => drawKept(visits, limits, rules?.fixed.includes('keepDays')));
  }

  function draw() {
    live = (visits ?? []).filter(v => !v.trashed);
    trashed = (visits ?? []).filter(v => v.trashed).sort((a, b) => b.trashed! - a.trashed!);
    const waiting = !visits && !refused, watching = page === 'replays', none = !!visits && !(watching ? visits : live).length && !current;
    on = page === 'settings' ? 'settings' : watching && current ? 'watch' : waiting ? 'loading' : refused ? '' : none ? 'empty' : watching ? 'watch' : page;
    // One that is out of sight cannot keep the focus.
    const lost = !!root.activeElement && ($('main').contains(root.activeElement) || $('panel').contains(root.activeElement));
    for (const s of $('main').querySelectorAll('section')) s.hidden = s.id !== on;
    for (const b of $('nav').querySelectorAll('button')) if (b.dataset.page === page) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    $('wait').hidden = !waiting;
    $('rail').hidden = on !== 'watch' || !visits;
    $('folder').hidden = on !== 'watch' || !visits;
    $('title').textContent = binned ? 'trash' : 'replays'; app.classList.toggle('binned', binned);
    $('close-to').textContent = binned ? 'trash' : 'all visits';
    const open = visits?.find(v => v.id === current);
    tool.hidden = !open; toss.hidden = !!open?.trashed; restore.hidden = forever.hidden = !open?.trashed;
    groups = groupsOf(live);
    lay();
    if (lost && !root.activeElement?.checkVisibility()) $(on || 'main').focus({ preventScroll: true });
    crumb(page === 'overview' ? span().replace('in the ', '') : page === 'replays' && open ? who(open) : undefined);
    // Times are in minutes, so a list is new once a minute.
    const minute = Math.floor(Date.now() / 60000);
    if (on === 'settings') drawSettings(minute);
    if (!visits) return;
    const bad = live.filter(troubleOf).length;
    $('count').textContent = String(bad); $('count').hidden = !bad;
    $('nav').querySelector('[data-page=replays]')!.setAttribute('aria-label', 'replays' + (bad ? ', ' + bad + ' with a problem' : ''));
    const folder = binned + ' ' + trashed.length;
    if (drawn.get('folder') !== folder) {
      drawn.set('folder', folder);
      $('folder').innerHTML = binned ? icon('left') + 'all visits' : icon('bin') + 'trash' + (trashed.length ? `<span class="n">${trashed.length}</span>` : '');
    }
    if (on === 'overview') drawOverview(minute);
    if (on === 'watch') drawWatch(minute);
  }

  function choose(id: string | null, tell = true) {
    if (id === current) return;
    current = id; spot = null;
    calm();
    player.show(id);
    if (tell) options.onVisitChange?.(id);
  }
  /** On a phone the visit takes the place of the list. */
  const reveal = (visit: boolean) => { opened = visit; };

  /** Goes to a page, and there to a visit: the one asked for, or the first that is listed. */
  function turn(to: Page, id: string | null = null) {
    const from = page;
    lead(to, id);
    if (from !== to) enter(PAGES.indexOf(to) < PAGES.indexOf(from));
  }
  /** Brings in the page that was turned to, from the side it lies on in the rail. What moves is only what is new: the rail and the sheets stay. */
  function enter(up: boolean) {
    const from = still.matches ? { opacity: 0 } : { opacity: 0, transform: `translateY(${up ? -14 : 14}px)` };
    for (const part of [on && $(on), ...$('panel').children]) {
      if (part && part.checkVisibility()) part.animate([from, {}], { duration: still.matches ? 150 : 320, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    }
  }
  function lead(to: Page, id: string | null) {
    page = to;
    reveal(!!id);
    if (to !== 'replays') { $('filters').hidden = true; day = group = null; binned = false; choose(null); draw(); return; }
    if (id) choose(id);
    draw();
    if (!current || !shown.some(v => v.id === current)) if (!id && shown[0]) { pick(0); draw(); }
    reach();
    settle();
  }
  /** Picks the list a visit is in. */
  function side(id: string | null) { const v = visits?.find(v => v.id === id); binned = !!v?.trashed; only = v && bareOf(v) ? 'steps' : ''; }
  /** One visit from outside the list, with nothing in the way of finding it there. */
  function watch(id: string) { day = group = null; picked = sieve(); side(id); $<HTMLInputElement>('search').value = ''; turn('replays', id); $('watch').focus({ preventScroll: true }); }

  async function refresh() {
    // What was on its way while someone changed the list would undo that here for a moment.
    const before = edits, first = !visits;
    try {
      const got = await get(base + '/visits', signal) as { visits: Visit[]; since: number; settings?: Rules } & Limits;
      if (saving || before !== edits) return;
      visits = got.visits; since = got.since; limits = { keepDays: got.keepDays, maxVisits: got.maxVisits }; rules = got.settings;
    } catch (e) {
      if (signal.aborted) return;
      const status = statusOf(e);
      refused = status === 401 || status === 403;
      $('down').hidden = false;
      const text = refused ? 'you do not have permission to watch recordings.' : 'cannot reach the server. ' + (visits ? 'these visits may be out of date. ' : '') + 'trying again.';
      if ($('down').lastChild?.textContent !== text) $('down').replaceChildren(make('span', 'stamp', refused ? 'closed' : 'offline'), text);
      if (refused) visits = null;
      draw();
      return;
    }
    if (signal.aborted) return;
    refused = false;
    $('down').hidden = true;
    if (first && current) side(current);
    // Straight to a visit, also to the first one that comes in.
    if (!current && page === 'replays') turn(page); else { draw(); if (first) { reach(); settle(); } }
  }

  app.addEventListener('click', e => {
    const to = (e.target as Element).closest<HTMLElement>('[data-page]')?.dataset.page as Page | undefined;
    if (!to) return;
    day = group = null; only = ''; picked = sieve(); binned = false;
    turn(to);
  });
  $('all-problems').addEventListener('click', () => { only = 'problems'; picked = sieve(); turn('replays'); $('watch').focus({ preventScroll: true }); });
  $('o-visits').addEventListener('click', e => { const hit = (e.target as Element).closest<HTMLElement>('.line'); if (hit) watch(hit.dataset.id!); });
  $('o-problems').addEventListener('click', e => {
    const b = (e.target as Element).closest('button'), item = b?.closest<HTMLElement>('.problem'), g = groups.find(g => g.key === item?.dataset.id);
    if (!b || !g) return;
    if (b.hasAttribute('aria-expanded')) {
      unfolded = unfolded === g.key ? null : g.key;
      for (const other of $('o-problems').children as HTMLCollectionOf<HTMLElement>) crease(other, other.dataset.id === unfolded);
      return;
    }
    group = { key: g.key, name: named(g), wrong: g.wrong }; day = null; only = ''; picked = sieve(); $<HTMLInputElement>('search').value = '';
    turn('replays', b.dataset.visit);
    $($('view').checkVisibility() ? 'watch' : 'list').focus({ preventScroll: true });
  });
  $('rows').addEventListener('click', e => {
    const over = (e.target as Element).closest<HTMLElement>('.heading');
    if (over) {
      const bunch = over.parentElement!, key = bunch.dataset.id!, list = $('list');
      if (isOpen(key)) { unshut.delete(key); shut.add(key); } else { unshut.add(key); shut.delete(key); }
      bunch.classList.add('pressed');
      // The heading stays at the top while its visits go by, so that is where it stays when they are gone.
      if (!isOpen(key)) list.scrollTop = Math.min(list.scrollTop, bunch.offsetTop);
      creases();
      return;
    }
    const hit = (e.target as Element).closest<HTMLElement>('.item'), v = hit && visits?.find(v => v.id === hit.dataset.id);
    if (!v) return;
    if ((e.target as Element).closest('.quick')) { void move(v.id, !v.trashed); return; }
    pick([...items()].indexOf(hit!)); reveal(true); draw();
  });
  $('search').addEventListener('input', () => { shut.clear(); draw(); });
  $('which').addEventListener('click', e => { const b = (e.target as Element).closest('button'); if (b) sift(b.dataset.only as typeof only); });
  function sift(to: typeof only) { only = to; if (current) draw(); else turn('replays'); }
  /** Opens or closes the filters. */
  function unfold(open: boolean) {
    const box = $('filters');
    box.hidden = !open;
    draw();
    if (open && !box.hidden) box.animate([still.matches ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-6px)' }, {}], { duration: still.matches ? 150 : 240, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  }
  /** Opens or closes the menu with what to group by. */
  function offer(open: boolean) {
    const menu = $('ways');
    if (menu.hidden !== open) return;
    menu.hidden = !open; $('way').setAttribute('aria-expanded', String(open));
    if (!open) return;
    menu.animate([still.matches ? { opacity: 0 } : { opacity: 0, transform: 'translateY(-6px)' }, {}], { duration: still.matches ? 150 : 180, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    menu.querySelector<HTMLElement>('[aria-checked=true]')?.focus({ preventScroll: true });
  }
  $('way').addEventListener('click', () => offer(!!$('ways').hidden));
  $('ways').addEventListener('click', e => {
    const to = (e.target as Element).closest<HTMLElement>('[data-way]')?.dataset.way as Way | 'none' | undefined;
    if (!to) return;
    offer(false); $('way').focus({ preventScroll: true });
    if (to === (way ?? 'none')) return;
    mine.group = to; keep(mine);
    unshut.clear(); shut.clear(); among = '';
    draw();
    if (place() < 0 && within.length) ease(within[0]!);
    reach(); settle();
  });
  $('ways').addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
    // The keys are the menu's while it is open, and none of them is a shortcut.
    e.preventDefault();
    const all = [...$('ways').children as HTMLCollectionOf<HTMLElement>].filter(b => !b.hidden), i = all.indexOf(root.activeElement as HTMLElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: -1 }[e.key];
    if (e.key === 'Escape') { offer(false); $('way').focus({ preventScroll: true }); }
    else if (e.key === 'Enter' || e.key === ' ') all[i]?.click();
    else if (to !== undefined) all.at(to % all.length)!.focus();
    else if (e.key.length === 1) [...all.slice(i + 1), ...all.slice(0, i + 1)].find(b => b.textContent!.startsWith(e.key.toLowerCase()))?.focus();
  });
  // They lie over the list, so they go when someone is done with them: at a press or the focus anywhere else.
  const leave = (e: Event) => {
    if (!e.composedPath().includes($('by'))) offer(false);
    if (!$('filters').hidden && !e.composedPath().some(n => n === $('filters') || n === $('filter'))) unfold(false);
  };
  document.addEventListener('pointerdown', leave, { signal, capture: true });
  root.addEventListener('focusin', leave, { signal });
  $('filter').addEventListener('click', () => unfold(!!$('filters').hidden));
  $('filters').addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('.pick'), part = b?.closest<HTMLElement>('.part')?.dataset.id as Part | undefined, name = b?.dataset.name;
    if (!part || name === undefined) return;
    const has = picked[part].includes(name);
    // Today is in the last 7 days, so of those there is one. It also takes the place of a day from the chart.
    if (part === 'when') { picked.when = has ? [] : [name]; day = null; } else picked[part] = has ? picked[part].filter(n => n !== name) : [...picked[part], name];
    sift(only);
  });
  $('picked').addEventListener('click', () => { picked = sieve(); sift(only); $('filter').focus({ preventScroll: true }); });
  $('more').addEventListener('click', () => { sift('steps'); $('bare').focus({ preventScroll: true }); });
  $('chip').addEventListener('click', () => { day = group = null; draw(); $('search').focus(); });
  $('close').addEventListener('click', () => { reveal(false); draw(); reach(); ($('rows').querySelector<HTMLElement>('[aria-current]') ?? $(binned ? 'list' : 'search')).focus(); });
  $('folder').addEventListener('click', () => { binned = !binned; day = group = null; choose(null); turn('replays'); });

  // From the search straight to what it found.
  $('search').addEventListener('keydown', e => {
    const search = $<HTMLInputElement>('search');
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (search.value) { search.value = ''; draw(); } else $($('view').checkVisibility() ? 'watch' : 'list').focus({ preventScroll: true });
    } else if (e.key === 'ArrowDown' || (e.key === 'Enter' && search.value)) {
      e.preventDefault();
      const i = Math.max(0, place());
      if (!shown[i]) return;
      if (e.key === 'Enter') reveal(true);
      if (e.key === 'Enter' || $('view').checkVisibility()) { pick(i); draw(); }
      ease(within[i] ?? '');
      const row = rowAt(i);
      (row?.checkVisibility() ? row : $('watch')).focus();
    }
  });

  let stepped = 0;
  /** To the next visit in the list. */
  function step(by: 1 | -1, held: boolean) {
    // Every visit is fetched, so a key that is held down does not race through them.
    if (held && performance.now() - stepped < 200) return;
    stepped = performance.now();
    const focused = root.activeElement, inRows = $('rows').contains(focused);
    if (!$('view').checkVisibility()) {
      // The list alone, on a phone. Enter opens one.
      const rows = [...$('rows').querySelectorAll<HTMLElement>('.heading, .row')].filter(r => !r.closest('[inert]')), at = rows.indexOf(focused as HTMLElement);
      rows[at < 0 ? 0 : at + by]?.focus();
    } else {
      const at = place(), to = at < 0 ? 0 : at + by;
      if (!shown[to]) return;
      pick(to); draw(); reach();
      const row = rowAt(to);
      if (inRows) row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: 'nearest' });
    }
  }
  /** Scrolls the page that shows, when the focus is somewhere the browser would not do it from. */
  function scroll(key: string, held: boolean) {
    const section = on ? $(on) : null, sheet = section?.clientHeight ?? 0;
    if (!section || section.contains(root.activeElement)) return false;
    const by = ({ ArrowDown: 60, ArrowUp: -60, ' ': sheet * .85, PageDown: sheet * .85, PageUp: -sheet * .85, Home: -section.scrollHeight, End: section.scrollHeight } as Record<string, number>)[key];
    if (by === undefined) return false;
    section.scrollBy({ top: by, behavior: held || still.matches ? 'instant' : 'smooth' });
    return true;
  }
  const help = $<HTMLDialogElement>('help');
  shortcuts(view.box, signal, true, (key, e) => {
    if (!keys()) {
      if (key !== '?' || !help.open) return false;
      help.close();
      return true;
    }
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      if (e.shiftKey) return false;
      if (on !== 'watch') return scroll(key, e.repeat);
      step(key === 'ArrowDown' ? 1 : -1, e.repeat);
      return true;
    }
    if (key === 'Escape') {
      if (armed) calm(); else if (!$('filters').hidden && $('filters').checkVisibility()) { unfold(false); $('filter').focus({ preventScroll: true }); } else if ($('close').checkVisibility()) $('close').click(); else return false;
      return true;
    }
    if (on !== 'watch' && scroll(key, e.repeat)) return true;
    if (e.repeat) return false;
    const to = PAGES[Number(key) - 1];
    if (to) $('nav').querySelector<HTMLElement>(`[data-page=${to}]`)!.click();
    else if (key === '/' || key === 'f') {
      const shut = key === 'f' && $('filters').checkVisibility();
      if (page !== 'replays' || binned) { binned = false; turn('replays'); }
      if (opened) { reveal(false); draw(); }
      if (!$('fold').hidden && mine.panel) $('fold').click();
      if (key === 'f') {
        if ($('filter').hidden) return true;
        unfold(!shut);
        (shut ? $('filter') : $('filters').querySelector<HTMLElement>('.pick'))?.focus({ preventScroll: true });
        return true;
      }
      $<HTMLInputElement>('search').focus(); $<HTMLInputElement>('search').select();
    } else if (key === 'p') { if (!$('fold').hidden) $('fold').click(); } else if (key === '?') help.showModal();
    else if (key === 'z' && !$('undo').hidden) $('undo').click();
    else if ((key === 'Delete' || key === 'Backspace') && on === 'watch') {
      // The open visit, or on a phone the one in the list that has the focus.
      const id = $('view').checkVisibility() ? current : root.activeElement?.closest<HTMLElement>('.item')?.dataset.id;
      // From the trash it would be for good, so that takes a button.
      if (id && !binned) void move(id, true);
    } else return false;
    return true;
  });
  $('kept').addEventListener('click', e => { if ((e.target as Element).closest('#to-trash')) $('folder').click(); });
  $('which-keys').addEventListener('click', () => help.showModal());
  $('help-close').addEventListener('click', () => help.close());
  // A press on what is around it.
  help.addEventListener('click', e => { if (e.target === help) help.close(); });

  // What cannot be undone asks once, in place.
  let armed: { button: HTMLElement; text: string; at: number; timer: ReturnType<typeof setTimeout> } | null = null;
  function calm() {
    if (!armed) return;
    clearTimeout(armed.timer);
    armed.button.textContent = armed.text; armed.button.classList.remove('sure');
    armed = null;
  }
  function sure(button: HTMLElement, text: string) {
    if (armed?.button === button) {
      // The second half of a double click is not an answer.
      if (performance.now() - armed.at < 400) return false;
      calm();
      return true;
    }
    calm();
    armed = { button, text: button.textContent!, at: performance.now(), timer: setTimeout(calm, 4000) };
    button.textContent = text; button.classList.add('sure');
    return false;
  }

  const { say, fail, close: hush } = toasts($, still, () => ($('list').checkVisibility() ? $('list') : $(on)).focus({ preventScroll: true }));

  /** Counts every change made here, and those the server has not answered yet. */
  let edits = 0, saving = 0;
  async function ask(method: string, path: string, body?: unknown) {
    edits++; saving++;
    try {
      const r = await fetch(base + path, { method, signal, ...body !== undefined && { body: JSON.stringify(body) } });
      if (!r.ok && !(method === 'DELETE' && r.status === 404)) throw Object.assign(new Error(path), { status: r.status });
    } finally { edits++; saving--; }
  }
  /** After visits have left the list: opens the one that took the place of the open one, and keeps the keyboard there. */
  function close(gone: (v: Visit) => boolean) {
    const from = place(), item = $('rows').contains(root.activeElement) ? root.activeElement!.closest<HTMLElement>('.item') : null, inView = $('view').contains(root.activeElement);
    const at = item ? [...items()].indexOf(item) : from;
    const places = shown.map((v, i) => ({ id: v.id, key: within[i] ?? '', gone: gone(v) })), next = (from: number) => places.slice(from).find(p => !p.gone) ?? places.filter(p => !p.gone).at(-1);
    const focus = at >= 0 ? next(at) : undefined;
    if (from >= 0 && places[from]!.gone) { const to = next(from); reveal(false); among = to?.key ?? ''; choose(to?.id ?? null); }
    draw(); reach();
    if (!item && !(inView && !root.activeElement?.checkVisibility())) return;
    if (focus) ease(focus.key);
    ((focus && rowAt(placeOf(focus.id, focus.key))) || $('list')).focus({ preventScroll: true });
  }
  /** Puts a visit in the trash, or takes it out. It shows at once, and is put back if the server does not agree. */
  async function move(id: string, into: boolean, undoing = false) {
    const v = visits?.find(v => v.id === id), was = v?.trashed;
    if (!v || !!was === into) return;
    const wasOpen = current === id, set = (v: Visit, at: number | undefined) => { if (at) v.trashed = at; else delete v.trashed; };
    set(v, into ? Date.now() : undefined);
    if (undoing && page === 'replays' && !!v.trashed === binned) { choose(id); draw(); reach(); } else close(o => o.id === id);
    say(into ? 'moved to the trash.' : 'restored.', { kind: String([into, undoing]), all: n => many(n, 'visit') + (into ? ' moved to the trash.' : ' restored.'), ...!undoing && { does: () => void move(id, !into, wasOpen) } });
    try { await ask('PATCH', '/visits/' + id, { trashed: into }); } catch (e) {
      if (signal.aborted) return;
      const now = visits?.find(v => v.id === id);
      if (now) set(now, was);
      draw();
      fail(statusOf(e) === 404 ? 'this visit is already gone.' : statusOf(e) === 405 ? 'the server route does not take PATCH yet. update it, or start it again.' : 'could not ' + (into ? 'delete' : 'restore') + ' it. try again in a moment.');
    }
  }
  async function destroyAll(path: string, gone: (v: Visit) => boolean, done: string) {
    try {
      await ask('DELETE', path);
      if (signal.aborted) return;
      visits = (visits ?? []).filter(v => !gone(v));
      close(gone);
      say(done);
    } catch { if (!signal.aborted) fail('could not delete. try again in a moment.'); }
  }
  toss.addEventListener('click', () => { if (current) void move(current, true); });
  restore.addEventListener('click', () => { if (current) void move(current, false); });
  forever.addEventListener('click', () => { const id = current; if (id && sure(forever, 'delete for good?')) void destroyAll('/visits/' + id, v => v.id === id, 'deleted for good.'); });
  $('empty-trash').addEventListener('click', () => { if (sure($('empty-trash'), trashed.length === 1 ? 'delete 1 visit for good?' : `delete ${trashed.length} visits for good?`)) void destroyAll('/trash', v => !!v.trashed, 'the trash is empty.'); });

  function paint() {
    const theme = mine.theme ?? appTheme;
    view.setTheme(theme); player.setTheme(theme); chart.dye(); shots.dye();
    for (const [id, value] of [['s-theme', mine.theme], ['s-blood', mine.blood], ['s-keys', mine.keys]] as const) for (const b of $(id).children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.value === (value ?? '')));
  }
  $('s-theme').addEventListener('click', e => { const b = (e.target as Element).closest('button'); if (b) { mine.theme = (b.dataset.value || undefined) as Theme | undefined; keep(mine); paint(); } });
  $('s-blood').addEventListener('click', e => { const b = (e.target as Element).closest('button'); if (b) { mine.blood = (b.dataset.value || undefined) as Kept['blood']; keep(mine); chart.setBlood(!mine.blood); paint(); } });
  $('s-steps').addEventListener('click', e => { const b = (e.target as Element).closest('button'); if (b) keepSteps(b.dataset.value === 'on'); });
  function keepSteps(keep: boolean) {
    if (rules && rules.keepSteps !== keep) void set({ keepSteps: keep }, keep ? 'visits with only steps are saved.' : 'visits with only steps are not saved any more.');
  }
  $('s-days').addEventListener('click', e => {
    const b = (e.target as Element).closest('button'), days = Number(b?.dataset.value);
    if (!b || !days || days === limits.keepDays) { calm(); return; }
    // Fewer days can be the end of some visits, so that is asked first.
    const lost = (visits ?? []).filter(v => v.last < Date.now() - days * 86400e3).length;
    if (lost && !sure(b, `delete ${many(lost, 'visit')}?`)) return;
    calm();
    void set({ keepDays: days }, `visits are deleted after ${many(days, 'day')}.`);
  });
  /** Changes a setting for everyone. It shows at once, and is put back if the server does not agree. */
  async function set(change: { keepSteps?: boolean; keepDays?: number }, done: string) {
    const was = rules, had = limits;
    if (!was || saving) return;
    rules = { ...was, ...change.keepSteps !== undefined && { keepSteps: change.keepSteps } };
    limits = { ...had, ...change.keepDays && { keepDays: change.keepDays } };
    draw();
    try { await ask('PATCH', '/settings', change); } catch (e) {
      if (signal.aborted) return;
      rules = was; limits = had;
      draw();
      fail(statusOf(e) === 409 ? 'this is set on the server.' : 'could not save the setting. try again in a moment.');
      return;
    }
    if (signal.aborted) return;
    say(done);
    void refresh();
  }
  $('s-keys').addEventListener('click', e => { const b = (e.target as Element).closest('button'); if (b) { mine.keys = (b.dataset.value || undefined) as Kept['keys']; keep(mine); paint(); lay(); } });
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { chart.dye(); shots.dye(); }, { signal });

  $('fold').addEventListener('click', () => { mine.panel = mine.panel ? undefined : 'off'; keep(mine); lay(); mark(); });
  const room = new ResizeObserver(() => { lay(true); if (on === 'watch') mark(); });
  room.observe(app);

  paint();
  if (options.visit) { choose(options.visit, false); page = 'replays'; reveal(true); }
  draw();
  void refresh();
  const timer = setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, EVERY);
  return {
    open(id) {
      if (id === current && (id || page === 'overview')) return;
      if (id) { choose(id, false); watch(id); } else { choose(null, false); turn('overview'); }
    },
    setTheme(theme) { appTheme = theme; paint(); },
    destroy() { clearInterval(timer); calm(); hush(); room.disconnect(); chart.close(); shots.close(); player.destroy(); view.close(); },
  };
}
