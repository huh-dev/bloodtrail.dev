// Three lines of text leave the browser as you scroll, on the privacy page: what is typed and what is marked land as stars, and
// the rest as it is. In the dots of drop.js, but the scrolling is the clock, so going back up puts every letter back.
// The page says the same in words. Drawn here.
(function () {
  'use strict';
  const part = document.getElementById('leaving'), pin = part.querySelector('.pin'), output = part.querySelector('canvas').getContext('2d');
  // Otherwise it is shown as it ends, and nothing is held in place. pages.css asks the same.
  const held = matchMedia('(scripting: enabled) and (prefers-reduced-motion: no-preference) and (min-height: 380.02px)');
  const { min, max, sin, floor, round } = Math;
  const clamp = v => min(1, max(0, v));
  const chance = n => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - floor(x); };

  // In dots. The longest line has 27 characters. LINE is the edge of the browser, which pages.css draws, and what falls lands DOWN below where it was.
  const WIDE = 400, HIGH = 280, STEP = 14.4, SIZE = STEP / .6, BASE = 24, LINE = 143, DOWN = 143;
  const BONE = [239, 233, 221], LEFT = [84, 80, 75], BLOOD = [244, 71, 95];
  // The lowest goes first, so none falls through another. `spaces` is for typed text, where a space is a star too: see src/stars.ts.
  const LINES = [
    { text: '4242 4242 4242 4242', top: 91, from: 0, masked: true, spaces: true },
    { text: 'Ida Holm, 12 Harbour Street', top: 51, from: .32, masked: true },
    { text: 'Ethiopia, 250 g', top: 11, from: .64 },
  ];
  // How much of the way one line takes, how much of that its last character waits, and how much of its own fall a dot may wait.
  const TAKES = .34, WAITS = .7, STRAYS = .45;
  output.canvas.width = WIDE; output.canvas.height = HIGH;

  const PAD = [20, 34], pad = document.createElement('canvas');
  [pad.width, pad.height] = PAD;
  const pen = pad.getContext('2d', { willReadFrequently: true }), known = new Map();
  // Where a character has its dots.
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

  // `done` is how far the scrolling has come, from 0 to 1.
  function draw(done) {
    const picture = output.createImageData(WIDE, HIGH);
    const dot = (x, y, ink) => {
      x = round(x); y = round(y);
      if (x >= 0 && x < WIDE && y >= 0 && y < HIGH) picture.data.set([...ink, 255], (y * WIDE + x) * 4);
    };
    for (const { text, top, from, masked, spaces } of LINES) [...text].forEach((char, i) => {
      const left = i * STEP, own = dots(char), fallen = clamp((done - from) / TAKES * (1 + WAITS) - i / text.length * WAITS);
      for (const [x, y] of own) dot(left + x, top + y, fallen ? LEFT : BONE);
      if (!fallen || (char === ' ' && !spaces)) return;
      const lands = masked ? dots('*') : own, starts = own.length ? own : lands, many = max(starts.length, lands.length);
      for (let n = 0; n < many; n++) {
        const u = clamp((fallen - chance(n + i * 31) * STRAYS) / (1 - STRAYS));
        if (!u) continue;
        const [x, y] = starts[floor(n * starts.length / many)], to = lands[n % lands.length], height = top + y + (to[1] + DOWN - y) * u * u;
        dot(left + x + (to[0] - x) * u * u * (3 - 2 * u), height, masked && height > LINE ? BLOOD : BONE);
      }
    });
    output.putImageData(picture, 0, 0);
  }

  let drawn = -1, frame = 0;
  function show() {
    frame = 0;
    const { top, height } = part.getBoundingClientRect(), screen = pin.offsetHeight;
    // It begins a little before the picture is held in place, and is done a little before it is let go.
    const done = held.matches ? clamp((screen * .1 - top) / (height - screen * 1.05)) : 1;
    if (done !== drawn) draw(drawn = done);
  }
  const soon = () => { frame ||= requestAnimationFrame(show); };

  addEventListener('scroll', soon, { passive: true });
  addEventListener('resize', soon);
  held.addEventListener('change', soon);
  // The dots are made from the letters, so those have to be here first.
  document.fonts.load(`${SIZE}px OpenMono`).then(show, show);
})();
