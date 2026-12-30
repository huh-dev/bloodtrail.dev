// The front page's drawer: the folder `fileStorage` keeps, with a file folder for every visit. Flat sides in perspective,
// drawn as greys and then shown as dots, like the Pay button. The visits are made up. Nothing is sent.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const art = $('drawer'), screen = art.querySelector('canvas'), lines = art.querySelector('svg'), hit = $('pull'), says = $('drawer-says'), hint = $('drawer-hint');
  const { min, max, sin, cos, abs, exp, round } = Math;

  // When each visit was, nearest first, and what went wrong in it.
  const VISITS = [['14:22'], ['14:09', 'error', 'uncaught error on pay now.'], ['13:51'], ['13:40'], ['13:12', 'rage click', '3 clicks on pay.'], ['12:58'], ['12:31'], ['12:04']];
  // How far out the drawer is, from 0 to 1. Shut is still a little open, so that it looks like one.
  const SHUT = .16, OPEN = 1;
  let out = SHUT, goal = SHUT, on = -1;
  const lift = VISITS.map(() => 0);

  const picture = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  let w = 0, h = 0, frame = 0, before = 0, shapes = [], tabs = [], plate = [];

  // From a place in the room to a dot: x goes right, y up and z out of the cabinet.
  const YAW = .56, PITCH = .56, FAR = 11;
  function at(x, y, z) {
    const scale = w < 300 ? w / 5.6 : min(w / 6.3, h / 4.25), side = x * cos(YAW) - z * sin(YAW), near = x * sin(YAW) + z * cos(YAW);
    const k = FAR / (FAR - near * cos(PITCH) - y * sin(PITCH)) * scale;
    return [w * .53 + side * k, h * .57 - (y * cos(PITCH) - near * sin(PITCH)) * k];
  }
  // In the greys, red is the light and green says that it is red ink.
  const ink = (light, red) => `rgb(${round(light * 255)} ${red ? 255 : 0} 0)`;
  function trace(points) { picture.beginPath(); for (const p of points) picture.lineTo(...p); picture.closePath(); }
  function edge(wide) { picture.strokeStyle = ink(0); picture.lineWidth = wide; picture.lineJoin = 'round'; picture.stroke(); }
  // One side of a thing. The light goes from `a` at its first edge to `b` at the one across.
  function side(corners, a, b, red) {
    const [p, q, r, s] = corners.map(corner => at(...corner)), light = picture.createLinearGradient((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (r[0] + s[0]) / 2, (r[1] + s[1]) / 2);
    light.addColorStop(0, ink(a, red)); light.addColorStop(1, ink(b, red));
    trace([p, q, r, s]); picture.fillStyle = light; picture.fill(); edge(1.2);
  }

  const WIDE = 1.5, HIGH = 1.5, DEEP = 2.1;
  function floor() {
    const [x, y] = at(.1, 0, -.1), light = picture.createRadialGradient(0, 0, 0, 0, 0, w * .44);
    light.addColorStop(0, ink(.22)); light.addColorStop(1, ink(0));
    picture.save();
    picture.translate(x, y); picture.scale(1, h * .34 / (w * .44));
    picture.fillStyle = light; picture.beginPath(); picture.arc(0, 0, w * .44, 0, 7); picture.fill();
    picture.restore();
  }
  function cabinet() {
    side([[-WIDE, HIGH, -DEEP], [WIDE, HIGH, -DEEP], [WIDE, HIGH, 0], [-WIDE, HIGH, 0]], .5, .95);
    side([[WIDE, HIGH, 0], [WIDE, 0, 0], [WIDE, 0, -DEEP], [WIDE, HIGH, -DEEP]], .3, .12);
    side([[-WIDE, HIGH, 0], [WIDE, HIGH, 0], [WIDE, 0, 0], [-WIDE, 0, 0]], .62, .4);
    side([[-1.36, 1.34, 0], [1.36, 1.34, 0], [1.36, .14, 0], [-1.36, .14, 0]], 0, .06);
  }
  // A file folder. The tabs take turns along the top.
  function folder(i, z) {
    const red = VISITS[i].length > 1, top = 1 + lift[i], left = -1.08 + i % 4 * .58;
    const shape = [[-1.16, top], [left, top], [left + .05, top + .17], [left + .46, top + .17], [left + .51, top], [1.16, top], [1.16, .2], [-1.16, .2]].map(([x, y]) => at(x, y, z));
    const light = picture.createLinearGradient(...at(0, top + .17, z), ...at(0, .2, z));
    light.addColorStop(0, ink(red ? .84 : i === on ? 1 : .92, red)); light.addColorStop(.75, ink(red ? .3 : .2, red));
    trace(shape); picture.fillStyle = light; picture.fill(); edge(1.3);
    shapes.unshift([i, shape]);
    tabs[i] = at(left + .255, top + .1, z);
  }
  // From the far side to the near one, so that each part covers what is behind it.
  function drawer() {
    const z = out * DEEP, front = z + .13;
    side([[-1.28, .2, 0], [1.28, .2, 0], [1.28, .2, z], [-1.28, .2, z]], .02, .12);
    side([[-1.28, .86, 0], [-1.28, .86, z], [-1.28, .2, z], [-1.28, .2, 0]], .34, .1);
    shapes = []; tabs = [];
    for (let i = VISITS.length - 1; i >= 0; i--) {
      const place = z - .24 - i * .235;
      if (place > .03) folder(i, place);
    }
    side([[1.28, .86, z], [1.28, .2, z], [1.28, .2, 0], [1.28, .86, 0]], .5, .16);
    side([[-1.36, 1.34, z], [1.36, 1.34, z], [1.36, 1.34, front], [-1.36, 1.34, front]], .9, 1);
    side([[1.36, 1.34, front], [1.36, .14, front], [1.36, .14, z], [1.36, 1.34, z]], .34, .2);
    side([[-1.36, 1.34, front], [1.36, 1.34, front], [1.36, .14, front], [-1.36, .14, front]], .98, .62);
    plate = [[-1.36, 1.34, front], [1.36, 1.34, front], [1.36, .14, front], [-1.36, .14, front]].map(corner => at(...corner));
    // The name of the folder, and a handle.
    side([[-.62, 1.16, front], [.62, 1.16, front], [.62, .74, front], [-.62, .74, front]], .72, .62, true);
    const a = at(-.62, 1.16, front), b = at(.62, 1.16, front), c = at(-.62, .74, front);
    picture.save();
    picture.setTransform((b[0] - a[0]) / 124, (b[1] - a[1]) / 124, (c[0] - a[0]) / 42, (c[1] - a[1]) / 42, ...a);
    picture.font = '500 38px "OpenMono Cond", monospace'; picture.textAlign = 'center'; picture.textBaseline = 'middle';
    picture.fillStyle = ink(1, true); picture.fillText('DATA/', 62, 21);
    picture.restore();
    side([[-.4, .52, front + .14], [.4, .52, front + .14], [.4, .38, front + .14], [-.4, .38, front + .14]], .3, .05);
    side([[-.4, .52, front], [.4, .52, front], [.4, .52, front + .14], [-.4, .52, front + .14]], .5, .8);
  }

  // Shades become dots by this pattern of 8 by 8.
  const PATTERN = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map(n => (n + .5) / 64);
  const BONE = [239, 233, 221], BLOOD = [220, 31, 58], DARK = [78, 14, 26], GROUND = [10, 10, 10];
  function print() {
    const dots = picture.getImageData(0, 0, w, h), d = dots.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const n = (j * w + i) * 4;
      if (d[n + 3] < 128) { d[n + 3] = 0; continue; }
      const light = d[n] / 255, limit = PATTERN[(j & 7) * 8 + (i & 7)];
      const [r, g, b] = d[n + 1] > 127 ? light > .86 + .14 * limit ? BONE : light > .8 * limit ? BLOOD : DARK : light > limit ? BONE : GROUND;
      d[n] = r; d[n + 1] = g; d[n + 2] = b; d[n + 3] = 255;
    }
    screen.getContext('2d').putImageData(dots, 0, 0);
  }
  // A line from the visit that is picked to when it was.
  function label() {
    art.querySelector('.label')?.remove();
    lines.replaceChildren();
    const tab = out > .5 && tabs[on];
    if (!tab) return;
    const wide = art.clientWidth, high = art.clientHeight, small = wide < 600, x = tab[0] * wide / w, y = tab[1] * high / h;
    const end = wide - (small ? 118 : 190), row = small ? 14 : high * .06;
    lines.setAttribute('viewBox', `0 0 ${wide} ${high}`);
    lines.innerHTML = `<path d="M${x} ${y}L${end - (small ? 16 : 50)} ${row}H${end}"/><circle cx="${x}" cy="${y}" r="4.5"/>`;
    const words = document.createElement('span');
    words.className = 'label'; words.textContent = `visit, ${VISITS[on][0]}`;
    words.style.top = row + 'px'; words.style.left = end + 6 + 'px';
    art.append(words);
  }

  function draw(now) {
    frame = 0;
    const wide = round(art.clientWidth / 2), high = round(art.clientHeight / 2), dt = min(.034, max(0, now - before) / 1000);
    if (!wide || !high) return;
    if (wide !== w || high !== h) { w = screen.width = picture.canvas.width = wide; h = screen.height = picture.canvas.height = high; }
    before = now;
    let moving = false;
    const towards = (from, to, speed) => {
      if (still.matches || abs(to - from) < .004) return to;
      moving = true;
      return from + (to - from) * (1 - exp(-dt * speed));
    };
    out = towards(out, goal, 9);
    VISITS.forEach((_, i) => { lift[i] = towards(lift[i], i === on ? .34 : 0, 14); });
    picture.clearRect(0, 0, w, h);
    floor(); cabinet(); drawer(); print(); label();
    if (moving) frame = requestAnimationFrame(draw);
  }
  function show() {
    if (frame) return;
    before = performance.now();
    frame = requestAnimationFrame(draw);
  }

  function pick(i) {
    if (i === on) return;
    on = i;
    const [, stamp, wrong] = VISITS[i];
    if (stamp) {
      const mark = document.createElement('b');
      mark.className = 'stamp'; mark.textContent = stamp;
      says.replaceChildren(mark, ` ${wrong} its .json says so, its .ndjson is the replay.`);
    } else says.textContent = 'nothing broke. its .json is about the visit, its .ndjson is the replay.';
    show();
  }
  function slide(to) {
    goal = to; on = -1;
    const open = to === OPEN;
    hit.setAttribute('aria-expanded', open);
    hint.textContent = open ? 'pick a visit.' : 'pull it open.';
    says.textContent = open ? 'open. every folder is a visit. something went wrong in the red ones.' : 'closed.';
    show();
  }
  function covers(shape, e) {
    const box = art.getBoundingClientRect(), x = (e.clientX - box.left) * w / box.width, y = (e.clientY - box.top) * h / box.height;
    return shape.reduce((is, [ax, ay], n) => {
      const [bx, by] = shape.at(n - 1);
      return (ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !is : is;
    }, false);
  }
  // The visit under the pointer, the nearest first. The front of the drawer hides what is behind it.
  const under = e => covers(plate, e) ? -1 : shapes.find(([, shape]) => covers(shape, e))?.[0] ?? -1;

  // Pull it, or just click it.
  let grip = null, pulled = false;
  const release = () => {
    grip = null;
    if (pulled) slide(goal > (SHUT + OPEN) / 2 ? OPEN : SHUT);
  };
  hit.addEventListener('pointerdown', e => {
    pulled = false;
    if (e.button) return;
    grip = { x: e.clientX, y: e.clientY, goal };
    hit.setPointerCapture(e.pointerId);
  });
  hit.addEventListener('pointermove', e => {
    if (!grip) return;
    // Out of the cabinet is down and to the left.
    const way = ((e.clientY - grip.y) - (e.clientX - grip.x) * .6) / (art.clientWidth * .28);
    if (!pulled && abs(way) < .04) return;
    pulled = true;
    goal = min(OPEN, max(SHUT, grip.goal + way));
    show();
  });
  hit.addEventListener('pointerup', release);
  hit.addEventListener('pointercancel', release);
  hit.addEventListener('click', e => {
    // The end of a pull is a click too.
    if (pulled) { pulled = false; return; }
    if (goal !== OPEN) return slide(OPEN);
    // Its front shuts it, and so does the keyboard. A click beside a visit does nothing.
    if (!e.detail || covers(plate, e)) return slide(SHUT);
    const i = under(e);
    if (i >= 0) pick(i);
  });
  hit.addEventListener('keydown', e => {
    pulled = false;
    if (e.key === 'Escape' && goal === OPEN) return slide(SHUT);
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    if (goal !== OPEN) slide(OPEN);
    pick(on < 0 ? step > 0 ? 0 : VISITS.length - 1 : (on + step + VISITS.length) % VISITS.length);
  });

  // The code below the drawer, one file at a time. Its folder is the drawer, so picking that pulls it open.
  const files = [...$('tree').querySelectorAll('button')];
  for (const file of files) file.addEventListener('click', () => {
    for (const other of files) {
      other.setAttribute('aria-pressed', other === file);
      $(other.getAttribute('aria-controls')).classList.toggle('on', other === file);
    }
    if (file.getAttribute('aria-controls') === 'file-data' && goal !== OPEN) slide(OPEN);
  });

  still.addEventListener('change', show);
  // The name on the front needs its letters first.
  const start = () => new ResizeObserver(show).observe(art);
  document.fonts.load('500 38px "OpenMono Cond"').then(start, start);
})();
