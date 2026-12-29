// The public front page: a drawn replay of a visit to the demo shop, and three small things to try.
// Nothing here is recorded or sent.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

  // The steps are what the recorder writes down for this visit to examples/node, worded as in the dashboard.
  const WORDS = { page: 'opened ', click: 'clicked ', rage: 'kept clicking ', fill: 'filled in ', error: 'error: ' };
  const TONE = { error: 'red', rage: 'amber' };
  const BUG = "Uncaught TypeError: Cannot read properties of undefined (reading 'charge') (checkout:32)";
  const TOTAL = 23, CHECKOUT = 5, OPEN_AT = 17.05;
  const steps = [
    [0, 'page', '/'], [2.5, 'click', 'Add Ethiopia'], [4.5, 'click', 'Go to checkout'],
    [CHECKOUT, 'page', '/checkout'], [6.5, 'click', 'Name'], [9, 'fill', 'Name'], [12, 'fill', 'Email'], [15.5, 'fill', 'Card number'],
    [17, 'click', 'Pay now'], [17, 'error', BUG], [19.5, 'click', 'Pay now'], [19.5, 'error', BUG],
    [19.9, 'click', 'Pay now'], [19.9, 'error', BUG], [20.3, 'click', 'Pay now'], [20.3, 'rage', 'Pay now'], [20.3, 'error', BUG],
  ].map(([at, kind, text]) => ({ at, kind, text }));
  const clicks = steps.filter(s => s.kind === 'click');
  // Field, first and last keystroke, length.
  const typing = [['Name', 6.8, 8.8, 11], ['Email', 9.5, 11.8, 17], ['Card number', 12.5, 15.3, 16]];
  // Where the pointer is: a place on the page, or the thing it rests on.
  const path = [[0, [560, 90]], [2.2, 'Add Ethiopia'], [2.8, 'Add Ethiopia'], [4.2, 'Go to checkout'], [5.2, 'Go to checkout'], [6.3, 'Name'], [9.2, 'Name'], [9.9, [470, 250]], [15.6, [470, 300]], [16.7, 'Pay now'], [21, 'Pay now'], [TOTAL, [560, 350]]];

  const top = right => `<div class="top"><span class="name">Demo shop</span><u>${right}</u></div>`;
  const goods = [['House blend', 'Chocolate and hazelnut', '€9.00', 'Add house blend'], ['Ethiopia', 'Light roast, citrus', '€12.50', 'Add Ethiopia'], ['Decaf', 'Mild, for the evening', '€10.00', 'Add decaf']];
  const shopPage = basket => top(`Basket (${basket})`) + '<div class="title">Coffee beans</div>' +
    goods.map(([name, taste, price, add]) => `<div class="good"><div><b>${name}</b><small>${taste}</small></div><span>${price}</span><span class="btn" data-is="${add}">${add}</span></div>`).join('') +
    '<div class="end"><span class="btn main" data-is="Go to checkout">Go to checkout</span></div>';
  const checkoutPage = typed => top('Back to the shop') + '<div class="title">Checkout</div><div class="form"><div>To pay: <b>€12.50</b></div>' +
    typing.map(([name], i) => `<div class="field">${name}<span class="input" data-is="${name}">${'*'.repeat(typed[i])}</span></div>`).join('') +
    '<span class="btn main" data-is="Pay now">Pay now</span></div>';

  const shop = $('shop'), places = {};
  function measure(html) {
    shop.innerHTML = html;
    for (const el of shop.querySelectorAll('[data-is]')) {
      const wide = el.classList.contains('input');
      let x = el.offsetWidth * (wide ? .35 : .62), y = el.offsetHeight * .62;
      for (let at = el; at !== shop; at = at.offsetParent) { x += at.offsetLeft; y += at.offsetTop; }
      places[el.dataset.is] = [x, y];
    }
  }
  measure(shopPage(0)); measure(checkoutPage([0, 0, 0]));
  shop.innerHTML = '<div></div><svg class="pointer" viewBox="0 0 22 22"><path d="M2 1.500 18 11l-7.200 1.400L7.300 19z"/></svg><div class="ring"></div>';
  const [page, pointer, ring] = shop.children;
  let drawn = '';

  function draw(t) {
    const typed = typing.map(([, from, to, n]) => Math.round(n * Math.min(1, Math.max(0, (t - from) / (to - from)))));
    const html = t < CHECKOUT ? shopPage(t >= 2.5 ? 1 : 0) : checkoutPage(typed);
    if (html !== drawn) page.innerHTML = drawn = html;
    const last = clicks.findLast(c => c.at <= t), since = last ? t - last.at : 9;
    const field = t < 6.5 || t >= 17 ? '' : t < 9 ? 'Name' : t < 12 ? 'Email' : 'Card number';
    for (const el of page.querySelectorAll('[data-is]')) {
      el.classList.toggle('down', el.classList.contains('btn') && since < .14 && el.dataset.is === last.text);
      el.classList.toggle('on', el.dataset.is === field);
    }
    const i = Math.max(0, path.findLastIndex(p => p[0] <= t)), [from, a] = path[i], [to, b] = path[Math.min(i + 1, path.length - 1)];
    const u = to > from ? (t - from) / (to - from) : 1, ease = u * u * (3 - 2 * u);
    const [ax, ay] = places[a] ?? a, [bx, by] = places[b] ?? b;
    const move = `translate(${ax + (bx - ax) * ease}px, ${ay + (by - ay) * ease}px)`;
    const fade = Math.min(1, since / .45);
    pointer.style.transform = move;
    ring.style.transform = `${move} scale(${.4 + fade * .8})`;
    ring.style.opacity = 1 - fade;
  }

  const screen = $('screen');
  new ResizeObserver(() => { shop.style.transform = `scale(${screen.clientWidth / 720})`; }).observe(screen);

  let time = OPEN_AT, playing = false, frame = 0, before = 0;
  const list = $('steps'), seek = $('seek');
  const rows = steps.map(s => {
    const li = document.createElement('li'), row = document.createElement('button'), at = document.createElement('time'), text = document.createElement('span');
    row.className = 'step'; at.textContent = clock(s.at); text.textContent = WORDS[s.kind] + s.text; text.className = TONE[s.kind] ?? '';
    row.addEventListener('click', () => { time = s.at + .05; show(row); });
    row.append(at, text); li.append(row); list.append(li);
    return row;
  });
  const marks = steps.filter((s, i) => s.kind === 'error' || (s.kind !== 'rage' && steps[i + 1]?.at !== s.at)).map(s => {
    const mark = document.createElement('i');
    mark.className = s.kind; mark.style.left = s.at / TOTAL * 100 + '%';
    $('marks').append(mark);
    return [mark, s.at];
  });
  seek.max = TOTAL * 1000;

  function show(picked) {
    draw(time);
    seek.value = time * 1000;
    seek.setAttribute('aria-valuetext', clock(time) + ' of ' + clock(TOTAL));
    $('fill').style.transform = `scaleX(${time / TOTAL})`;
    $('knob').style.left = time / TOTAL * 100 + '%';
    $('clock').textContent = clock(time) + ' / ' + clock(TOTAL);
    for (const [mark, at] of marks) mark.classList.toggle('past', at <= time);
    const row = picked ?? rows[steps.findLastIndex(s => s.at <= time)];
    if (row.hasAttribute('aria-current')) return;
    list.querySelector('[aria-current]')?.removeAttribute('aria-current');
    row.setAttribute('aria-current', 'step');
    const y = row.offsetTop;
    if (y < list.scrollTop || y + row.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = y - list.clientHeight / 2;
  }
  function setPlaying(on) {
    playing = on;
    $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
    $('play').querySelector('use').setAttribute('href', on ? '#i-pause' : '#i-play');
    cancelAnimationFrame(frame);
    if (!on) return;
    if (time >= TOTAL) time = 0;
    before = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    // A hidden tab gets no frames. Carry on from where it was.
    time = Math.min(TOTAL, time + Math.min(.1, Math.max(0, now - before) / 1000));
    before = now;
    show();
    if (time >= TOTAL) setPlaying(false); else frame = requestAnimationFrame(tick);
  }
  $('play').addEventListener('click', () => setPlaying(!playing));
  seek.addEventListener('input', () => { time = seek.value / 1000; show(); });
  // Asked for in words, so it plays with reduced motion too. Only the scroll there is instant.
  $('watch').addEventListener('click', e => {
    e.preventDefault();
    $('player').scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' });
    $('play').focus({ preventScroll: true });
    time = 0; show(); setPlaying(true);
  });
  show();

  for (const input of document.querySelectorAll('.mask input')) {
    const out = input.parentElement.nextElementSibling, mask = () => { out.textContent = '*'.repeat(input.value.length); };
    input.addEventListener('input', mask);
    mask();
  }

  // The recorder's rule: three on the same thing within a second.
  let recent = [], count = 0;
  $('hit').addEventListener('click', e => {
    count++;
    recent = [...recent, e.timeStamp].slice(-3);
    if (recent.length === 3 && e.timeStamp - recent[0] < 1000) {
      $('hits').innerHTML = '<span class="stamp print">kept clicking Pay now</span>';
      recent = []; count = 0;
    } else $('hits').textContent = count === 1 ? '1 click' : count < 3 ? count + ' clicks' : count + ' clicks, too slow for rage';
  });

  const tabs = [...document.querySelectorAll('[role=tab]')];
  const pick = tab => tabs.forEach(t => {
    t.setAttribute('aria-selected', t === tab);
    t.tabIndex = t === tab ? 0 : -1;
    $(t.getAttribute('aria-controls')).hidden = t !== tab;
  });
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => pick(tab));
    tab.addEventListener('keydown', e => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      const next = tabs[(to + tabs.length) % tabs.length];
      pick(next); next.focus();
    });
  });

  for (const command of document.querySelectorAll('[data-copy]')) {
    const code = command.querySelector('code'), note = command.querySelector('.copy');
    let reset = 0;
    command.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(code.textContent); note.textContent = 'copied'; }
      catch { getSelection().selectAllChildren(code); note.textContent = 'press ctrl or cmd C'; }
      note.classList.add('done');
      clearTimeout(reset);
      reset = setTimeout(() => { note.textContent = 'copy'; note.classList.remove('done'); }, 2000);
    });
  }
})();
