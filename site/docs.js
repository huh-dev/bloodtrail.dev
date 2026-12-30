// The docs: marks the chapter and the part you are reading on the line beside the text, and the ones above as read, and keeps what you picked under "Get started" in the address.
// Picking itself is CSS, so it works without this.
(function () {
  'use strict';
  // Chapters and parts in the order of the text.
  const stops = [...document.querySelectorAll('.side a')].map(link => {
    const item = link.closest('.side > ul > li');
    return { link, item, chapter: link.parentElement === item, title: document.getElementById(link.hash.slice(1)) };
  });
  let waiting = 0, going = null, arrived = 0;
  function reading() {
    // The last parts may be too short to reach the top of the window.
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 4, line = atEnd ? innerHeight * .6 : 200;
    return stops.findLast(({ title }) => title.getBoundingClientRect().top < line) ?? stops[0];
  }
  function mark() {
    waiting = 0;
    const now = going ?? reading();
    let past = true;
    for (const stop of stops) {
      if (stop === now || (stop.chapter && stop.item === now.item)) stop.link.setAttribute('aria-current', 'true'); else stop.link.removeAttribute('aria-current');
      if (stop.chapter) stop.item.classList.toggle('reading', stop.item === now.item);
      stop.link.classList.toggle('past', past);
      if (stop === now) past = false;
    }
  }
  const soon = () => { waiting ||= requestAnimationFrame(mark); };
  // On the way to a part that was picked, the chapters in between do not open and close. It has arrived when the page has been still for a moment.
  const still = () => { clearTimeout(arrived); arrived = setTimeout(() => { going = null; soon(); }, 200); };
  addEventListener('scroll', () => { if (going) still(); soon(); }, { passive: true });
  addEventListener('resize', soon);
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]'), stop = link && stops.find(({ title }) => title.id === link.hash.slice(1));
    if (!stop || event.metaKey || event.ctrlKey || event.shiftKey) return;
    going = stop;
    still(); soon();
  });
  mark();

  // On a narrow window the line has only the chapters, so the parts of each are in a list to open below its title.
  for (const { item, title } of stops.filter(stop => stop.chapter)) {
    const here = document.createElement('details');
    here.className = 'parts-here';
    here.innerHTML = '<summary>In this chapter</summary><nav></nav>';
    here.lastChild.setAttribute('aria-label', title.textContent);
    const arrow = item.querySelector(':scope > ul .ic').cloneNode(true), use = arrow.querySelector('use');
    use.setAttribute('href', use.getAttribute('href').replace(/#.*/, '#right'));
    here.firstChild.append(arrow);
    for (const link of item.querySelectorAll(':scope > ul a')) {
      const copy = document.createElement('a');
      copy.href = link.hash;
      copy.append(link.querySelector('.ic').cloneNode(true), link.textContent);
      here.lastChild.append(copy);
    }
    // Closed first, so the part is where it will be when the page scrolls to it.
    here.addEventListener('click', event => { if (event.target.closest('a')) here.open = false; });
    title.parentElement.querySelector('.intro').after(here);
  }

  const picks = document.querySelector('.picks');
  const options = [...picks.querySelectorAll('input')], asked = new URLSearchParams(location.search);
  for (const option of options) if (asked.get(option.name) === option.value) option.checked = true;
  picks.addEventListener('change', () => {
    // Only from now on, so nothing fades while the page loads.
    picks.parentElement.classList.add('picked');
    const address = new URL(location.href);
    for (const option of options) if (option.checked) {
      // What is picked from the start is not in the address, nor is an answer to a question that is not shown.
      if (option.defaultChecked || !option.checkVisibility()) address.searchParams.delete(option.name); else address.searchParams.set(option.name, option.value);
    }
    history.replaceState(null, '', address);
    soon();
  });

  // A link to a part opens there, without scrolling down the whole page first. Once more when the typeface is in, which moves the text, unless the visitor has moved on.
  // Not after going back, which has its own place.
  const linked = stops.find(({ title }) => '#' + title.id === location.hash);
  if (linked && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
    const land = () => { linked.title.scrollIntoView({ behavior: 'instant' }); mark(); }, moved = new AbortController();
    for (const kind of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(kind, () => moved.abort(), { once: true, passive: true, signal: moved.signal });
    land();
    addEventListener('load', () => document.fonts.ready.then(() => { if (!moved.signal.aborted) land(); moved.abort(); }), { signal: moved.signal });
  }
})();
