// The name at the foot of every page, in the dots of break.js. It goes with the same visit as the picture at the top of the
// front page: the blood follows the visit from left to right, and the errors at the end let all of it run. It plays once
// when it comes into view, and stays as it ends. Nobody steers it. Drawn here.
(function () {
  'use strict';
  const art = document.getElementById('bleed'), pic = art.querySelector('.pic'), screen = pic.firstElementChild, output = screen.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const { min, max, abs, sin, exp, sqrt, round, floor, PI } = Math;
  const clamp = v => min(1, max(0, v));
  // The same number for the same n, so the name bleeds the same way every time.
  const chance = n => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - floor(x); };
  const sheet = (w, h) => {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    return canvas.getContext('2d', { willReadFrequently: true });
  };

  // The seconds at which the page breaks, the same as in break.js.
  const END = 22;
  const BREAKS = [[17, .035], [19.5, .07], [19.9, .16], [20.3, .735]];
  const broken = t => BREAKS.reduce((sum, [at, much]) => t > at ? sum + much * (1 - exp((at - t) * 2.6)) : sum, 0);
  // How far the blood has come, where 1 is the end of the name. It keeps step with the visit until the page breaks.
  const reach = t => t / END + .5 * broken(t);

  // How light it is goes in the red channel. Green says it is red ink.
  const tone = (light, red) => `rgb(${round(light * 255)}, ${red ? 255 : 0}, 0)`;
  const MARK = new Path2D('M15.42 40.94A6 6 0 0 1 17.1 45.1V53.9A3.1 3.1 0 0 0 23.3 53.9V49.5A2.4 2.4 0 0 1 28.1 49.5V66.1A3.9 3.9 0 0 0 35.9 66.1V49.5A2.4 2.4 0 0 1 40.7 49.5V59.9A3.1 3.1 0 0 0 46.9 59.9V45.1A6 6 0 0 1 48.58 40.94A23 23 0 1 0 15.42 40.94ZM22.2 13.8Q22.2 11.2 24.46 12.48L44.32 23.72Q46.58 25 44.32 26.28L24.46 37.52Q22.2 38.8 22.2 36.2Z');

  // The name as it is, and soaked. cap is how high a letter is, ground where the floor is.
  let W = 0, H = 0, cap = 0, ground = 0, scene, floorLight, clean, soaked, drops = [];
  function setName() {
    cap = W * .1622; ground = round(cap * 1.68);
    const name = sheet(W, H), size = cap * 1.42 / 68;
    name.fillStyle = '#fff';
    name.setTransform(size, 0, 0, size, -9 * size, -2 * size); name.fill(MARK, 'evenodd');
    name.setTransform(1, 0, 0, 1, 0, 0);
    const mark = cap * 1.06;
    name.font = `400 ${cap / .86}px Anton, Impact, sans-serif`; name.textBaseline = 'alphabetic';
    // As wide as there is room for, whichever font it is.
    const wide = (W - cap * 1.1606) / name.measureText('BLOODTRAIL').width;
    name.setTransform(min(1.03, wide), 0, 0, 1, cap * 1.1606, 0); name.fillText('BLOODTRAIL', 0, cap);
    name.setTransform(1, 0, 0, 1, 0, 0);
    const print = (from, to, red) => {
      const copy = sheet(W, H);
      copy.drawImage(name.canvas, 0, 0);
      copy.globalCompositeOperation = 'source-in';
      // Every letter has the light from the same side, so the shade runs down and a little across.
      const down = copy.createLinearGradient(0, 0, cap * .12, cap * (red ? 1.42 : 1));
      down.addColorStop(0, tone(from, red)); down.addColorStop(.45, tone(from + (to - from) * .2, red)); down.addColorStop(1, tone(to, red));
      copy.fillStyle = down; copy.fillRect(0, 0, W, H);
      copy.globalCompositeOperation = 'source-over';
      return copy;
    };
    clean = print(1, .62); soaked = print(.88, .6, true);
    // The mark has its blood from the start.
    clean.clearRect(0, 0, mark, H); clean.drawImage(soaked.canvas, 0, 0, mark, H, 0, 0, mark, H);

    // Light on the floor.
    floorLight = sheet(W, H);
    floorLight.setTransform(W * .5, 0, 0, cap * .24, W * .5, ground);
    const glow = floorLight.createRadialGradient(0, 0, 0, 0, 0, 1);
    glow.addColorStop(0, tone(.24)); glow.addColorStop(1, tone(0));
    floorLight.fillStyle = glow; floorLight.fillRect(-1, -1, 2, 2);

    // Where the ink ends below every x, and the drops that hang there.
    const { data } = name.getImageData(0, 0, W, H), foot = [];
    for (let x = 0; x < W; x++) { let y = H - 1; while (y >= 0 && data[(y * W + x) * 4 + 3] < 128) y--; foot.push(y + 1); }
    const level = (x, y, by) => abs((foot[round(x)] ?? -99) - y) <= by;
    drops = [];
    for (let n = 0, x = cap * .1; x < W; x += cap * (.075 + chance(n + 40) * .085), n++) {
      const y = foot[round(x)], r = max(1.2, cap * (.017 + chance(n) * .026));
      if (!y || !level(x - r - 1, y, cap * .04) || !level(x + r + 1, y, cap * .04)) continue;
      const falls = chance(n + 90) < .36;
      drops.push({
        x, y, r, falls, to: falls ? ground : min(ground - cap * .1, y + cap * (.14 + chance(n + 7) ** 1.5 * .5)),
        late: chance(n + 21) * .03, slow: .035 + chance(n + 60) * .05,
        left: level(x - r * 2.4, y, 2) ? r * 2.4 : r, right: level(x + r * 2.4, y, 2) ? r * 2.4 : r,
      });
    }
  }

  function drawScene(t) {
    const far = reach(t);
    scene.clearRect(0, 0, W, H);
    scene.drawImage(floorLight.canvas, 0, 0);

    // What has come down lies on the floor. It spreads the longer it runs.
    const pools = [];
    for (const d of drops) {
      const age = far - d.x / W - d.late;
      d.now = age <= 0 ? 0 : d.y + (d.to - d.y) * (1 - exp(-age / d.slow)) * (d.falls ? 1.06 : 1);
      if (d.falls && d.now >= d.to) pools.push([d.x, 1 - exp(-(age - d.slow * 2.87) / .16), d.r]);
    }
    if (pools.length) {
      // Nothing runs out of the picture.
      const deep = x => cap * .15 * sqrt(clamp(min(x, W - x) / (cap * .7))) * (1 - exp(-1.6 * sqrt(pools.reduce((sum, [at, much, r]) => {
        const wide = cap * (.08 + much * .95) * (.7 + r / cap * 9), u = (x - at) / wide;
        return abs(u) < 1 ? sum + (1 - u * u) ** 2 * (.15 + much * .85) : sum;
      }, 0))));
      const shade = scene.createLinearGradient(0, ground - cap * .1, 0, ground + cap * .14);
      shade.addColorStop(0, tone(.34, true)); shade.addColorStop(1, tone(.8, true));
      scene.fillStyle = shade;
      for (let x = 0; x < W; x++) { const h = deep(x); if (h > .5) scene.fillRect(x, round(ground - h * .7), 1, max(1, round(h * 1.7))); }
    }

    // The letters, and the same letters soaked as far as the blood has come. Its edge is not straight.
    scene.drawImage(clean.canvas, 0, 0);
    if (far > 0) {
      scene.save();
      scene.beginPath(); scene.moveTo(0, 0);
      for (let y = 0; y <= H; y += 2) scene.lineTo(far * W + (sin(y / cap * 9) * .035 + sin(y / cap * 23 + 2) * .015) * cap * clamp(far * 8), y);
      scene.lineTo(0, H); scene.clip();
      scene.drawImage(soaked.canvas, 0, 0);
      scene.restore();
    }
    for (const d of drops) {
      const long = d.now - d.y;
      if (long < 1) continue;
      const thin = d.r * .82, tip = d.r * 1.12, neck = d.y + min(d.r * 2.8, long * .7), end = max(d.y, min(d.now, ground) - tip);
      const light = scene.createLinearGradient(d.x - tip, 0, d.x + tip, 0);
      light.addColorStop(0, tone(.8, true)); light.addColorStop(.6, tone(.8, true)); light.addColorStop(1, tone(.42, true));
      scene.fillStyle = light;
      scene.beginPath();
      scene.moveTo(d.x - d.left, d.y - 1); scene.quadraticCurveTo(d.x - thin, d.y, d.x - thin, neck);
      scene.lineTo(d.x - tip, end); scene.arc(d.x, end, tip, PI, 0, true);
      scene.lineTo(d.x + thin, neck); scene.quadraticCurveTo(d.x + thin, d.y, d.x + d.right, d.y - 1);
      scene.fill();
    }
  }

  // Shades become dots by a pattern of 8 by 8.
  const PATTERN = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21].map(n => (n + .5) / 64);
  const ink = (r, g, b) => (255 << 24 | b << 16 | g << 8 | r) >>> 0;
  const BONE = ink(239, 233, 221), BLOOD = ink(220, 31, 58), DEEP = ink(78, 14, 26), BLACK = ink(10, 10, 10);
  // The dot for every light, at every place in the pattern, first in bone and then in red. Looked up, since every frame has 100,000 or more.
  const DOTS = new Uint32Array(2 * 64 * 256);
  PATTERN.forEach((limit, at) => {
    for (let light = 0; light < 256; light++) {
      DOTS[at << 8 | light] = light / 255 > limit ? BONE : BLACK;
      DOTS[1 << 14 | at << 8 | light] = light / 255 > .8 * limit ? BLOOD : DEEP;
    }
  });
  function print() {
    const image = scene.getImageData(0, 0, W, H), dots = new Uint32Array(image.data.buffer);
    for (let y = 0, n = 0; y < H; y++) for (let x = 0; x < W; x++, n++) {
      const dot = dots[n]; // Alpha, blue, green and red, from the top.
      dots[n] = dot >>> 31 ? DOTS[((dot >>> 8 & 255) > 100 ? 1 << 14 : 0) | ((y & 7) << 3 | x & 7) << 8 | dot & 255] : 0;
    }
    output.putImageData(image, 0, 0);
  }

  // Without motion it is the picture at the end. Before second 4 the blood is still behind the mark, and nothing would move.
  let time = still.matches ? END : 4, seen = false, frame = 0, before = 0;
  function show() {
    if (!W) return;
    drawScene(time); print();
  }
  function tick(stamp) {
    time = min(END, time + min(.04, max(0, stamp - before) / 1000) * 4.5);
    before = stamp;
    show();
    frame = seen && time < END ? requestAnimationFrame(tick) : 0;
  }
  const run = () => { if (!frame && seen && time < END) { before = performance.now(); frame = requestAnimationFrame(tick); } };
  still.addEventListener('change', () => { if (still.matches) { time = END; show(); } });
  // It starts as soon as the top of it shows.
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; run(); }, { threshold: .05 }).observe(art);
  // The name is drawn with this font. Without it, it is still the name.
  const start = () => {
    // One dot is two pixels wide, or one on a phone.
    new ResizeObserver(() => {
      const dot = innerWidth < 700 ? 1 : 2, w = round(pic.clientWidth / dot), h = round(pic.clientHeight / dot);
      if (!w || !h || (w === W && h === H)) return;
      W = screen.width = w; H = screen.height = h; scene = sheet(w, h);
      setName(); show();
    }).observe(pic);
  };
  document.fonts.load('400 100px Anton').then(start, start);
})();
