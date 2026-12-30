// The front page's Pay button, which breaks when it is clicked three times fast. The rule is the recorder's: three on the
// same thing within a second. Drawn here, without a library: each part is lit once, by light.js, then shown as dots. Nothing is sent.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const view = $('push'), art = $('push-art'), screen = art.querySelector('canvas'), lines = art.querySelector('svg'), hit = $('hit');
  const sheet = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    return canvas.getContext('2d', { willReadFrequently: true });
  };

  const { hypot, abs, min, max, sin, cos, random } = Math;

  // PAY, printed on top of the cap.
  function printed() {
    const g = sheet(256, 128);
    g.font = '500 118px "OpenMono Cond", monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('PAY', 128, 70);
    return g.getImageData(0, 0, 256, 128).data;
  }

  // The light on it is worked out in light.js, away from the page: it takes a few hundred milliseconds, and whatever else
  // moves meanwhile, like the name at the foot for someone who scrolls down fast, would stutter. A newer size stops an older one.
  let worker;
  const lit = (w, h) => new Promise(done => {
    worker?.terminate();
    worker = new Worker('light.js');
    worker.onmessage = ({ data }) => {
      worker.terminate(); worker = null;
      done(data.map(picture => { const g = sheet(w, h); g.putImageData(picture, 0, 0); return g; }));
    };
    worker.postMessage([w, h, print]);
  });


  let w = 0, h = 0, under, clean, solid, bounds, print, front, mid, pieces = null, dip = 0, frame = 0;
  async function build() {
    const wide = Math.round(art.clientWidth / 2), tall = Math.round(art.clientHeight / 2);
    print ??= printed();
    const [below, above] = await lit(wide, tall);
    reset();
    pieces = null;
    w = wide; h = tall;
    screen.width = w; screen.height = h;
    under = below;
    clean = above;
    mid = sheet(w, h);
    solid = clean.getImageData(0, 0, w, h).data;
    bounds = [w, h, 0, 0];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (solid[(j * w + i) * 4 + 3]) bounds = [min(bounds[0], i), min(bounds[1], j), max(bounds[2], i), max(bounds[3], j)];
    const [left, top, right, bottom] = bounds;
    Object.assign(hit.style, { left: left / w * 100 + '%', top: top / h * 100 + '%', width: (right - left) / w * 100 + '%', height: (bottom - top) / h * 100 + '%' });
    lines.setAttribute('viewBox', `0 0 ${art.clientWidth} ${art.clientHeight}`);
    mend();
  }

  // Shades become dots by this pattern of 8 by 8.
  const PATTERN = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map(n => (n + .5) / 64);
  const BONE = [239, 233, 221], BLOOD = [220, 31, 58], DEEP = [78, 14, 26];
  function draw() {
    mid.setTransform(1, 0, 0, 1, 0, 0);
    mid.clearRect(0, 0, w, h);
    mid.imageSmoothingEnabled = false;
    mid.drawImage(under.canvas, 0, 0);
    if (!pieces) mid.drawImage(front.canvas, 0, dip);
    else for (const p of [...pieces].sort((a, b) => a.y - b.y)) {
      mid.setTransform(1, 0, 0, p.flat, p.x, p.y);
      mid.rotate(p.turn);
      mid.drawImage(p.canvas, -p.canvas.width / 2, -p.canvas.height / 2);
    }
    const picture = mid.getImageData(0, 0, w, h), d = picture.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const at = (j * w + i) * 4;
      if (!d[at + 3]) continue;
      const light = d[at] / 255, limit = PATTERN[(j & 7) * 8 + (i & 7)];
      const ink = d[at + 1] > 127 ? light > .86 + .14 * limit ? BONE : light > .8 * limit ? BLOOD : DEEP : light > limit ? BONE : null;
      if (ink) { d[at] = ink[0]; d[at + 1] = ink[1]; d[at + 2] = ink[2]; d[at + 3] = 255; } else d[at + 3] = 0;
    }
    screen.getContext('2d').putImageData(picture, 0, 0);
  }
  function animate(step, end) {
    cancelAnimationFrame(frame);
    let before = performance.now();
    const next = now => {
      const more = step(min(.034, max(0, now - before) / 1000));
      before = now;
      draw();
      if (more) frame = requestAnimationFrame(next); else end?.();
    };
    frame = requestAnimationFrame(next);
  }

  // Cracks from the spot that was clicked, each a dark line with a lit edge.
  function crack(x, y) {
    const long = (bounds[3] - bounds[1]) * .42, first = random() * 6;
    front.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 6; i++) {
      let turn = first + i / 6 * 6.283 + random() * .5, px = x, py = y;
      const reach = long * (.5 + random() * .6), main = [[x, y]], paths = [main];
      for (let k = 0; k < 5; k++) {
        turn += (random() - .5) * .9;
        px += cos(turn) * reach / 5; py += sin(turn) * reach / 5;
        main.push([px, py]);
        const side = turn + (random() < .5 ? -.9 : .9);
        if (k % 2) paths.push([[px, py], [px + cos(side) * reach * .28, py + sin(side) * reach * .28]]);
      }
      for (const [off, color, wide] of [[1, '#f00', 1], [0, '#000', 1.9]]) for (const path of paths) {
        front.strokeStyle = color; front.lineWidth = wide;
        front.beginPath();
        for (const [a, b] of path) front.lineTo(a + off, b + off);
        front.stroke();
      }
    }
  }

  // Every dot goes to the nearest of 34 points, most of them near the click.
  function shatter(x, y) {
    const from = front.getImageData(0, 0, w, h).data, [left, top, right, bottom] = bounds, wide = right - left, tall = bottom - top;
    const points = Array.from({ length: 34 }, (_, i) => {
      const turn = random() * 6.283, r = random() ** .8 * wide * .28;
      return i < 14 ? [x + cos(turn) * r, y + sin(turn) * r] : [left + random() * wide, top + random() * tall];
    });
    const owner = new Int8Array(w * h).fill(-1), boxes = points.map(() => [w, h, -1, -1]);
    for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) {
      if (!from[(j * w + i) * 4 + 3]) continue;
      let best = Infinity, n = 0;
      points.forEach(([a, b], k) => { const d = (i - a) ** 2 + (j - b) ** 2; if (d < best) { best = d; n = k; } });
      owner[j * w + i] = n;
      const b = boxes[n];
      boxes[n] = [min(b[0], i), min(b[1], j), max(b[2], i), max(b[3], j)];
    }
    pieces = boxes.flatMap(([a, b, c, d], n) => {
      if (c < a) return [];
      const g = sheet(c - a + 1, d - b + 1), picture = g.createImageData(c - a + 1, d - b + 1);
      for (let j = b; j <= d; j++) for (let i = a; i <= c; i++) {
        const at = j * w + i;
        if (owner[at] !== n) continue;
        // The edges towards the light shine.
        const edge = owner[at - 1] !== n || owner[at - w] !== n;
        picture.data.set([edge ? max(200, from[at * 4]) : from[at * 4], from[at * 4 + 1], 255, 255], ((j - b) * (c - a + 1) + i - a) * 4);
      }
      g.putImageData(picture, 0, 0);
      const homeX = (a + c + 1) / 2, homeY = (b + d + 1) / 2, dx = homeX - x, dy = homeY - y, far = hypot(dx, dy) + 8, push = (1.1 + random()) * w * .3 / (1 + far * .012);
      return [{
        canvas: g.canvas, homeX, homeY, x: homeX, y: homeY, turn: 0, flip: 0, flat: 1, resting: false,
        vx: dx / far * push + (random() - .5) * 30, vy: dy / far * push * .6 - 60 - random() * 90, vturn: (random() - .5) * 9, vflip: (random() - .5) * 8,
        lies: .35 + random() * .5, floor: h * .72 + random() * (h * .28 - 6),
      }];
    });
    if (!still.matches) return animate(fall);
    for (let i = 0; i < 240 && fall(1 / 60); i++);
    draw();
  }
  function fall(dt) {
    let moving = false;
    for (const p of pieces) {
      if (p.resting) continue;
      moving = true;
      p.vy += 420 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.turn += p.vturn * dt; p.flip += p.vflip * dt;
      p.flat = max(.18, abs(cos(p.flip)));
      if (p.x < 4 || p.x > w - 4) { p.vx *= -.5; p.x = min(w - 4, max(4, p.x)); }
      if (p.y > p.floor && p.vy > 0) {
        p.y = p.floor; p.vy *= -.32; p.vx *= .55; p.vturn *= .4; p.vflip *= .3;
        if (abs(p.vy) < 22) { p.resting = true; p.flat = p.lies; }
      }
    }
    return moving;
  }
  function mend() {
    const done = () => { pieces = null; dip = 0; front = sheet(w, h); front.drawImage(clean.canvas, 0, 0); draw(); };
    cancelAnimationFrame(frame);
    if (!pieces || still.matches) return done();
    const from = pieces.map(p => ({ ...p, turn: p.turn % 6.283 }));
    let time = 0;
    animate(dt => {
      time = min(1, time + dt / .55);
      const u = 1 - (1 - time) ** 3;
      pieces.forEach((p, i) => {
        const was = from[i];
        p.x = was.x + (p.homeX - was.x) * u; p.y = was.y + (p.homeY - was.y) * u;
        p.turn = was.turn * (1 - u); p.flat = was.flat + (1 - was.flat) * u;
      });
      return time < 1;
    }, done);
  }

  // The nearest dot of the cap, so that a crack never starts beside it.
  function onCap(x, y) {
    x = Math.round(x); y = Math.round(y);
    let best = Infinity, at = [x, y];
    for (let j = bounds[1]; j <= bounds[3]; j++) for (let i = bounds[0]; i <= bounds[2]; i++) {
      const d = (i - x) ** 2 + (j - y) ** 2;
      if (d < best && solid[(j * w + i) * 4 + 3]) { best = d; at = [i, j]; }
    }
    return at;
  }

  // What the section says about it.
  const says = $('push-says'), second = $('push-second'), repair = $('repair'), toast = $('toast'), asks = $('toast-says');
  const long = ms => ms < 1000 ? Math.round(ms) + ' ms' : (ms / 1000).toFixed(1) + ' s';
  const say = (stamp, text) => {
    const mark = document.createElement('b');
    mark.className = 'stamp'; mark.textContent = stamp;
    says.replaceChildren(mark, ' ' + text);
  };
  let times = [], broken = false, leaving = 0;

  function clearLabels() { lines.replaceChildren(); for (const label of art.querySelectorAll('.label')) label.remove(); }
  function label(x, y, text, left) {
    const wide = art.clientWidth, small = wide < 600, row = small ? 14 : art.clientHeight * .12, bend = small ? 18 : 50, inset = small ? 74 : 150;
    const end = left ? inset : wide - inset - 10, px = x * wide / w, py = y * wide / w;
    lines.insertAdjacentHTML('beforeend', `<path d="M${px} ${py}L${end + (left ? bend : -bend)} ${row}H${end}"/><circle cx="${px}" cy="${py}" r="4.500"/>`);
    const words = document.createElement('span');
    words.className = 'label'; words.textContent = text;
    words.style.top = row + 'px';
    if (left) words.style.right = wide - end + 6 + 'px'; else words.style.left = end + 6 + 'px';
    art.append(words);
  }
  // The clicks of the last second, to scale.
  function mark() {
    const now = times.at(-1), recent = times.filter(t => now - t < 1000), dots = recent.map(t => {
      const dot = document.createElement('i');
      dot.style.left = (t - recent[0]) / 10 + '%';
      return dot;
    });
    second.replaceChildren(second.firstElementChild, ...dots);
    second.firstElementChild.style.transform = `scaleX(${(now - recent[0]) / 1000})`;
  }

  hit.addEventListener('click', e => {
    if (broken) return;
    const box = hit.getBoundingClientRect(), [left, top, right, bottom] = bounds;
    // From the keyboard there is no spot, so pick one.
    const [u, v] = e.detail ? [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height] : [.35 + random() * .3, .4 + random() * .25];
    const [x, y] = onCap(left + u * (right - left), top + v * (bottom - top));
    const last = times.at(-1), count = times.push(e.timeStamp), took = e.timeStamp - times.at(-3);
    if (count === 1 || count > 2) clearLabels();
    mark();
    if (took < 1000) {
      broken = true;
      hit.setAttribute('aria-disabled', 'true');
      shatter(x, y);
      say('rage click', `3 clicks on pay in ${long(took)}.`);
      repair.classList.add('on');
      open();
      return;
    }
    cancelAnimationFrame(frame);
    crack(x, y);
    label(x, y, count === 1 ? 'click 1' : '+' + long(e.timeStamp - last), count % 2 === 1);
    says.textContent = count === 1 ? '1 click. nothing happened.' : count === 2 ? '2 clicks. still nothing.' : `3 clicks in ${long(took)}. too slow to count as rage.`;
    if (still.matches) return draw();
    dip = 3; draw();
    setTimeout(() => { if (!pieces && dip) { dip = 0; draw(); } }, 90);
  });

  function open() {
    clearTimeout(leaving);
    toast.classList.remove('done');
    toast.classList.add('on');
    asks.textContent = 'did something go wrong?';
  }
  function close() {
    clearTimeout(leaving);
    if (toast.contains(document.activeElement)) repair.focus({ preventScroll: true });
    toast.classList.remove('on');
  }
  $('toast-send').addEventListener('click', () => {
    repair.focus({ preventScroll: true });
    toast.classList.add('done');
    asks.textContent = 'issue sent. thank you.';
    say('issue sent', 'in your app, it would be on the dashboard now, with the replay.');
    leaving = setTimeout(close, 4000);
  });
  $('toast-close').addEventListener('click', close);
  addEventListener('keydown', e => { if (e.key === 'Escape' && toast.classList.contains('on')) close(); });
  function reset() {
    close();
    times = []; broken = false;
    hit.removeAttribute('aria-disabled');
    repair.classList.remove('on');
    says.textContent = '';
    second.replaceChildren(second.firstElementChild);
    second.firstElementChild.style.transform = '';
    clearLabels();
  }
  repair.addEventListener('click', () => { hit.focus({ preventScroll: true }); reset(); mend(); });

  // Drawn shortly before it is scrolled to. The question goes away with the section it is about.
  new IntersectionObserver(([entry], watch) => {
    if (!entry.isIntersecting) return;
    watch.disconnect();
    document.fonts.load('500 118px "OpenMono Cond"').catch(() => {}).then(async () => {
      await build();
      let wait = 0;
      new ResizeObserver(() => {
        clearTimeout(wait);
        wait = setTimeout(() => { if (Math.round(art.clientWidth / 2) !== w) build(); }, 150);
      }).observe(art);
    });
  }, { rootMargin: '800px' }).observe(view);
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) close(); }).observe(view);
})();
