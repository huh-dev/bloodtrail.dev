// The chart of the last two weeks: a bar for all visits, and strands of blood as high as the visits with a problem.
import { daysOf, type Day } from './sums.ts';
import { make } from './shared.ts';
import type { Visit } from '../types.ts';

const COUNT = 210, FEW = 6;
const { min, max, abs, sin } = Math;
const gauss = (d: number, wide: number) => Math.exp(-(d * d) / (wide * wide));

export const dayName = (day: Pick<Day, 'from' | 'to'>, long = true) => day.to > Date.now() ? 'today' : new Date(day.from).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', ...long && { month: 'short' } }).toLowerCase().replace(',', '');

interface Strand { rise: number; stray: number; phase: number[]; wave: number[]; deep: number; width: number; from: number; to: number; off: Float32Array; speed: Float32Array }

/** `pick` is what a click on a day does. Null makes it a picture, without days to press or their names. */
export function bloodChart(host: HTMLElement, pick: ((day: Day) => void) | null) {
  const foot = pick ? 28 : 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const list = make('div', 'days'), canvas = make('canvas'), tip = make('p', 'tip'), pen = canvas.getContext('2d')!;
  canvas.setAttribute('aria-hidden', 'true'); tip.setAttribute('aria-hidden', 'true');
  let days: Day[] = [], whole = 0, buttons: HTMLElement[] = [], blood = true, wide = 0, high = 0, points = 0;
  let strands: Strand[] = [], level = new Float32Array(0), fresh = true, pulse = -1, colours: string[] = [];
  let frame = 0, before = 0, calm = 0;
  const pointer = { on: false, x: 0, y: 0, down: 0 };

  const x = (i: number) => i / (points - 1) * wide, middle = (day: number) => (day + .5) * wide / days.length;
  const tall = (count: number) => count / max(FEW, ...days.map(d => d.all)) * (high - 14);
  /** The height at a point: a smooth line through the days that never rises above the days themselves. */
  function goal(i: number) {
    const f = max(0, min(days.length - 1, x(i) / wide * days.length - .5)), a = Math.floor(f), k = f - a, at = (n: number) => tall(days[min(days.length - 1, n)]!.bad);
    return at(a) + (at(a + 1) - at(a)) * k * k * (3 - 2 * k) + 3;
  }

  function grow() {
    // The same every time, so the picture does not change when the window does.
    let seed = 5;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    points = max(24, Math.round(wide / 13)); level = new Float32Array(points); fresh = true;
    strands = Array.from({ length: COUNT }, () => {
      const loose = random() < .035, from = loose ? Math.floor(random() * points * .7) : 0;
      return {
        rise: random() ** 1.15, stray: loose ? (random() - .5) * .5 : 0, phase: [random() * 6.283, random() * 6.283, random() * 6.283],
        wave: [.05 + random() * .05, .13 + random() * .12, .32 + random() * .2], deep: .3 + random() * .6, width: loose ? .7 : random() < .12 ? 1.7 : .8,
        from, to: loose ? min(points, from + Math.floor(points * (.12 + random() * .25))) : points, off: new Float32Array(points), speed: new Float32Array(points),
      };
    });
  }

  /** Three reds from the accent colour, whichever way it is written. */
  function dye() {
    pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = '#dc1f3a'; pen.fillStyle = getComputedStyle(canvas).color; pen.fillRect(0, 0, 1, 1);
    const red = [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3);
    const light = getComputedStyle(canvas).colorScheme === 'light', mix = (to: number, part: number) => red.map(c => Math.round(c + (to - c) * part)).join();
    colours = strands.map(s => `rgba(${s.deep > .72 ? mix(light ? 0 : 255, .12) : s.deep > .45 ? red.join() : mix(0, light ? .1 : .38)},${s.stray ? .5 : light ? .15 + s.deep * .6 : .35 + s.deep * .6})`);
  }

  /** Draws the strands one moment later. Says how much still moves. */
  function step(dt: number) {
    const ratio = min(2, devicePixelRatio || 1);
    let moving = 0;
    for (let i = 0; i < points; i++) {
      const d = goal(i) - level[i]!;
      level[i]! += fresh || still.matches ? d : d * min(1, dt * 5);
      moving = max(moving, abs(d));
    }
    fresh = false;
    if (pulse >= 0) { pulse += dt * points * 1.1; if (pulse > points + 12) pulse = -1; }
    pen.setTransform(ratio, 0, 0, ratio, 0, 0); pen.clearRect(0, 0, wide, high); pen.lineJoin = 'round';
    strands.forEach((s, n) => {
      pen.strokeStyle = colours[n]!; pen.lineWidth = s.width; pen.beginPath();
      for (let i = s.from; i < s.to; i++) {
        const t = level[i]!, sway = sin(i * s.wave[0]! + s.phase[0]!) * .5 + sin(i * s.wave[1]! + s.phase[1]!) * .3 + sin(i * s.wave[2]! + s.phase[2]!) * .2;
        let y = high - max(0, min(1, s.rise + sway * .09)) * t;
        if (s.stray) y += sin((i - s.from) / (s.to - s.from) * Math.PI) * s.stray * 30;
        if (still.matches) s.off[i] = s.speed[i] = 0;
        else {
          if (pulse >= 0) y += (y - high + t / 2) * gauss(i - pulse, 4) * .55;
          let push = -s.off[i]! * 70 - s.speed[i]! * 7;
          if (pointer.on) {
            const dy = y + s.off[i]! - pointer.y, near = gauss(Math.hypot(x(i) - pointer.x, dy), 46);
            push += near * (pointer.down * 40 + (dy >= 0 ? 3000 : -3000));
          }
          s.speed[i]! += push * dt; s.off[i]! += s.speed[i]! * dt;
          moving = max(moving, abs(s.speed[i]!) * .04);
        }
        y = min(high - .5, y + s.off[i]!);
        if (i === s.from) pen.moveTo(x(i), y); else pen.lineTo(x(i), y);
      }
      pen.stroke();
    });
    return pulse >= 0 ? 9 : moving;
  }

  // It only runs while something moves.
  function tick(time: number) {
    const dt = min((time - before) / 1000, 1 / 30);
    before = time;
    if (still.matches) pointer.on = false;
    calm = step(dt) < .35 ? calm + dt : 0;
    pointer.down *= .8;
    frame = calm > .4 ? 0 : requestAnimationFrame(tick);
  }
  function wake() { calm = 0; if (!frame && blood && wide && host.isConnected) { before = performance.now(); frame = requestAnimationFrame(tick); } }

  /** Of a day that is no longer kept, there is nothing to count. */
  const told = (day: Day) => day.to <= whole ? 'no longer counted' : `${day.bad} of ${day.all} had a problem`;

  function bars() {
    buttons.forEach((b, i) => {
      const day = days[i]!;
      (b.children[0] as HTMLElement).style.height = tall(day.all) + 'px';
      (b.children[1] as HTMLElement).style.height = tall(day.bad) + 'px';
      if (!pick) return;
      b.setAttribute('aria-label', dayName(day) + ': ' + told(day));
      const name = dayName(day, false);
      b.children[2]!.textContent = name === 'today' ? name : wide >= 840 ? name : wide >= 560 ? name.split(' ')[1]! : i % 3 === 1 ? name.split(' ')[1]! : '';
    });
  }
  function size() {
    if (!host.clientWidth || (host.clientWidth === wide && host.clientHeight - foot === high)) return;
    wide = host.clientWidth; high = host.clientHeight - foot;
    const ratio = min(2, devicePixelRatio || 1);
    canvas.width = wide * ratio; canvas.height = high * ratio; canvas.style.width = wide + 'px'; canvas.style.height = high + 'px';
    grow(); dye(); bars();
    if (blood) step(0);
    wake();
  }
  function say(i: number) {
    const day = days[i]!;
    tip.replaceChildren(dayName(day) + ' ', make('span', 'soft', told(day)));
    tip.classList.add('on');
    tip.style.transform = `translate(${max(0, min(wide - tip.offsetWidth, middle(i) - tip.offsetWidth / 2))}px,${max(-6, high - tall(day.all) - 40)}px)`;
  }

  host.append(list, canvas, tip);
  host.addEventListener('pointermove', e => {
    if (!days.length) return;
    const box = host.getBoundingClientRect(), px = e.clientX - box.left, y = e.clientY - box.top;
    if (pointer.on) pointer.down += (y - pointer.y) * 1.5;
    Object.assign(pointer, { on: true, x: px, y });
    say(max(0, min(days.length - 1, Math.floor(px / wide * days.length))));
    wake();
  });
  const leave = () => { pointer.on = false; tip.classList.remove('on'); wake(); };
  host.addEventListener('pointerleave', leave); host.addEventListener('pointercancel', leave);
  host.addEventListener('pointerdown', e => {
    if (still.matches || !blood) return;
    const at = e.clientX - host.getBoundingClientRect().left;
    for (const s of strands) for (let i = 0; i < points; i++) s.speed[i]! += gauss(x(i) - at, 60) * (s.rise < .5 ? -260 : 260);
    wake();
  });
  list.addEventListener('focusin', e => { const i = buttons.indexOf(e.target as HTMLElement); if (i >= 0 && buttons[i]!.matches(':focus-visible')) say(i); });
  list.addEventListener('focusout', () => tip.classList.remove('on'));
  let opening: ReturnType<typeof setTimeout> | undefined;
  list.addEventListener('click', e => {
    const day = days[buttons.indexOf((e.target as Element).closest('button')!)];
    clearTimeout(opening);
    // Long enough to see the splash. A key press has none to wait for.
    if (day && pick) if (e.detail && blood && !still.matches) opening = setTimeout(pick, 260, day); else pick(day);
  });
  const watch = new ResizeObserver(size);
  watch.observe(host);

  return {
    /** `since` is from when on every visit is there. */
    show(visits: Visit[], since: number) {
      whole = since;
      const old = days.at(-1);
      days = daysOf(visits);
      if (!buttons.length) {
        buttons = days.map(() => { const b = make(pick ? 'button' : 'span', 'day'); b.append(make('i', 'all'), make('i', 'bad'), make('span')); return b; });
        buttons.at(-1)!.classList.add('now');
        list.append(...buttons);
      }
      if (!wide) return size();
      bars();
      // A new problem runs through the strands.
      if (old && old.from === days.at(-1)!.from && days.at(-1)!.bad > old.bad && !still.matches) pulse = 0;
      wake();
    },
    /** With blood, or as plain bars. */
    setBlood(on: boolean) { blood = on; host.classList.toggle('plain', !on); fresh = true; if (on && wide) step(0); wake(); },
    /** After the theme has changed. */
    dye() { if (!wide) return; dye(); if (blood) step(0); wake(); },
    close() { cancelAnimationFrame(frame); frame = 0; clearTimeout(opening); watch.disconnect(); },
  };
}
