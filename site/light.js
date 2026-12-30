// The light on the Pay button of rage.js, worked out in a worker so the page never waits for it. It gets a size in dots and the
// word on the cap, and answers with two pictures: what is under the cap, and the cap.
(function () {
  'use strict';
  const { hypot, abs, min, max, sin, cos } = Math;

  // The shapes, as the distance to them from a point. Below zero is inside.
  const METAL = 1, RED = 2, WORD = 3;
  let made = METAL;
  const nearest = (a, b, of) => b < a ? (made = of, b) : a;
  const disc = (x, y, z, radius, half, round) => {
    const a = hypot(x, z) - radius + round, b = abs(y) - half + round;
    return min(max(a, b), 0) + hypot(max(a, 0), max(b, 0)) - round;
  };
  const housing = (x, y, z) => min(disc(x, y, z, 1.68, .24, .09), hypot(hypot(x, z) - 1.3, y - .24) - .1);
  const cap = (x, y, z) => {
    const k = hypot(x / 1.16, (y - .26) / .86, z / 1.16), q = hypot(x / 1.3456, (y - .26) / .7396, z / 1.3456);
    return max(k * (k - 1) / (q || 1e-6), .26 - y);
  };
  const whole = (x, y, z) => { made = METAL; return nearest(housing(x, y, z), cap(x, y, z), RED); };
  // What is under the cap: a hole with a spring in it.
  const socket = (x, y, z) => {
    made = METAL;
    const coil = hypot(hypot(x, z) - .34, (y + 2.22) % .11 - .055) - .028;
    return min(max(housing(x, y, z), -disc(x, y - .3, z, 1.12, .44, .02)), max(coil, abs(y - .1) - .25));
  };
  const FLOOR = -.25, TILT = .86, LIGHT = [-.5, .72, .48];

  // How much light every dot gets. In the picture, red is the light, green says it is the red cap, blue that it is not the floor.
  function lit(w, h, shape, word) {
    const picture = new ImageData(w, h), scale = min(w / 4.7, h / 3.05), up = cos(TILT), away = sin(TILT);
    const shade = (x, y, z) => {
      let light = 1;
      for (let i = 0, t = .06; i < 16 && t < 3.2; i++) {
        const d = shape(x + LIGHT[0] * t, y + LIGHT[1] * t, z + LIGHT[2] * t);
        if (d < .004) return 0;
        light = min(light, 9 * d / t);
        t += max(.05, d);
      }
      return light;
    };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) light(i, j);
    return picture;

    function light(i, j) {
      const x = (i + .5 - w / 2) / scale, row = -(j + .5 - h * .53) / scale, y0 = up * row + away * 7, z0 = -away * row + up * 7;
      let t = 0, of = 0, y = 0, z = 0, bright = 0;
      for (let n = 0; n < 70 && t < 13; n++) {
        y = y0 - away * t; z = z0 - up * t;
        const d = shape(x, y, z);
        if (d < .004) { of = made; break; }
        t += d * .9;
      }
      if (of) {
        const e = .004, d = shape(x, y, z);
        let nx = shape(x + e, y, z) - d, ny = shape(x, y + e, z) - d, nz = shape(x, y, z + e) - d;
        const long = hypot(nx, ny, nz) || 1;
        nx /= long; ny /= long; nz /= long;
        const facing = max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) * shade(x + nx * .02, y + ny * .02, z + nz * .02);
        const hx = LIGHT[0], hy = LIGHT[1] + away, hz = LIGHT[2] + up;
        const shine = max(0, (nx * hx + ny * hy + nz * hz) / hypot(hx, hy, hz)) ** (of === RED ? 46 : 24) * (facing > 0 ? 1 : .2);
        if (of === RED && word(x, z)) of = WORD;
        bright = [0, .62, .72, 1][of] * (.1 + .9 * facing) + (of === RED ? .75 : .3) * shine + .16 * (1 - ny * away - nz * up) ** 3;
        if (of === WORD) bright = max(bright, .8);
      } else {
        const far = (y0 - FLOOR) / away, fz = z0 - up * far, fade = 1 - hypot(x / 2.3, fz / 2.1);
        if (fade > 0) bright = .2 * fade * (.12 + .88 * shade(x, FLOOR + .01, fz));
      }
      picture.data.set([min(1, max(0, bright)) * 255, of === RED ? 255 : 0, of ? 255 : 0, of || bright > .004 ? 255 : 0], (j * w + i) * 4);
    }
  }

  // The cap alone: on every row, what lies between the first and the last red dot.
  function capOf(picture) {
    const { width: w, height: h, data: d } = picture;
    for (let j = 0; j < h; j++) {
      let from = w, to = -1;
      for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 1]) { from = min(from, i); to = i; }
      for (let i = 0; i < w; i++) if (i < from || i > to) d[(j * w + i) * 4 + 3] = 0;
    }
    return picture;
  }

  onmessage = ({ data: [w, h, print] }) => {
    const word = (x, z) => {
      const u = Math.floor((x + .8) * 160), v = Math.floor((z + .42) * 152.4);
      return u >= 0 && v >= 0 && u < 256 && v < 128 && print[(v * 256 + u) * 4 + 3] > 110;
    };
    postMessage([lit(w, h, socket, () => false), capOf(lit(w, h, whole, word))]);
  };
})();
