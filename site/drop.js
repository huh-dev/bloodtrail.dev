// The card number on the front page: every character falls out of the browser and lands as a star. The field is a real one,
// with its text see-through, and the dots under it are drawn here. Nothing typed is recorded or sent.
(function () {
  'use strict';
  const fall = document.getElementById('fall'), screen = fall.querySelector('canvas'), typed = document.getElementById('typed'), masked = document.getElementById('masked');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const { min, max, sin, floor, round } = Math;
  const chance = n => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - floor(x); };

  // In dots. A full field is as wide as the picture, so the dots stand where the field has its characters.
  const WIDE = 294, HIGH = 84, MOST = typed.maxLength, STEP = WIDE / MOST, SIZE = STEP / .6, BASE = 26, LINE = 43, LANDS = 54;
  const BONE = '#efe9dd', BLOOD = '#f4475f', DEEP = '#4e0e1a';
  // How long one character falls, and how long after the one before it, in milliseconds.
  const FALL = 850, NEXT = 70;
  screen.width = WIDE; screen.height = HIGH;
  const output = screen.getContext('2d');

  const PAD = [20, 36], pad = document.createElement('canvas');
  [pad.width, pad.height] = PAD;
  const pen = pad.getContext('2d', { willReadFrequently: true }), known = new Map();
  // Where a character has its dots. A space has none to show, but it is a star too, so it falls out of thin air.
  known.set(' ', Array.from({ length: 60 }, (_, n) => [2 + n * 7 % 12, 16 + n * 11 % 11]));
  function dots(char) {
    if (known.has(char)) return known.get(char);
    pen.clearRect(0, 0, ...PAD);
    pen.font = `400 ${SIZE}px OpenMono, monospace`; pen.fillStyle = '#fff';
    pen.fillText(char, 0, BASE);
    const { data } = pen.getImageData(0, 0, ...PAD), found = [];
    for (let y = 0; y < PAD[1]; y++) for (let x = 0; x < PAD[0]; x++) if (data[(y * PAD[0] + x) * 4 + 3] > 110) found.push([x, y]);
    known.set(char, found);
    return found;
  }

  // Each character, and when it starts to fall. Until the picture is seen, none has.
  const WAITING = Infinity;
  let chars = [], frame = 0;
  function draw(now) {
    frame = 0;
    output.clearRect(0, 0, WIDE, HIGH);
    const dot = (x, y, ink) => { output.fillStyle = ink; output.fillRect(round(x), round(y), 1, 1); };
    const star = dots('*');
    let falling = false;
    chars.forEach(({ char, from }, i) => {
      const left = round(i * STEP), age = still.matches ? Infinity : now - from, own = dots(char);
      if (char !== ' ') for (const [x, y] of own) dot(left + x, y, BONE);
      if (age < FALL && from !== WAITING) falling = true;
      if (age < 0) return;
      // Something that cannot be drawn is still a star.
      const source = own.length ? own : dots(' '), many = max(source.length, star.length);
      for (let n = 0; n < many; n++) {
        const u = min(1, max(0, (age / FALL - chance(n + i * 31) * .45) / .55));
        if (!u) continue;
        const [x, y] = source[floor(n * source.length / many)], to = star[n % star.length], across = u * u * (3 - 2 * u);
        const height = y + (to[1] + LANDS - y) * u * u;
        dot(left + x + (to[0] - x) * across, height, height <= LINE ? BONE : u < 1 && n % 4 === 0 ? DEEP : BLOOD);
      }
    });
    if (falling) show();
  }
  const show = () => { frame ||= requestAnimationFrame(draw); };

  // Only what is new falls: the characters before and after it stay where they are.
  function read(from) {
    const text = [...typed.value], old = chars;
    let before = 0, after = 0;
    while (before < min(text.length, old.length) && old[before].char === text[before]) before++;
    while (after < min(text.length, old.length) - before && old.at(-1 - after).char === text.at(-1 - after)) after++;
    chars = text.map((char, i) => i < before ? old[i] : i >= text.length - after ? old[old.length - text.length + i] : { char, from });
    const stars = typed.value.length;
    masked.textContent = stars === 1 ? '1 star.' : `${stars} stars.`;
    show();
  }

  function start() {
    read(WAITING);
    fall.classList.add('drawn');
    typed.addEventListener('input', () => read(performance.now()));
    still.addEventListener('change', show);
    new IntersectionObserver(([entry], watch) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      const now = performance.now();
      chars.forEach((each, i) => { if (each.from === WAITING) each.from = now + 250 + i * NEXT; });
      show();
    }, { threshold: .6 }).observe(fall);
  }
  // The dots are made from the letters, so those have to be here first.
  document.fonts.load(`${SIZE}px OpenMono`).then(start, start);
})();
