// The header comes back when you scroll up, on every page. Without this it scrolls away with the page and stays there.
(function () {
  'use strict';
  const header = document.querySelector('header');
  const place = () => Math.max(0, Math.min(scrollY, document.documentElement.scrollHeight - innerHeight)); // A phone scrolls past both ends and bounces back.
  let turned = place(), jumping = false;
  addEventListener('scroll', () => {
    const now = place(), back = header.classList.contains('back');
    // At the top it is in its own place.
    if (!now || jumping) { header.classList.remove('back'); turned = now; return; }
    // From where the scrolling turned: a few pixels the other way are not meant.
    if (back ? now < turned : now > turned) turned = now;
    else if (Math.abs(now - turned) > 8 && (back || now > 140)) { header.classList.toggle('back', !back); turned = now; }
  }, { passive: true });

  // A link within the page, the Tab key and the back button scroll too, and the header would cover what they lead to.
  const jump = () => { jumping = true; header.classList.remove('back'); };
  for (const type of ['wheel', 'touchmove', 'pointerdown']) addEventListener(type, () => { jumping = false; }, { passive: true });
  addEventListener('keydown', event => { if (event.key === 'Tab') jump(); else jumping = false; });
  addEventListener('popstate', jump);
  document.addEventListener('click', event => { if (event.target.closest('a[href^="#"]')) jump(); });

  // GitHub opens in a tab of its own. Back from it, the browser would mark the tag as if the keyboard had led to it.
  const tag = header.querySelector('.tag');
  tag.addEventListener('click', event => { if (event.detail) tag.blur(); });
})();
