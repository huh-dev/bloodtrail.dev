// The public front page: the stamp on the title of the section you are in, and the comparison with other recorders. The picture at the top is in break.js, the field to type in in drop.js, the Pay button in rage.js, the drawer in drawer.js.
// Nothing here is recorded or sent.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);

  // The recorders, by one measure at a time. The figures are in the page.
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const MEASURES = { size: ['kB', 'scripts the visitor downloads.'], start: ['ms', 'main-thread work while the page loads.'], visit: ['ms', 'main-thread work during one visit.'],
    large: ['ms', 'main-thread work when a list of 1,500 products changes.'], frozen: ['ms', 'how long that large page could not answer a click.'], sent: ['kB', 'what one visit uploads.'] };
  const bars = $('bars'), rows = [...bars.children], buttons = [...$('measures').children];
  function compare(by) {
    const [unit, says] = MEASURES[by], worth = row => Number(row.dataset[by]), most = Math.max(...rows.map(worth)), ours = worth(bars.querySelector('.us'));
    for (const button of buttons) button.setAttribute('aria-pressed', button.dataset.by === by);
    $('measure').textContent = says;
    const was = new Map(rows.map(row => [row, row.style.getPropertyValue('--part')]));
    bars.append(...rows.sort((a, b) => worth(a) - worth(b)));
    for (const row of rows) {
      const part = (worth(row) / most * 100).toFixed(1) + '%';
      row.style.setProperty('--part', part);
      row.querySelector('b').textContent = worth(row).toLocaleString('en') + ' ' + unit;
      const times = worth(row) / ours;
      if (!row.matches('.us')) row.querySelector('.times').textContent = (times < 10 ? Number(times.toFixed(1)) : Math.round(times)) + '× as much';
      // A bar that moves in the list forgets its old width, so a transition would not run.
      if (!still.matches) row.querySelector('i').animate({ width: [was.get(row), part] }, { duration: 450, easing: 'cubic-bezier(.16, 1, .3, 1)' });
    }
  }
  for (const button of buttons) button.addEventListener('click', () => compare(button.dataset.by));

  // The bars are printed when they are scrolled to, once. Those in view from the start are simply there.
  if (!still.matches && bars.getBoundingClientRect().top > innerHeight) {
    const inks = rows.map(row => row.querySelector('i'));
    for (const ink of inks) ink.style.clipPath = 'inset(0 100% 0 0)';
    new IntersectionObserver(([entry], watch) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      inks.forEach((ink, i) => {
        ink.style.clipPath = '';
        if (!still.matches) ink.animate({ clipPath: ['inset(0 100% 0 0)', 'inset(0 0 0 0)'] }, { duration: 500, delay: i * 60, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'backwards' });
      });
    }, { rootMargin: '0px 0px -20%' }).observe(bars);
  }

  // The section you are in is the last one that has come far enough up.
  const titles = [...document.querySelectorAll('.band h2')];
  let frame = 0;
  function strike() {
    frame = 0;
    const now = titles.findLast(title => title.closest('.band').getBoundingClientRect().top < innerHeight * .62);
    for (const title of titles) title.classList.toggle('struck', title === now);
  }
  // The ink is as wide as the longest line of the title, not as its column.
  function fit() {
    for (const title of titles) {
      const words = document.createRange();
      words.selectNodeContents(title);
      // Not from the box on the page, which is larger while the stamp comes down.
      const size = title.offsetWidth / title.getBoundingClientRect().width;
      title.style.setProperty('--wide', words.getBoundingClientRect().width * size + 'px');
    }
    strike();
  }
  addEventListener('scroll', () => { frame ||= requestAnimationFrame(strike); }, { passive: true });
  new ResizeObserver(fit).observe(document.getElementById('main'));
  document.fonts.ready.then(fit);
})();
