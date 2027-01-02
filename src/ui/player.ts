import type { Replayer } from '@rrweb/replay';
import type { Recording, ReplayEvent, Step, Visit } from '../types.ts';
import { HIDDEN, overlay, OVERLAY } from './overlay.ts';
import { forPlayer, restsOf } from './rrweb.ts';
import { icon } from './icons.ts';
import { shortcuts } from './keys.ts';
import { withStars } from '../stars.ts';
import { forAgent, insideOf, issueOf } from './agent.ts';
import { actsOf, answerOf, firstOf, inkOf, layOut, plainError, stampOf, wordsOf, type Act } from './acts.ts';
import { isBreak, isSlow } from '../broke.ts';
import { reasons } from './reasons.ts';
import { baseOf, clock, get, make, open, problem, quote, statusOf, type Theme } from './shared.ts';
import { BASE, PLAYER } from './styles.ts';
import { trackOf } from './track.ts';

export interface PlayerOptions {
  /** The id of the visit to play. It is fetched from `endpoint`. */
  visit?: string | null;
  /** Or the recording itself, if you already have it. */
  recording?: Recording | null;
  /** Where the server handler is mounted. Default `/api/bloodtrail`. */
  endpoint?: string;
  theme?: Theme;
}

/** What the dashboard adds to its player. */
export interface Inside {
  /** Put last among the controls. */
  tool: HTMLElement;
  /** Whether a step is what the dashboard opened the visit for. */
  sought(step: Step): boolean;
  /** Told where the replay is, on the visitor's clock. */
  time(at: number): void;
  /** The dashboard. The shortcuts work from anywhere in it. */
  box: HTMLElement;
  /** Whether the shortcuts are on. */
  keys(): boolean;
}

export interface Player {
  /** Plays another visit, by id or as a recording. Null empties the player. */
  show(what: string | Recording | null): void;
  setTheme(theme: Theme): void;
  destroy(): void;
}

const HTML = `<div class="stage" id="stage">
  <div class="wait" id="wait" aria-hidden="true" hidden></div>
  <div class="frame" id="frame" hidden>
    <p class="address"><span id="page"></span><span id="browser"></span></p>
    <div class="paper" id="paper"><div class="screen" id="screen"></div>${OVERLAY}<p class="unseen" id="unseen" hidden>not recorded</p></div>
    <p class="broke stamp" id="broke" aria-hidden="true" hidden>something broke</p><i class="hit"></i>
    <p class="skipped" id="skipped" role="status"></p>
  </div>
  <p class="hint" id="note" role="status"></p>
</div>
<section class="deck" id="deck" aria-label="Replay" hidden>
  <div class="controls" id="controls">
    <button class="btn round" id="play" aria-label="Play">${icon('play')}</button>
    <button class="btn quiet icon" id="back" aria-label="Previous step">${icon('back')}</button>
    <button class="btn quiet icon" id="forth" aria-label="Next step">${icon('forth')}</button>
    <p class="now" id="now" aria-live="polite"></p><p class="said" id="said"></p>
    <button class="btn" id="show" hidden>show the moment</button>
    <span class="clock" id="clock"></span>
    <button class="btn" id="speed" aria-label="Speed, 1 times">1x</button>
  </div>
  <p class="full" id="full" aria-hidden="true" hidden></p>
  <section class="card" id="card" aria-label="Why it broke" tabindex="-1" hidden></section>
  <div class="trail" id="trail">
    <input type="range" id="seek" min="0" max="0" value="0" step="1" aria-label="Position in the visit">
    <div class="stops" id="stops"><div class="film" id="film">
      <i class="line"></i><i class="line red" id="red"></i>
      <ol id="list" aria-label="What the visitor did"></ol>
      <div class="rail" id="rail"></div><i class="knob" id="knob"></i>
    </div></div>
  </div>
</section>`;

