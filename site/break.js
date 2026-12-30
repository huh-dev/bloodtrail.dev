// The picture at the top of the front page: a visit to the demo shop, until its checkout breaks. Every piece knows where it
// belongs at every second, so going back in time puts the page together again. The scrolling is the clock, and the first screen
// stays until the visit is over. Without motion it stands still, and is played by hand. Drawn here, in the dots of rage.js.
(function () {
  'use strict';
  const art = document.getElementById('art'), pic = art.querySelector('.pic'), screen = pic.firstElementChild, output = screen.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // When the scrolling plays it. site.css asks the same.
  const held = matchMedia('(scripting: enabled) and (prefers-reduced-motion: no-preference) and (min-height: 381px)');
  const { min, max, hypot, abs, sin, cos, exp, round, floor, PI } = Math;
  const clamp = v => min(1, max(0, v));
  const ease = (t, from, to) => { const u = clamp((t - from) / (to - from)); return u * u * (3 - 2 * u); };
  // The same number for the same n, so the page breaks the same way every time.
  const chance = n => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - floor(x); };
  const sheet = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    return canvas.getContext('2d', { willReadFrequently: true });
  };

  // The steps are what the recorder writes down for this visit to examples/node, worded as in the dashboard.
  const END = 22, CHECKOUT = 5;
  const STEPS = [
    [0, 'opened /'], [2.5, 'clicked Add Ethiopia'], [4.5, 'clicked Go to checkout'], [CHECKOUT, 'opened /checkout'], [6.5, 'clicked Name'],
    [9, 'filled in Name'], [12, 'filled in Email'], [15.5, 'filled in Card number'], [17, 'clicked Pay now'], [19.5, 'clicked Pay now'],
    [19.9, 'clicked Pay now'], [20.3, 'kept clicking Pay now'],
  ];
  const CLICKS = [2.5, 4.5, 17, 19.5, 19.9, 20.3];
  // Each click on Pay throws an error, and breaks the page a little more. The second, and how much.
  const BREAKS = [[17, .035], [19.5, .07], [19.9, .16], [20.3, .735]];
  const broken = t => BREAKS.reduce((sum, [at, much]) => t > at ? sum + much * (1 - exp((at - t) * 2.6)) : sum, 0);

  // The page, 248 by 190. How light it is goes in the red channel. Green says it is red ink.
  const WIDE = 248, HIGH = 190, page = sheet(WIDE, HIGH), PAY = [118, 160];
  const tone = (light, red) => `rgb(${round(light * 255)}, ${red ? 255 : 0}, 0)`;
  const paper = page.createLinearGradient(0, 0, WIDE, HIGH);
  paper.addColorStop(0, tone(1)); paper.addColorStop(.55, tone(.93)); paper.addColorStop(1, tone(.62));
  const box = (x, y, w, h, light, red) => { page.fillStyle = tone(light, red); page.fillRect(x, y, w, h); };
  const word = (text, x, y, size, light = 0, red) => { page.font = `500 ${size}px "OpenMono Cond", monospace`; page.fillStyle = tone(light, red); page.fillText(text, x, y); };
  const GOODS = [['HOUSE BLEND', '9.00'], ['ETHIOPIA', '12.50'], ['DECAF', '10.00']];
  // Field, first and last keystroke, length.
  const TYPING = [['NAME', 6.8, 8.8, 8], ['EMAIL', 9.5, 11.8, 13], ['CARD', 12.5, 15.3, 14]];

  // Where the pointer is at second t. It swings a little, like a hand does.
  const PATH = [[0, [210, 30]], [1.4, [60, 70]], [2.4, [206, 92]], [3.4, [150, 120]], [4.4, [190, 162]], [5.4, [190, 150]], [6.4, [120, 62]], [9.3, [130, 64]], [10.2, [180, 96]], [12.4, [150, 98]], [13.4, [190, 126]], [15.6, [176, 130]], [16.8, PAY], [18.2, [168, 140]], [19.3, PAY], [END, PAY]];
  function where(t) {
    const i = max(0, PATH.findLastIndex(([at]) => at <= t)), [from, a] = PATH[i], [to, b] = PATH[min(i + 1, PATH.length - 1)];
    const u = to > from ? ease(t, from, to) : 1, swing = sin(u * PI) * hypot(b[0] - a[0], b[1] - a[1]) * .1;
    return [a[0] + (b[0] - a[0]) * u + swing, a[1] + (b[1] - a[1]) * u - swing];
  }

  function drawPage(t) {
    const down = CLICKS.some(at => t >= at && t < at + .16);
    page.fillStyle = paper; page.fillRect(0, 0, WIDE, HIGH);
    box(0, 0, WIDE, 13, 0);
    for (let i = 0; i < 3; i++) box(7 + i * 9, 4, 5, 5, i ? .75 : .8, !i);
    if (t < CHECKOUT) {
      word('COFFEE BEANS', 14, 40, 22);
      GOODS.forEach(([name, price], i) => {
        const y = 66 + i * 27, added = i === 1 && t >= 2.5;
        box(14, y - 16, WIDE - 28, 1, .25);
        word(name, 14, y, 15); word(price, 122, y, 15);
        box(182, y - 12, 52, 17, added ? .75 : 0, added);
        word(added ? 'ADDED' : 'ADD', added ? 191 : 197, y + 1, 14, 1);
      });
      const y = 146 + (down && t > 4);
      box(134, y, 100, 28, 0); word('CHECKOUT', 153, y + 19, 17, 1);
    } else {
      word('CHECKOUT', 14, 40, 22); word('12.50', 198, 40, 18);
      TYPING.forEach(([name, from, to, length], i) => {
        const y = 54 + i * 31, line = t >= from - .4 && t < to + .4 ? 2 : 1;
        word(name, 14, y + 16, 15);
        box(66, y, 168, 23, 0); box(66 + line, y + line, 168 - 2 * line, 23 - 2 * line, 1);
        word('*'.repeat(round(length * clamp((t - from) / (to - from)))), 74, y + 20, 19, .7, true);
      });
      box(14, 150 + down, WIDE - 28, 29, down ? .5 : .8, true); word('PAY NOW', 98, 170 + down, 18, 1);
    }
    // The last two seconds of the pointer, on this page.
    page.strokeStyle = tone(.8, true); page.lineWidth = 2;
    page.beginPath();
    for (let s = max(t < CHECKOUT ? 0 : CHECKOUT, t - 2.2); s <= t; s += .06) page.lineTo(...where(s));
    page.stroke();
    const [x, y] = where(t);
    page.beginPath();
    for (const [a, b] of [[0, 0], [15, 9], [8.5, 10.5], [5.5, 17]]) page.lineTo(x + a, y + b);
    page.closePath();
    page.fillStyle = tone(.8, true); page.fill();
    page.strokeStyle = tone(0); page.lineWidth = 1.5; page.stroke();
  }

  // The pieces. Around each seed, all that is nearer to it than to any other. Two seeds are where the clicks land.
  const seeds = [];
  for (let j = 0; j < 5; j++) for (let i = 0; i < 7; i++) seeds.push([(i + .5 + (chance(i * 7 + j) - .5) * .95) * WIDE / 7, (j + .5 + (chance(i + j * 13 + 50) - .5) * .95) * HIGH / 5]);
  seeds.push([PAY[0] - 9, PAY[1] + 5], [PAY[0] + 13, PAY[1] - 8]);
  const pieces = seeds.map((seed, n) => {
    let edge = [[0, 0], [WIDE, 0], [WIDE, HIGH], [0, HIGH]];
    for (const other of seeds) {
      if (other === seed) continue;
      const dx = other[0] - seed[0], dy = other[1] - seed[1], mx = (seed[0] + other[0]) / 2, my = (seed[1] + other[1]) / 2;
      const beyond = ([x, y]) => (x - mx) * dx + (y - my) * dy, kept = [];
      edge.forEach((p, i) => {
        const q = edge[(i + 1) % edge.length], a = beyond(p), b = beyond(q);
        if (a <= 0) kept.push(p);
        if (a * b < 0) kept.push([p[0] + (q[0] - p[0]) * a / (a - b), p[1] + (q[1] - p[1]) * a / (a - b)]);
      });
      edge = kept;
    }
    const [x, y] = [0, 1].map(k => edge.reduce((sum, p) => sum + p[k], 0) / edge.length);
    const dx = x - PAY[0], dy = y - PAY[1], far = hypot(dx, dy) || 1, push = (34 + chance(n + 9) * 66) * (1.15 - min(.6, far / 330));
    return {
      edge, x, y, dx: dx / far * push * (dx > 0 ? .6 : .8), dy: dy / far * push * .72 - 20, late: far / 900,
      spin: (chance(n + 80) - .5) * 3, flip: (chance(n + 33) - .5) * 4.4, axis: chance(n + 4) * PI, near: chance(n + 70),
    };
  }).sort((a, b) => a.near - b.near);
  const crumbs = Array.from({ length: 150 }, (_, n) => {
    const way = chance(n + 500) * PI * 2, far = 40 + chance(n + 700) * 150;
    return { x: PAY[0] + cos(way) * 8, y: PAY[1] + sin(way) * 8, dx: cos(way) * far * .85, dy: sin(way) * far - 30, red: n % 3 > 0, size: 1 + round(chance(n) * 1.6) };
  });

  // The page hangs a little askew.
  let W = 0, H = 0, scene;
  function drawScene(t) {
    drawPage(t);
    const f = broken(t), k = W / 330, ax = .955 * k, ay = -.115 * k, bx = .15 * k, by = .94 * k;
    const left = W / 2 - (WIDE * ax + HIGH * bx) / 2, top = H * .47 - (WIDE * ay + HIGH * by) / 2;
    scene.setTransform(1, 0, 0, 1, 0, 0);
    scene.clearRect(0, 0, W, H);
    // Light on the floor.
    scene.setTransform(W * .44, 0, 0, H * .09, W * .5, H * .9);
    const floorLight = scene.createRadialGradient(0, 0, 0, 0, 0, 1);
    floorLight.addColorStop(0, 'rgb(60, 0, 0)'); floorLight.addColorStop(1, 'rgb(0, 0, 0)');
    scene.fillStyle = floorLight; scene.fillRect(-1, -1, 2, 2);
    if (f <= .02) {
      scene.setTransform(ax, ay, bx, by, left, top);
      scene.drawImage(page.canvas, 0, 0);
      return;
    }
    for (const p of pieces) {
      const e = clamp(f * 1.05 - p.late * (1 - f) * .4), x = p.x + p.dx * e, y = p.y + p.dy * e + 34 * e * e;
      // Turned over along a line across it, then round on the spot.
      const face = cos(p.flip * e), flat = max(.12, abs(face)) * (face < 0 ? -1 : 1), c = cos(p.axis), s = sin(p.axis), C = cos(p.spin * e), S = sin(p.spin * e);
      const m = c * c + flat * s * s, n = c * s * (1 - flat), o = s * s + flat * c * c, r = [C * m - S * n, S * m + C * n, C * n - S * o, S * n + C * o];
      const turned = [r[0] * ax + r[1] * bx, r[0] * ay + r[1] * by, r[2] * ax + r[3] * bx, r[2] * ay + r[3] * by];
      const trace = (right, below) => {
        scene.setTransform(...turned, left + x * ax + y * bx + right, top + x * ay + y * by + below);
        scene.beginPath();
        for (const [u, v] of p.edge) scene.lineTo(u - p.x, v - p.y);
        scene.closePath();
      };
      trace(2.5 + e * 2, 4 + e * 2); scene.fillStyle = tone(.2); scene.fill();
      trace(0, 0);
      if (face < 0) { scene.fillStyle = tone(.3 + .3 * p.near); scene.fill(); } else {
        scene.save(); scene.clip(); scene.drawImage(page.canvas, -p.x, -p.y); scene.restore();
        trace(0, 0); scene.fillStyle = `rgba(0, 0, 0, ${min(.46, (1 - face) * .5 + e * .16 * p.near)})`; scene.fill();
      }
      scene.strokeStyle = tone(face < 0 ? .4 : 1); scene.lineWidth = .8; scene.stroke();
    }
    if (f <= .05) return;
    for (const p of crumbs) {
      const x = p.x + p.dx * f, y = p.y + p.dy * f + 60 * f * f;
      scene.setTransform(1, 0, 0, 1, left + x * ax + y * bx, top + x * ay + y * by);
      scene.fillStyle = tone(p.red ? .8 : 1, p.red); scene.fillRect(0, 0, p.size, p.size);
    }
  }

  // Shades become dots by a pattern of 8 by 8.
  const PATTERN = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map(n => (n + .5) / 64);
  const ink = (r, g, b) => (255 << 24 | b << 16 | g << 8 | r) >>> 0;
  const BONE = ink(239, 233, 221), BLOOD = ink(220, 31, 58), DEEP = ink(78, 14, 26), BLACK = ink(10, 10, 10);
  function print() {
    const image = scene.getImageData(0, 0, W, H), shades = image.data, dots = new Uint32Array(shades.buffer);
    for (let y = 0, n = 0; y < H; y++) for (let x = 0; x < W; x++, n++) {
      const light = shades[n * 4] / 255, red = shades[n * 4 + 1] > 100, limit = PATTERN[(y & 7) * 8 + (x & 7)];
      if (shades[n * 4 + 3] < 128) dots[n] = 0;
      else if (red) dots[n] = light > .9 ? BONE : light > .8 * limit ? BLOOD : DEEP;
      else dots[n] = light > limit ? BONE : BLACK;
    }
    output.putImageData(image, 0, 0);
  }

  // The line below it.
  const now = art.querySelector('.now'), fill = art.querySelector('.fill'), knob = art.querySelector('.knob'), seek = art.querySelector('input'), halt = art.querySelector('.halt');
  const marks = STEPS.map(([at]) => {
    const mark = document.createElement('i');
    if (at >= 17) mark.className = 'error';
    mark.style.left = at / END * 100 + '%';
    art.querySelector('.marks').append(mark);
    return [mark, at];
  });

  // goal is the second to go to, or null, and byHand says that someone holds the slider. Where the scrolling is not the clock, the
  // visit plays on its own, and then runs back.
  let time = still.matches ? 20.62 : 9, goal = null, byHand = false, way = 1, wait = 0, paused = still.matches, seen = true, frame = 0, before = 0;
  function show() {
    if (!W) return;
    drawScene(time); print();
    const [at, text] = STEPS.findLast(([at]) => at <= time + .01);
    const says = `${floor(time / 60)}:${String(floor(time % 60)).padStart(2, '0')} ${text}`;
    if (now.textContent !== says) { now.textContent = says; seek.setAttribute('aria-valuetext', says); }
    fill.style.transform = `scaleX(${time / END})`;
    knob.style.left = time / END * 100 + '%';
    for (const [mark, at] of marks) mark.classList.toggle('past', at <= time);
    if (!byHand) seek.value = time;
  }
  function tick(stamp) {
    const dt = min(.04, max(0, stamp - before) / 1000);
    before = stamp;
    if (goal !== null) time = abs(goal - time) < .01 ? goal : time + (goal - time) * (1 - exp(-dt * 13));
    else if (!paused && (wait -= dt) <= 0) {
      // Quick through the shop, slower where it breaks. Back it goes faster and faster.
      time += way > 0 ? dt * (time < 13 ? 3.4 : 1.5) : -dt * (2.5 + (END - time) * .9);
      if (time >= END) { time = END; way = -1; wait = .7; } else if (way < 0 && time <= 2) { way = 1; wait = .5; }
    }
    show();
    frame = seen && (goal === null ? !paused : time !== goal) ? requestAnimationFrame(tick) : 0;
  }
  const run = () => { if (!frame && seen) { before = performance.now(); frame = requestAnimationFrame(tick); } };
  function hold(t) {
    goal = min(END, max(0, t)); byHand = true;
    // Without motion the picture is simply the one at that second.
    if (still.matches) time = goal;
    run();
  }
  function letGo() {
    if (goal === null) return;
    byHand = false;
    if (held.matches) return scrolled();
    goal = null; wait = .5; way = time > END - .4 ? -1 : 1;
    run();
  }

  // Where the first screen stays, and how far there is to scroll until it is let go.
  const stays = document.getElementById('stays'), hero = stays.firstElementChild, says = art.querySelector('.by-scroll');
  let length = 0;
  function measure() {
    if (!held.matches) return;
    // ::after is one and a half screens high. innerHeight would jump when a phone hides its address bar.
    const high = hero.offsetHeight, long = stays.offsetHeight - high, room = long / 1.5 - high, above = stays.getBoundingClientRect().top + scrollY;
    // All of it is in view, or on a small window its end, where the picture is.
    const top = round(room < 0 ? room : min(above, room / 2));
    stays.style.setProperty('--top', top + 'px');
    length = long + above - top;
  }
  // Quick through the shop, slower where it breaks.
  function scrolled() {
    if (!held.matches || !length) return;
    const u = clamp(scrollY / length);
    goal = u < .5 ? 2 + u * 29.2 : 16.6 + (u - .5) * (END - 16.6) * 2;
    byHand = false;
    const text = u < .06 ? 'scroll to play the visit.' : 'scroll back to undo it.';
    if (says.textContent !== text) says.textContent = text;
    run();
  }
  addEventListener('scroll', scrolled, { passive: true });

  seek.addEventListener('input', () => hold(+seek.value));
  seek.addEventListener('blur', letGo);
  seek.addEventListener('pointerleave', () => { if (!seek.matches(':focus-visible')) letGo(); });

  const face = () => { halt.textContent = paused ? 'play' : 'pause'; };
  halt.addEventListener('click', () => { paused = !paused; face(); run(); });
  still.addEventListener('change', () => { paused = still.matches; face(); run(); });
  held.addEventListener('change', () => { goal = null; byHand = false; measure(); scrolled(); run(); });
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; if (seen) run(); }).observe(art);
  new ResizeObserver(() => { measure(); scrolled(); }).observe(stays);
  measure(); scrolled();
  // Halfway down the page it is where it should be from the start.
  if (goal !== null) time = goal;
  // One dot is two pixels wide, or one on a phone.
  new ResizeObserver(() => {
    const dot = innerWidth < 700 ? 1 : 2, w = round(pic.clientWidth / dot), h = round(pic.clientHeight / dot);
    if (!w || !h || (w === W && h === H)) return;
    W = screen.width = w; H = screen.height = h; scene = sheet(w, h);
    show();
  }).observe(pic);
  face();
  // The words on the page are drawn with this font. Without it they are still words.
  document.fonts.load('500 22px "OpenMono Cond"').then(show, show);
})();
