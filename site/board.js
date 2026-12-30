// The about page's cards: draws the red thread between them, and lets you move them. Where they hang is in pages.css,
// so without this they hang there all the same. Nothing is kept or sent.
(function () {
  'use strict';
  const board = document.getElementById('board'), lines = board.querySelector('svg'), undo = document.getElementById('board-undo');
  const cards = [...board.querySelectorAll('.card')], still = matchMedia('(prefers-reduced-motion: reduce)'), narrow = matchMedia('(max-width: 1000px)');
  const { min, max, abs, exp, hypot } = Math;
  // Which cards hang together, by their class. On a narrow window each one hangs from the one above it.
  const TIES = [['error', 'photo'], ['error', 'typed'], ['error', 'own'], ['photo', 'own'], ['own', 'days'], ['own', 'consent'], ['typed', 'none'], ['consent', 'made'], ['none', 'made']];
  const PIN = 15, STEP = 20;

  // How far each card is from its place, and how far to the side each thread swings.
  const moved = new Map(cards.map(card => [card, [0, 0]]));
  let threads = [], frame = 0, before = 0, top = 1;

  function pin(card) {
    const [x, y] = moved.get(card);
    return [card.offsetLeft + card.offsetWidth / 2 + x, card.offsetTop + PIN + y];
  }
  function draw() {
    for (const { path, from, to, swing } of threads) {
      const [ax, ay] = pin(from), [bx, by] = pin(to);
      path.setAttribute('d', `M${ax} ${ay}Q${(ax + bx) / 2 + swing} ${(ay + by) / 2 + 18 + hypot(bx - ax, by - ay) * .07} ${bx} ${by}`);
    }
  }
  function step(now) {
    frame = 0;
    const dt = min(.034, max(0, now - before) / 1000);
    before = now;
    let moving = false;
    for (const thread of threads) {
      if (still.matches) thread.swing = thread.speed = 0;
      thread.speed = (thread.speed - 90 * thread.swing * dt) * exp(-5 * dt);
      thread.swing += thread.speed * dt;
      if (abs(thread.swing) + abs(thread.speed) > .5) moving = true; else thread.swing = thread.speed = 0;
    }
    draw();
    if (moving) frame = requestAnimationFrame(step);
  }
  function show() {
    if (frame) return;
    before = performance.now();
    frame = requestAnimationFrame(step);
  }

  // Never further than a little past the edge of the board, so a card cannot get lost.
  function put(card, x, y) {
    const { offsetLeft: left, offsetTop: down, offsetWidth: wide, offsetHeight: high } = card, [was] = moved.get(card);
    x = min(board.clientWidth - wide - left + 12, max(-left - 12, x));
    y = min(max(0, board.clientHeight - high - down), max(-down, y));
    moved.set(card, [x, y]);
    card.style.setProperty('--dx', x + 'px');
    card.style.setProperty('--dy', y + 'px');
    if (!still.matches) for (const thread of threads) if (thread.from === card || thread.to === card) thread.speed = min(500, max(-500, thread.speed - (x - was) * 9));
    undo.hidden = ![...moved.values()].some(([a, b]) => a || b);
    show();
  }
  const lift = card => { card.style.zIndex = ++top; };
  function home() {
    for (const card of cards) { put(card, 0, 0); card.style.zIndex = ''; }
    top = 1;
  }

  function hang() {
    const loose = !narrow.matches, one = name => cards.find(card => card.classList.contains(name));
    board.classList.toggle('loose', loose);
    const ties = loose ? TIES.map(pair => pair.map(one)) : cards.slice(1).map((card, i) => [cards[i], card]);
    threads = ties.map(([from, to]) => ({ from, to, swing: 0, speed: 0, path: document.createElementNS('http://www.w3.org/2000/svg', 'path') }));
    lines.replaceChildren(...threads.map(thread => thread.path));
    for (const card of cards) {
      if (loose) { card.tabIndex = 0; card.setAttribute('aria-describedby', 'board-keys'); } else { card.removeAttribute('tabindex'); card.removeAttribute('aria-describedby'); }
    }
    home();
  }

  for (const card of cards) {
    let grip = null;
    card.addEventListener('pointerdown', e => {
      if (narrow.matches || e.button || e.target.closest('a')) return;
      const [x, y] = moved.get(card);
      grip = { x: e.clientX - x, y: e.clientY - y };
      card.setPointerCapture(e.pointerId);
      card.classList.add('held');
      lift(card);
    });
    card.addEventListener('pointermove', e => { if (grip) put(card, e.clientX - grip.x, e.clientY - grip.y); });
    const release = () => { grip = null; card.classList.remove('held'); };
    card.addEventListener('pointerup', release);
    card.addEventListener('pointercancel', release);
    card.addEventListener('keydown', e => {
      const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      // The arrows still scroll the page from a link in a card, and with a key held down that means something else.
      if (!way || narrow.matches || e.target !== card || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const [x, y] = moved.get(card);
      lift(card);
      put(card, x + way[0] * STEP, y + way[1] * STEP);
    });
  }
  undo.addEventListener('click', () => {
    home();
    // The button is gone now, so the keyboard goes on from the board.
    cards[0].focus({ preventScroll: true });
  });

  narrow.addEventListener('change', hang);
  hang();
  // The cards change size with the window and when the letters come. One that was moved stays on the board.
  const sizes = new ResizeObserver(() => { for (const card of cards) { const [x, y] = moved.get(card); if (x || y) put(card, x, y); } show(); });
  for (const each of [board, ...cards]) sizes.observe(each);
})();
