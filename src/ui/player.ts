import type { Replayer } from '@rrweb/replay';
import type { Recording, ReplayEvent, Step } from '../types.ts';
import { baseOf, clock, get, make, open, problem, quote, share, statusOf, TONES, type Theme } from './shared.ts';
import { BASE, PLAYER, RRWEB } from './styles.ts';

export interface PlayerOptions {
  /** The id of the visit to play. It is fetched from `endpoint`. */
  visit?: string | null;
  /** Or the recording itself, if you already have it. */
  recording?: Recording | null;
  /** Where the server handler is mounted. Default `/api/bloodtrail`. */
  endpoint?: string;
  theme?: Theme;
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
    <div class="screen" id="screen"></div>
    <p class="broke" id="broke" aria-hidden="true" hidden>something broke</p>
    <p class="skipped" id="skipped" role="status"></p>
  </div>
  <p class="hint" id="note" role="status"></p>
</div>
<section class="deck" id="deck" aria-label="Replay" hidden>
  <p class="said" id="said" hidden></p>
  <div class="controls">
    <button class="btn round" id="play" aria-label="Play"><svg aria-hidden="true"><use href="#i-play"/></svg></button>
    <button class="btn icon" id="back" aria-label="Previous step"><svg aria-hidden="true"><use href="#i-left"/></svg></button>
    <button class="btn icon" id="forth" aria-label="Next step"><svg aria-hidden="true"><use href="#i-right"/></svg></button>
    <p class="now" id="now" aria-live="polite"></p>
    <button class="btn" id="show" hidden>show the moment</button>
    <span class="clock" id="clock"></span>
    <button class="btn" id="speed" aria-label="Speed, 1 times">1x</button>
  </div>
  <div class="lanes" id="lanes">
    <div id="pages" aria-hidden="true"></div>
    <div id="marks" aria-hidden="true"></div>
    <input type="range" id="seek" min="0" max="0" value="0" step="1" aria-label="Position in the visit">
    <p class="tip" id="tip" aria-hidden="true" hidden></p>
  </div>
</section>`;

/** The height of the address bar above the page. */
const BAR = 35;
// Quiet stretches: over QUIET without an event or a step. EDGE is kept at both ends, and less than WORTH is not worth a jump.
const QUIET = 10000, EDGE = 1000, WORTH = 3000;

const WORDS = { page: 'opened ', click: 'clicked ', rage: 'kept clicking ', fill: 'filled in ', submit: 'sent ', request: 'was refused: ', moment: '' };
const words = (s: Step) => s.kind === 'error' ? 'something broke' : s.kind === 'report' ? 'wrote ' + quote(s.text) : WORDS[s.kind] + s.text;

/** Fills an element with a replay and its timeline. Give the element a height; it is at least 480px. */
export function mountPlayer(host: HTMLElement, options: PlayerOptions = {}): Player {
  const base = baseOf(options.endpoint);
  const { $, signal, setTheme, close: takeDown } = open(host, [BASE, RRWEB, PLAYER], HTML, options.theme ?? 'auto');
  const bar = $<HTMLInputElement>('seek');
  let player: Replayer | null = null, steps: Step[] = [], pictures: number[] = [], playing = false, speed = 1, frame = 0;
  let start = 0, first = 0, total = 0;
  // Where the replay is, in milliseconds. The slider only shows it.
  let now = 0, drawing = 0, held = false, gaps: { from: number; to: number }[] = [];
  let told: Step | null | undefined = null, spans: [Step, HTMLElement][] = [];
  // Only the latest call to `show` may draw.
  let asked = 0;

  function fit() {
    const f = $('screen').querySelector('iframe');
    if (!f) return;
    const w = Number(f.getAttribute('width')) || f.offsetWidth, h = Number(f.getAttribute('height')) || f.offsetHeight, box = $('stage');
    if (!w || !h) return;
    const k = Math.max(0, Math.min((box.clientWidth - 2) / w, (box.clientHeight - BAR - 2) / h, 1));
    $('screen').style.transform = 'scale(' + k + ')';
    $('frame').style.width = Math.round(w * k) + 2 + 'px';
    $('frame').style.height = Math.round(h * k) + BAR + 2 + 'px';
  }
  function wait(on: boolean, note = '') { $('wait').hidden = !on; $('note').textContent = note; }

  // Just after the step, so what it did shows. A page counts as opened once it has been drawn.
  function momentOf(s: Step) {
    const next = steps.find(o => o.kind === 'page' && o.at > s.at)?.at ?? Infinity;
    const drawnAt = s.kind === 'page' ? pictures.find(t => t >= s.at && t < Math.min(next, s.at + 5000)) : undefined;
    return (drawnAt ?? s.at) - start + 1;
  }

  // `at` names the step when several share a moment, as a click and the error it causes do.
  function showTime(t: number, at?: Step) {
    now = t = Math.min(Math.max(t, 0), total);
    bar.value = String(t);
    $('clock').textContent = clock(t) + ' / ' + clock(total);
    let on: Step | undefined, page: Step | undefined, broke: Step | undefined;
    for (const s of steps) {
      if (s.at - start > t + 1) break;
      on = s;
      if (s.kind === 'page') page = s;
      if (s.kind === 'error') broke = s;
    }
    $('broke').hidden = !broke || t - (broke.at - start) > 4000;
    on = at ?? on ?? steps[0]; page ??= steps.find(s => s.kind === 'page');
    bar.setAttribute('aria-valuetext', clock(t) + ' of ' + clock(total) + (on ? ', ' + words(on) : ''));
    if (on === told) return;
    told = on;
    $('now').className = 'now ' + (on && TONES[on.kind] || '');
    $('now').textContent = on ? words(on) : '';
    if (on?.kind === 'error') $('now').append(make('small', '', on.text));
    $('page').textContent = page?.text ?? '';
    for (const [s, span] of spans) span.classList.toggle('on', s === page);
  }
  function setPlaying(on: boolean) {
    playing = on;
    $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
    $('play').querySelector('use')!.setAttribute('href', on ? '#i-pause' : '#i-play');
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
    say('skipped ' + clock(gap.to - now));
    showTime(gap.to);
    draw();
  }
  function draw() {
    cancelAnimationFrame(drawing); drawing = 0;
    const t = Math.max(now, first);
    if (playing && !held) player?.play(t); else player?.pause(t);
  }
  // Drawing a moment can take longer than a frame, so only the newest position is drawn.
  function seek(t: number, at?: Step) {
    if (!player) return;
    say('');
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
    if (now >= total) showTime(0);
    setPlaying(true);
    draw();
  }
  // The replay waits while the slider is held, and goes on from where it is let go.
  function hold() { if (!player) return; held = true; if (playing) player.pause(); }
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
    return found;
  }
  let saying: ReturnType<typeof setTimeout> | undefined;
  function say(text: string) {
    clearTimeout(saying);
    $('skipped').textContent = text;
    if (text) saying = setTimeout(say, 2000, '');
  }

  function hop(by: 1 | -1) {
    const at = told ? steps.indexOf(told) : -1, s = steps[at];
    // Back first goes to where this step began, unless that is where it is, or it only just went by.
    const back = s && now - momentOf(s) > (playing ? 800 : 1) ? s : steps[at - 1];
    const to = by > 0 ? steps[at + 1] : back;
    if (to) seek(momentOf(to), to); else seek(by > 0 ? total : 0);
  }

  function drawLanes() {
    const pages = steps.filter(s => s.kind === 'page');
    spans = pages.map((s, i) => {
      const span = make('span', '', s.text), from = i ? s.at - start : 0, to = (pages[i + 1]?.at ?? start + total) - start;
      span.style.left = share(from, total); span.style.width = share(to - from, total);
      return [s, span];
    });
    $('pages').replaceChildren(...spans.map(p => p[1]));
    $('marks').replaceChildren(...steps.filter(s => s.kind !== 'page').map(s => { const i = make('i', s.kind); i.style.left = share(s.at - start, total); return i; }));
    tighten();
  }
  // Too narrow for a name: just the block.
  function tighten() { for (const [s, span] of spans) { const tight = span.offsetWidth < 44; span.classList.toggle('tight', tight); span.textContent = tight ? '' : s.text; } }

  function clear() {
    setPlaying(false);
    player?.destroy(); player = null;
    for (const id of ['screen', 'pages', 'marks']) $(id).replaceChildren();
    steps = []; spans = []; gaps = []; total = now = 0; told = null;
    cancelAnimationFrame(drawing); drawing = 0; held = false;
    say('');
    $('frame').hidden = $('deck').hidden = $('tip').hidden = true;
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
      wait(false, status === 404 ? 'This visit is gone. It may have been deleted.' : status === 401 || status === 403 ? 'You do not have permission to watch this visit.' : 'The visit could not be loaded. Try again in a moment.');
      return;
    }
    // A replay drawn while this page still loads can keep the browser from ever calling it loaded.
    if (document.readyState !== 'complete') await new Promise(r => addEventListener('load', r, { once: true }));
    if (stale()) return;
    const { visit, events } = recording;
    steps = recording.steps;
    start = events[0]?.timestamp ?? steps[0]?.at ?? 0;
    // Before the first full picture there is nothing to draw, and rrweb would leave the old page up.
    pictures = events.filter(e => e.type === 2).map(e => e.timestamp);
    if (events.length < 2 || !pictures.length) {
      wait(false, 'There is no picture of this visit. It was here for too short a time.');
      return;
    }
    wait(false);
    $('browser').textContent = [visit.user, visit.browser].filter(Boolean).join(', ');
    $('frame').hidden = $('deck').hidden = false;
    // rrweb changes the events it plays, and these can belong to the app.
    player = new Replay(structuredClone(events) as unknown as ConstructorParameters<typeof Replayer>[0], { root: $('screen'), speed, skipInactive: false, mouseTail: false, showWarning: false, triggerFocus: false });
    total = player.getMetaData().totalTime;
    bar.max = String(total);
    first = Math.min(total, pictures[0]! - start + 1);
    player.on('resize', fit);
    player.on('finish', () => { if (drawing || held) return; setPlaying(false); showTime(total); });
    gaps = findGaps(events);
    drawLanes();
    $('show').hidden = !problem(visit) && !visit.reports;
    $('said').hidden = !visit.reports;
    $('said').textContent = visit.reports ? 'The visitor wrote: ' + quote(visit.report) : '';
    player.pause(first); showTime(0); fit();
  }

  $('play').addEventListener('click', toggle);
  $('back').addEventListener('click', () => hop(-1));
  $('forth').addEventListener('click', () => hop(1));
  $('speed').addEventListener('click', () => {
    speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
    player?.setConfig({ speed });
    $('speed').textContent = speed + 'x'; $('speed').setAttribute('aria-label', 'Speed, ' + speed + ' times');
  });
  // From a few seconds before, so what led to it shows.
  $('show').addEventListener('click', () => {
    const s = steps.find(s => s.kind === 'error') ?? steps.find(s => s.kind === 'rage') ?? steps.find(s => s.kind === 'report');
    if (!s || !player) return;
    seek(s.at - start - 3000);
    if (!playing) toggle();
  });

  // The timeline. A drag goes anywhere; a plain click next to a mark goes to that mark.
  const timeAt = (e: MouseEvent) => { const r = $('lanes').getBoundingClientRect(); return (e.clientX - r.left) / r.width * total; };
  function markAt(e: MouseEvent) {
    const reach = 8 / $('lanes').clientWidth * total, t = timeAt(e);
    const near = steps.filter(s => s.kind !== 'page' && Math.abs(s.at - start - t) <= reach);
    // Trouble is drawn on top, so it is what was meant.
    const loud = near.filter(s => TONES[s.kind] || s.kind === 'report');
    return (loud.length ? loud : near).sort((a, b) => Math.abs(a.at - start - t) - Math.abs(b.at - start - t))[0];
  }
  let pressed: number | null = null;
  bar.addEventListener('pointerdown', e => { pressed = e.clientX; if (e.button === 0) hold(); });
  addEventListener('pointerup', letGo, { signal });
  addEventListener('pointercancel', letGo, { signal });
  bar.addEventListener('change', letGo);
  bar.addEventListener('input', () => seek(Number(bar.value)));
  bar.addEventListener('click', e => {
    if (pressed === null || Math.abs(e.clientX - pressed) > 3) return;
    const s = markAt(e);
    if (s) seek(momentOf(s), s);
  });
  bar.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const small = e.shiftKey ? 100 : 1000;
    const by = ({ ArrowRight: small, ArrowUp: small, ArrowLeft: -small, ArrowDown: -small, PageUp: 10000, PageDown: -10000 } as Record<string, number>)[e.key];
    if (by) { e.preventDefault(); seek(now + by); }
    if (e.key === ' ') { e.preventDefault(); toggle(); }
  });
  $('lanes').addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !total) return;
    const s = markAt(e), t = s ? s.at - start : Math.min(total, Math.max(0, timeAt(e))), tip = $('tip');
    tip.textContent = clock(t) + (s ? ' ' + words(s) : ''); tip.hidden = false;
    tip.style.left = Math.min($('lanes').clientWidth - tip.offsetWidth, Math.max(0, t / total * $('lanes').clientWidth - tip.offsetWidth / 2)) + 'px';
  });
  $('lanes').addEventListener('pointerleave', () => { $('tip').hidden = true; });

  const watch = new ResizeObserver(() => { fit(); tighten(); });
  watch.observe($('stage')); watch.observe($('lanes'));

  void show(options.recording ?? options.visit ?? null);
  return {
    show: what => void show(what),
    setTheme,
    destroy() { asked++; clear(); watch.disconnect(); takeDown(); },
  };
}