/** The height of the address bar above the page. */
const BAR = 36;
// Quiet stretches: over QUIET without an event or a step. EDGE is kept at both ends, and less than WORTH is not worth a jump.
const QUIET = 10000, EDGE = 1000, WORTH = 3000;

/** Where on the row the replay is kept while it plays. */
const EYE = .34;

/** Fills an element with a replay and, below it, what the visitor did. Give the element a height; it is at least 480px. */
export function mountPlayer(host: HTMLElement, options: PlayerOptions = {}, inside?: Inside): Player {
  const base = baseOf(options.endpoint);
  const { $, signal, box, setTheme, close: takeDown } = open(host, [BASE, PLAYER], HTML, options.theme ?? 'auto');
  const bar = $<HTMLInputElement>('seek');
  let player: Replayer | null = null, steps: Step[] = [], pictures: number[] = [], playing = false, speed = 1, frame = 0;
  let start = 0, first = 0, total = 0, visit: Visit | undefined;
  // Where the replay is, in milliseconds. The slider only shows it.
  let now = 0, drawing = 0, held = false, gaps: { from: number; to: number }[] = [], rests: typeof gaps = [];
  let told: Act | undefined, acts: Act[] = [], rows: HTMLElement[] = [], ticks: [number, HTMLElement][] = [], ticked = -1;
  let map = layOut([], 0);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (inside) $('controls').append(inside.tool);
  // Only the latest call to `show` may draw.
  let asked = 0;
  const over = overlay($);
  let scale = 1;
  const paint = () => over.draw(now, scale, playing, speed);
  /** Whether there is something to go through. A visit can have steps and no replay. */
  const there = () => !!player || acts.length > 0;
  const restAt = (t: number) => rests.find(r => t >= r.from && (t < r.to || r.to >= total));

  function fit() {
    const f = $('screen').querySelector('iframe');
    if (!f) return;
    $('card').style.setProperty('--high', $('stage').clientHeight - 16 + 'px');
    const w = Number(f.getAttribute('width')) || f.offsetWidth, h = Number(f.getAttribute('height')) || f.offsetHeight, box = $('stage');
    if (!w || !h) return;
    // As large as there is room for, also when the visitor's window was smaller than that.
    const k = Math.max(0, Math.min(box.clientWidth / w, (box.clientHeight - BAR) / h));
    scale = k;
    $('screen').style.transform = 'scale(' + k + ')';
    $('paper').style.width = Math.round(w * k) + 'px';
    $('paper').style.height = Math.round(h * k) + 'px';
    paint();
  }
  // The controls keep their room while a visit loads, so the replay before and after it has the same.
  function wait(on: boolean, note = '') {
    $('wait').hidden = !on; $('note').textContent = note;
    $('deck').hidden = !on; $('deck').classList.toggle('blank', on);
  }

  // Just after the step, so what it did shows. A page counts as opened once it has been drawn.
  function momentOf(s: { kind: Step['kind']; at: number }) {
    const next = steps.find(o => o.kind === 'page' && o.at > s.at)?.at ?? Infinity;
    const drawnAt = s.kind === 'page' ? pictures.find(t => t >= s.at && t < Math.min(next, s.at + 5000)) : undefined;
    return (drawnAt ?? s.at) - start + 1;
  }

  // `at` names the act when several share a moment.
  function showTime(t: number, at?: Act) {
    now = t = Math.min(Math.max(t, 0), total);
    bar.value = String(t);
    inside?.time(start + t);
    $('clock').textContent = clock(t) + ' / ' + clock(total);
    let page: Step | undefined, broke: Step | undefined;
    for (const s of steps) {
      if (s.at - start > t + 1) break;
      if (s.kind === 'page') page = s;
      if (isBreak(s)) broke = s;
    }
    const unseen = !!player && !!restAt(t);
    $('unseen').hidden = !unseen;
    $('broke').hidden = !broke || t - (broke.at - start) > 4000;
    $('page').textContent = (page ?? steps.find(s => s.kind === 'page'))?.text ?? '';
    paint();
    // What the visitor wrote can be later than the last picture of the page.
    const on = at ?? (t >= total ? acts.at(-1) : acts.findLast(a => a.at - start <= t + 1) ?? acts[0]);
    const x = spot = map.xOf(t >= total && on ? Math.max(start + t, on.at) : start + t);
    $('knob').style.transform = 'translateX(' + x + 'px)';
    $('red').style.transform = 'scaleX(' + Math.max(0, x - 18) / Math.max(1, map.width - 18) + ')';
    follow();
    const n = ticks.findLastIndex(([at]) => at - start <= t + 1);
    if (n !== ticked) { ticked = n; ticks.forEach(([, i], at) => i.classList.toggle('past', at <= n)); }
    bar.setAttribute('aria-valuetext', clock(t) + ' of ' + clock(total) + (on ? ', ' + wordsOf(on) : '') + (unseen ? ', not recorded' : ''));
    if (on === told) return;
    told = on;
    if (carded && carded !== on) closeCard();
    $('now').textContent = on ? [wordsOf(on), stampOf(on), ...on.errors].filter(Boolean).join(', ') : '';
    const last = on ? acts.indexOf(on) : -1;
    rows.forEach((r, i) => {
      r.classList.toggle('past', i <= last); r.classList.toggle('on', i === last);
      if (i === last) r.setAttribute('aria-current', 'step'); else r.removeAttribute('aria-current');
    });
  }

  // The row slides under the replay. Someone who slides it to look around keeps it: until they go somewhere, or a
  // while into playing on.
  const row = $('stops');
  let spot = 0, view = 0, goal = 0, put = 0, gliding = 0, before = 0, free = 0;
  function follow() {
    if (held || performance.now() < free) return;
    const x = spot, room = row.clientWidth;
    goal = Math.max(0, Math.min(map.width - room, x - room * EYE));
    // Without movement it turns like a page, and only when it has to.
    if (still.matches) { if (x < view + 10 || x > view + room * .8) place(goal); return; }
    if (!gliding && Math.abs(goal - view) > .5) { before = performance.now(); gliding = requestAnimationFrame(glide); }
  }
  function place(to: number) { row.scrollLeft = view = to; put = row.scrollLeft; }
  function glide(t: number) {
    const left = goal - view;
    gliding = Math.abs(left) > .5 ? requestAnimationFrame(glide) : 0;
    place(gliding ? view + left * (1 - Math.exp(-Math.max(0, t - before) / 110)) : goal);
    before = t;
  }
  function stay() { cancelAnimationFrame(gliding); gliding = 0; free = playing ? performance.now() + 4000 : Infinity; }
  function edges() {
    $('trail').classList.toggle('more-before', row.scrollLeft > 1);
    $('trail').classList.toggle('more-after', row.scrollLeft < row.scrollWidth - row.clientWidth - 1);
  }
  function setPlaying(on: boolean) {
    playing = on;
    $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
    $('play').innerHTML = icon(on ? 'pause' : 'play');
    // Read out when stepping by hand, not all through a replay.
    $('now').setAttribute('aria-live', on ? 'off' : 'polite');
    cancelAnimationFrame(frame);
    if (on) frame = requestAnimationFrame(tick);
  }
  function tick() {
    frame = requestAnimationFrame(tick);
    // While a new position waits to be drawn, the player is still at the old one.
    if (!player || drawing || held) return;
    showTime(player.getCurrentTime());
    const gap = gaps.find(g => now >= g.from && g.to - now > WORTH);
    if (!gap) return;
    say((rests.includes(gap) ? 'not recorded, skipped ' : 'skipped ') + clock(gap.to - now));
    showTime(gap.to);
    draw();
  }
  function draw() {
    cancelAnimationFrame(drawing); drawing = 0;
    // rrweb draws what came before a moment, so the end is a moment after the last thing that happened.
    const t = now >= total ? total + 1 : Math.max(now, first);
    if (playing && !held) player?.play(t); else player?.pause(t);
    // The page has changed under the pointer and the field.
    over.jumped(); paint();
  }
  // Drawing a moment can take longer than a frame, so only the newest position is drawn.
  function seek(t: number, at?: Act) {
    if (!there()) return;
    say('');
    if (!held) free = 0;
    showTime(t, at);
    if (!drawing) drawing = requestAnimationFrame(draw);
  }
  function toggle() {
    if (!player) return;
    if (playing) {
      setPlaying(false);
      if (drawing || held) return draw();
      showTime(player.getCurrentTime());
      player.pause();
      return;
    }
    free = 0;
    closeCard();
    if (now >= total) showTime(0);
    setPlaying(true);
    draw();
  }
  // The replay waits while the row is held, and goes on from where it is let go.
  function hold() { if (!there()) return; held = true; if (playing) player?.pause(); }
  function letGo() { if (!held) return; held = false; if (playing && !drawing) drawing = requestAnimationFrame(draw); }

  function findGaps(events: ReplayEvent[]) {
    // Mouse moves come in batches, stamped when the batch ended.
    const times = [...events.map(e => e.timestamp + ((e.data as { positions?: { timeOffset?: number }[] } | undefined)?.positions?.[0]?.timeOffset ?? 0)), ...steps.map(s => s.at)];
    const found: typeof gaps = [];
    let last = first;
    for (const t of times.map(t => t - start).filter(t => t > first && t <= total).sort((a, b) => a - b)) {
      if (t - last > QUIET) found.push({ from: last + EDGE, to: t - EDGE });
      last = t;
    }
    // Nothing to see in what was not recorded, also where there are steps.
    return [...rests, ...found.filter(g => !rests.some(r => g.from < r.to && g.to > r.from))];
  }
  let saying: ReturnType<typeof setTimeout> | undefined;
  function say(text: string) {
    clearTimeout(saying);
    $('skipped').textContent = text;
    if (text) saying = setTimeout(say, 2000, '');
  }

  function hop(by: 1 | -1) {
    const at = told ? acts.indexOf(told) : -1, a = acts[at];
    // Back first goes to where this one began, unless that is where it is, or it only just went by.
    const back = a && now - momentOf(a) > (playing ? 800 : 1) ? a : acts[at - 1];
    const to = by > 0 ? acts[at + 1] : back;
    if (!to) { seek(by > 0 ? total : 0); return; }
    seek(momentOf(to), to);
    if (!playing) openCard(to);
  }

  function drawStops() {
    acts = actsOf(steps); ticks = [];
    map = layOut(acts, start + total, a => start + momentOf(a));
    $('film').style.width = map.width + 'px';
    rows = acts.map((a, i) => {
      const stop = make('button', 'stop'), text = make('span', 'text'), at = map.stops[i]!, stamp = stampOf(a), broke = a.errors.length > 0;
      stop.innerHTML = '<i class="bead">' + icon(broke ? 'error' : a.rage ? 'rage' : a.kind === 'submit' ? 'fill' : a.kind) + '</i>';
      if (player && restAt(momentOf(a) - 1)) stop.classList.add('missed');
      if (broke || a.rage) stop.classList.add(broke ? 'broke-it' : 'raged');
      stop.prepend(make('time', '', clock(a.at - start)));
      text.append(make('span', 'words', wordsOf(a)));
      if (stamp) text.append(make('span', 'stamp' + inkOf(a), stamp));
      // The row has the same height for every visit. What does not fit is in `showFull`.
      const first = firstOf(a);
      if (first) {
        text.append(make('small', '', isSlow(first.step) ? 'slow: ' + first.step.text : first.step.kind === 'request' ? first.step.text + ' ' + answerOf(first.step) : plainError(first)));
        stop.classList.add('has'); stop.setAttribute('aria-expanded', 'false'); stop.setAttribute('aria-controls', 'card');
      }
      stop.append(text);
      if (a.tries.length > 1) for (const t of a.tries) {
        const tick = make('i', 'tick' + (t.broke ? ' broke' : a.rage ? ' rage' : ''));
        tick.style.left = map.xOf(t.at) - at.x + 'px';
        ticks.push([t.at, tick]); stop.append(tick);
      }
      return stop;
    });
    $('list').replaceChildren(...rows.map((stop, i) => {
      const li = make('li'), at = map.stops[i]!, quiet = (acts[i + 1]?.at ?? 0) - acts[i]!.to;
      li.style.width = at.width + 'px';
      li.append(stop);
      if (quiet > 4000) {
        const note = make('span', 'lull', quiet < 60000 ? Math.round(quiet / 1000) + ' s' : Math.round(quiet / 60000) + ' min');
        note.style.left = (at.to - at.x + at.width + 30) / 2 + 'px';
        li.append(note);
      }
      return li;
    }));
    ticked = -1;
    place(0); edges();
  }

  // Why a step broke, over the foot of the replay. It stays until it is closed, or the replay goes elsewhere.
  let carded: Act | null = null, repo: string | undefined;
  function openCard(a: Act) {
    if (!a.causes.length) return;
    closeCard(); showFull(null);
    carded = a;
    rows[acts.indexOf(a)]!.setAttribute('aria-expanded', 'true');
    $('card').replaceChildren(...reasons(a, () => closeCard(true), () => forAgent(acts, a, visit!), insideOf(acts, a, !!repo), repo ? issueOf(repo, acts, a, visit!) : null));
    $('card').hidden = false; $('card').scrollTop = 0;
    // On the side where the pointer is not, so what they did can still be seen.
    const deck = $('deck').getBoundingClientRect(), pointer = $('pointer').getBoundingClientRect();
    $('card').classList.toggle('right', pointer.width > 0 && pointer.left + pointer.width / 2 < deck.left + deck.width / 2);
  }
  function closeCard(back = false) {
    if (!carded) return;
    const stop = rows[acts.indexOf(carded)], held = $('card').contains((box.shadowRoot ?? document).activeElement);
    carded = null;
    $('card').hidden = true; $('card').replaceChildren();
    stop?.setAttribute('aria-expanded', 'false');
    if (back || held) stop?.focus({ preventScroll: true });
  }

  // All of a step that is cut short on the row, over the foot of the replay.
  function showFull(stop: Element | null) {
    const full = $('full'), i = stop ? rows.indexOf(stop as HTMLElement) : -1, a = acts[i];
    const cut = a && !carded && (a.errors.length > 1 || [...rows[i]!.querySelectorAll('.words, small')].some(el => el.scrollHeight > el.clientHeight + 1));
    full.hidden = !cut;
    if (!cut) return;
    const more = a.errors.length - 4;
    full.replaceChildren(make('span', '', wordsOf(a)), ...a.errors.slice(0, 4).map(e => make('small', '', e)), ...(more > 0 ? [make('small', '', 'and ' + more + ' more')] : []));
    const left = rows[i]!.getBoundingClientRect().left - $('deck').getBoundingClientRect().left;
    full.style.left = Math.max(0, Math.min(left, $('deck').clientWidth - full.offsetWidth)) + 'px';
  }

  function clear() {
    setPlaying(false);
    showFull(null); closeCard();
    player?.destroy(); player = null;
    over.clear();
    for (const id of ['screen', 'list']) $(id).replaceChildren();
    steps = []; acts = []; rows = []; ticks = []; gaps = []; rests = []; total = now = free = 0; told = undefined; map = layOut([], 0);
    cancelAnimationFrame(gliding); gliding = 0;
    cancelAnimationFrame(drawing); drawing = 0; held = false;
    say('');
    $('frame').hidden = $('deck').hidden = true;
  }

  async function show(what: string | Recording | null) {
    const mine = ++asked, stale = () => mine !== asked || signal.aborted;
    clear();
    wait(!!what);
    if (!what) return;
    let recording: Recording, Replay: typeof Replayer;
    try {
      [recording, { Replayer: Replay }] = await Promise.all([
        typeof what === 'string' ? get(base + '/visits/' + encodeURIComponent(what), signal) as Promise<Recording> : what,
        import('@rrweb/replay'),
      ]);
    } catch (e) {
      if (stale()) return;
      const status = statusOf(e);
      wait(false, status === 404 ? 'this visit is gone. it may have been deleted.' : status === 401 || status === 403 ? 'you do not have permission to watch this visit.' : 'the visit could not be loaded. try again in a moment.');
      return;
    }
    // A replay drawn while this page still loads can keep the browser from ever calling it loaded.
    if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true }));
    if (stale()) return;
    let events = forPlayer(recording.events);
    visit = recording.visit; repo = recording.repo;
    steps = recording.steps;
    start = events[0]?.timestamp ?? steps[0]?.at ?? 0;
    const partly = !!visit.replay && steps.length > 0;
    if (partly) start = Math.min(start, steps[0]!.at);
    // Before the first full picture there is nothing to draw, and rrweb would leave the old page up.
    pictures = events.filter(e => e.type === 2).map(e => e.timestamp);
    const none = events.length < 2 || !pictures.length;
    // They keep their room, so the others stay where they are.
    for (const id of ['play', 'speed']) $(id).style.visibility = none ? 'hidden' : '';
    if (none && partly) {
      // The steps can be gone through all the same.
      wait(false, (problem(visit) || visit.reports ? 'there is no replay of this visit, only its steps.' : 'nothing went wrong in this visit, so only its steps were kept.'));
      $('deck').hidden = false; $('deck').classList.remove('blank'); $('show').hidden = true;
      total = steps.at(-1)!.at - start;
      bar.max = String(total);
      drawStops();
      sayWrote();
      showTime(0);
      return;
    }
    if (none) {
      wait(false, 'there is no picture of this visit. it was here for too short a time.');
      return;
    }
    wait(false);
    $('browser').textContent = [visit.user, visit.browser].filter(Boolean).join(', ');
    $('frame').hidden = $('deck').hidden = false;
    $('deck').classList.remove('blank');
    // From the first step to the last, whatever part of that was recorded. This kind of event does nothing in rrweb.
    if (partly) events = [{ type: 0, timestamp: start, data: {} }, ...events, { type: 0, timestamp: Math.max(events.at(-1)!.timestamp, steps.at(-1)!.at), data: {} }];
    // rrweb changes the events it plays, and these can belong to the app.
    player = new Replay(structuredClone(events).map(withStars) as unknown as ConstructorParameters<typeof Replayer>[0], { root: $('screen'), speed, skipInactive: false, mouseTail: false, showWarning: false, triggerFocus: false, insertStyleRules: HIDDEN() });
    // The recorded page is only to look at. With the focus in it, no key would reach the player.
    player.iframe.tabIndex = -1;
    over.show(trackOf(events, start), player);
    total = player.getMetaData().totalTime;
    bar.max = String(total);
    first = Math.min(total, pictures[0]! - start + 1);
    player.on('resize', fit);
    player.on('load-stylesheet-end', paint);
    // rrweb also says so a moment after a jump to the end, and by then the replay can be somewhere else.
    player.on('finish', () => { if (drawing || held || (!playing && now < total)) return; setPlaying(false); showTime(total); });
    // Just past the picture, so that it is drawn.
    if (partly) rests = restsOf(recording.events, start, start + total).map(r => ({ from: r.from - start, to: Math.min(total, r.to - start + 1) }));
    gaps = findGaps(events);
    drawStops();
    $('show').hidden = !turningPoint();
    sayWrote();
    const from = restAt(0)?.to ?? 0;
    player.pause(Math.max(first, from)); showTime(from); fit();
  }

  $('play').addEventListener('click', toggle);
  $('list').addEventListener('click', e => {
    const a = acts[rows.indexOf((e.target as Element).closest('button')!)];
    if (!a) return;
    const again = carded === a;
    seek(momentOf(a), a);
    if (again) closeCard();
    else if (a.causes.length) {
      if (playing) toggle();
      openCard(a);
      // Pressed from the keyboard, so that is where they read on.
      if (!e.detail) $('card').focus({ preventScroll: true });
    }
    else showFull(rows[acts.indexOf(a)]!);
  });
  const stopAt = (e: Event) => (e.target as Element).closest('.stop');
  $('list').addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && !e.buttons) showFull(stopAt(e)); });
  $('list').addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') showFull(null); });
  $('list').addEventListener('focusin', e => { if (stopAt(e)?.matches(':focus-visible')) showFull(stopAt(e)); });
  $('list').addEventListener('focusout', () => showFull(null));
  // A finger has nothing to leave with, so the next thing it touches takes it away.
  box.addEventListener('pointerdown', () => showFull(null), { capture: true });
  box.addEventListener('keydown', e => { if (e.key !== 'Escape') return; showFull(null); if (carded) { closeCard(true); e.preventDefault(); } }, { capture: true });
  // There these keys scroll, and are not shortcuts.
  $('card').addEventListener('keydown', e => { if (/^(Arrow(Up|Down)|Page|Home|End)/.test(e.key)) e.stopPropagation(); });
  $('back').addEventListener('click', () => hop(-1));
  $('forth').addEventListener('click', () => hop(1));
  function hurry() {
    speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
    player?.setConfig({ speed });
    $('speed').textContent = speed + 'x'; $('speed').setAttribute('aria-label', 'Speed, ' + speed + ' times');
  }
  $('speed').addEventListener('click', hurry);
  /** What someone who opens a visit most likely wants to see. */
  const turningPoint = () => (inside && steps.find(inside.sought)) ?? steps.find(isBreak) ?? (['rage', 'report', 'moment'] as const).map(kind => steps.find(s => s.kind === kind)).find(s => s);
  function sayWrote() { $('said').textContent = $('said').title = visit!.reports ? 'the visitor wrote: ' + quote(visit!.report) : ''; }
  // From a few seconds before, so what led to it shows.
  function showMoment() {
    const s = turningPoint();
    if (!s || !player) return;
    seek(s.at - (s.took ?? 0) - start - 3000);
    if (!playing) toggle();
  }
  $('show').addEventListener('click', showMoment);

  shortcuts(inside?.box ?? box, signal, !!inside, (key, e) => {
    if (!box.checkVisibility() || (inside && !inside.keys())) return false;
    const by = key === 'ArrowRight' || key === '.' ? 1 : -1;
    let go: () => void;
    switch (key) {
      case ' ': go = toggle; break;
      case 's': go = () => { hurry(); say(speed + 'x'); }; break;
      case 'm': go = showMoment; break;
      case 'ArrowLeft': case 'ArrowRight': go = () => e.shiftKey ? hop(by) : seek(now + by * 5000); break;
      // Too small to see while it plays.
      case ',': case '.': go = () => { if (playing) toggle(); seek(now + by * 100); }; break;
      case 'Home': go = () => seek(0); break;
      case 'End': go = () => seek(total); break;
      case 'Escape': if (!carded) return false; closeCard(true); return true;
      default: return false;
    }
    // A visit that is still loading has the keys already, but nothing to do with them.
    if (!there()) return !!inside;
    if (!e.repeat || key.startsWith('Arrow') || key === ',' || key === '.') go();
    return true;
  });
  // Only on the mouse's way there, so they are not read out, and are right when the shortcuts are off.
  $('controls').addEventListener('pointerover', () => {
    const on = !inside || inside.keys();
    for (const [id, name, key] of [['play', playing ? 'pause' : 'play', 'space'], ['back', 'previous step', 'shift ←'], ['forth', 'next step', 'shift →'], ['speed', 'speed', 's'], ['show', '', 'm']] as const)
      $(id).title = on ? (name + ' (' + key + ')').trim() : name;
  });

  // The line is the slider: a press goes there, a drag pulls the replay along. Below it a drag slides the row.
  const rail = $('rail'), xAt = () => pointer - row.getBoundingClientRect().left + row.scrollLeft;
  let pointer = 0, from = 0, pulling = 0, moved = false, slid: number | null = null;
  function pull() {
    pulling = requestAnimationFrame(pull);
    const box = row.getBoundingClientRect(), past = Math.min(0, pointer - box.left - 40) + Math.max(0, pointer - box.right + 40);
    if (past) place(Math.max(0, Math.min(map.width - row.clientWidth, view + Math.max(-60, Math.min(60, past)) / 3)));
    const t = map.timeOf(xAt()) - start;
    if (Math.abs(t - now) >= 1) seek(t);
  }
  rail.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !there()) return;
    pointer = from = e.clientX; moved = false;
    rail.setPointerCapture(e.pointerId);
    hold(); stay();
  });
  rail.addEventListener('pointermove', e => {
    if (!held) return;
    pointer = e.clientX;
    if (!moved && Math.abs(pointer - from) > 3) { moved = true; $('trail').classList.add('held'); pull(); }
  });
  function letLine(e: PointerEvent) {
    cancelAnimationFrame(pulling); pulling = 0;
    $('trail').classList.remove('held');
    if (!held) return;
    letGo();
    if (moved) { stay(); return; }
    if (e.type !== 'pointerup') return;
    // A plain press next to a stop or a try goes to it.
    const x = xAt(), near = map.stops.findIndex(s => Math.abs(s.x + 18 - x) <= 15), a = acts[near];
    if (a) return seek(momentOf(a), a);
    const t = map.timeOf(x), snap = ticks.map(([at]) => at).sort((a, b) => Math.abs(map.xOf(a) - x) - Math.abs(map.xOf(b) - x))[0];
    seek((snap !== undefined && Math.abs(map.xOf(snap) - x) <= 8 ? snap + 1 : t) - start);
  }
  rail.addEventListener('pointerup', letLine);
  rail.addEventListener('pointercancel', letLine);
  // A finger already slides it, and so does a trackpad. This is for a mouse.
  row.addEventListener('pointerdown', e => { slid = null; moved = false; if (e.pointerType === 'mouse' && e.button === 0 && e.target !== rail) { slid = row.scrollLeft; from = e.clientX; } });
  row.addEventListener('pointermove', e => {
    if (slid === null) return;
    if (!moved && Math.abs(e.clientX - from) > 5) { moved = true; row.setPointerCapture(e.pointerId); row.classList.add('sliding'); }
    if (moved) { stay(); place(slid + from - e.clientX); view = put; }
  });
  const drop = () => { slid = null; row.classList.remove('sliding'); };
  row.addEventListener('pointerup', drop);
  row.addEventListener('pointercancel', drop);
  row.addEventListener('click', e => { if (moved && e.detail) { e.stopPropagation(); moved = false; } }, true);
  row.addEventListener('scroll', () => {
    edges();
    if (Math.abs(row.scrollLeft - put) < 2) return;
    showFull(null);
    view = put = row.scrollLeft;
    stay();
  });
  bar.addEventListener('input', () => seek(Number(bar.value)));
  bar.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const by = ({ ArrowRight: 1000, ArrowUp: 1000, ArrowLeft: -1000, ArrowDown: -1000, PageUp: 10000, PageDown: -10000 } as Record<string, number>)[e.key];
    if (by) { e.preventDefault(); seek(now + by); }
    if (e.key === ' ') { e.preventDefault(); if (!e.repeat) toggle(); }
  });
  const watch = new ResizeObserver(() => { fit(); follow(); edges(); });
  watch.observe($('stage')); watch.observe(row);

  void show(options.recording ?? options.visit ?? null);
  return {
    show: what => void show(what),
    setTheme,
    destroy() { asked++; clear(); watch.disconnect(); takeDown(); },
  };
}
