// The settings: what a viewer picks, shown as small pictures of the dashboard, and how much the server keeps.
import type { Visit } from '../types.ts';
import { bloodChart, dayName } from './blood.ts';
import { make, many, share } from './shared.ts';

const DAY = 86400e3;

/** What the server keeps at most. Null is no limit, and undefined that it did not say. */
export interface Limits { keepDays?: number | null; maxVisits?: number | null }
/** What is set for everyone, besides `keepDays`, and what of it cannot be changed here. An older server does not say. */
export interface Rules { keepSteps: boolean; fixed: string[] }
/** After how many days visits can be deleted, with the one that is set. Null is never. */
export const daysToPick = (now?: number | null) => [...new Set([7, 14, 30, 90, ...typeof now === 'number' ? [now] : []])].sort((a, b) => a - b).map((n): number | null => n).concat(now === null ? [null] : []);

const mini = (look: 'dark' | 'light') => `<span class="mini" data-look="${look}"><span class="m-side"><i></i><i></i><i></i></span><span class="m-sheet"><b></b><span class="well"></span><i></i><i></i></span></span>`;
const pic = (value: string, name: string, picture: string) => `<button class="pic" data-value="${value}"><span class="shot" aria-hidden="true">${picture}</span>${name}</button>`;

export const SETTINGS = `<section class="page" id="settings" tabindex="-1" aria-label="Settings" hidden><div class="head"><h2 class="cap">Settings</h2></div>
    <div class="six"><div class="top"><h3 class="cap">Theme</h3><p class="soft">what you pick is only for you, in this browser.</p></div><div class="pics" id="s-theme" role="group" aria-label="Theme">${pic('', 'as the app', mini('dark') + mini('light'))}${pic('dark', 'dark', mini('dark'))}${pic('light', 'light', mini('light'))}</div></div>
    <div class="four"><h3 class="cap">Chart on the overview</h3><div class="pics" id="s-blood" role="group" aria-label="Chart on the overview">${pic('', 'blood', '<span class="well"></span>')}${pic('off', 'plain bars', '<span class="well"></span>')}</div></div>
    <div class="two"><div><h3 class="cap">Shortcuts</h3><div class="seg" id="s-keys" role="group" aria-label="Shortcuts"><button data-value="">on</button><button data-value="off">off</button></div><button class="link" id="which-keys">see all shortcuts</button></div>
    <div><h3 class="cap">What people type</h3><p>masked in their browser, before it is sent.</p></div></div>
    <div class="six" id="keeping" hidden>
      <div><h3 class="cap">Visits with only steps</h3><div class="seg" id="s-steps" role="group" aria-label="Visits with only steps" aria-describedby="keep-about"><button data-value="on">save</button><button data-value="off">do not save</button></div><p class="soft" id="keep-about"></p></div>
      <div><h3 class="cap">Delete visits after</h3><div class="seg" id="s-days" role="group" aria-label="Delete visits after" aria-describedby="days-about"></div><p class="soft" id="days-about"></p></div>
    </div>
    <div class="six" id="kept"></div>
  </section>`;

/** The visits in the pictures: the same for everyone, so there is a chart before anyone has been there. */
const SAMPLE = [[3, 1], [5, 2], [4, 1], [7, 3], [6, 2], [3, 1], [2, 1], [5, 2], [6, 2], [8, 3], [9, 4], [7, 3], [8, 3], [5, 2]] as const;

/** Draws the charts in the pictures. They are real ones, so they look like what is picked. */
export function pictures(box: HTMLElement) {
  const now = Date.now(), visits = SAMPLE.flatMap(([all, bad], i) => Array.from({ length: all }, (_, n) => ({ last: now - (SAMPLE.length - 1 - i) * DAY, errors: Number(n < bad), rages: 0, reports: 0 }) as Visit));
  const charts = [...box.querySelectorAll<HTMLElement>('.well')].map(well => {
    const chart = bloodChart(well, null);
    chart.setBlood(!well.closest('[data-value=off]'));
    chart.show(visits, 0);
    return chart;
  });
  return { dye() { for (const c of charts) c.dye(); }, close() { for (const c of charts) c.close(); } };
}

/** How many visits are kept, and how many days they go back. Those in the trash still count. */
export function keptOf(visits: Visit[], limits: Limits, now = Date.now()) {
  const oldest = visits.length ? Math.min(now, ...visits.map(v => v.last)) : 0, days = visits.length ? Math.max(1, Math.ceil((now - oldest) / DAY)) : 0;
  // The server clears up once in a while, so for a moment there can be a little more than it keeps.
  const most = (n: number, limit?: number | null) => typeof limit === 'number' ? Math.min(n, limit) : n;
  return { oldest, visits: most(visits.length, limits.maxVisits), days: most(days, limits.keepDays) };
}

/** What the server keeps, and how near that is to the most it keeps. `visits` is null while it is not known. */
export function drawKept(visits: Visit[] | null, limits: Limits, fixed = true): Element[] {
  const has = visits && keptOf(visits, limits), tossed = visits?.filter(v => v.trashed).length ?? 0;
  const bone = (width: string) => { const n = make('span', 'sk bone'); n.style.width = width; return n; };
  const lead = make('div'), title = make('h3', 'lede');
  lead.dataset.id = 'lead';
  if (has) {
    const today = new Date(has.oldest).toDateString() === new Date().toDateString(), from = today ? 'today' : dayName({ from: has.oldest, to: has.oldest });
    title.textContent = has.visits ? `${many(has.visits, 'visit')} kept, ${has.visits > 1 ? 'the oldest ' : ''}from ${from}` : 'no visits kept yet';
  } else title.append(bone('80%'));
  lead.append(title);
  if (tossed) { const b = make('button', 'link', `see the ${tossed} in the trash`); b.id = 'to-trash'; lead.append(b); }
  const room = (id: 'visits' | 'days', limit: number | null | undefined, option: string | null, about: string) => {
    const box = make('div'), top = make('div', 'top'), n = has?.[id] ?? 0, text = make('p', 'soft');
    box.dataset.id = id;
    top.append(make('h3', 'cap', id), has ? make('p', '', typeof limit === 'number' ? `${n} of ${limit}` : limit === null ? `${n}, no limit` : String(n)) : bone('9ch'));
    if (option) text.append(make('code', '', option), ' on the server. ');
    text.append(about);
    box.append(top);
    if (!has || typeof limit === 'number') { const line = make('div', 'room'), full = make('i'); line.setAttribute('aria-hidden', 'true'); full.style.width = share(n, limit ?? 0); line.append(full); box.append(line); }
    box.append(text);
    return box;
  };
  return [lead, room('visits', limits.maxVisits, 'maxVisits', 'when it is full, older visits without a problem go first.'), room('days', limits.keepDays, fixed ? 'keepDays' : null, 'older visits are deleted, also from the trash.')];
}
