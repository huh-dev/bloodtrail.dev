// The copy buttons, the package manager to install with and the colours in code, on every page. Code in the docs, and the files on the front page, get their button here, since it does nothing without JavaScript.
(function () {
  'use strict';
  const said = document.getElementById('said');

  // Strings, keywords and signs. Comments are marked up by hand, in <i>.
  const WORDS = /('[^'\n]*'|"[^"\n]*"|`[^`]*`)|\b(import|from|export|default|const|return|async|await|function|npm|npx|pnpm|yarn|bun)\b|([^\w\s$@'"`]+)/g;
  function colour(code) {
    for (const node of [...code.childNodes]) {
      if (node.nodeType !== Node.TEXT_NODE) continue;
      const text = node.data, parts = [];
      let end = 0;
      for (const found of text.matchAll(WORDS)) {
        const span = document.createElement('span');
        span.className = found[1] ? 's' : found[2] ? 'k' : 'p'; span.textContent = found[0];
        parts.push(text.slice(end, found.index), span);
        end = found.index + found[0].length;
      }
      node.replaceWith(...parts, text.slice(end));
    }
  }

  // What you install with is the same on every page, so it is kept in this browser. Without storage it lasts as long as the page.
  const KEPT = 'install-with', ADD = { npm: 'npm install', pnpm: 'pnpm add', yarn: 'yarn add', bun: 'bun add' };
  const picks = [...document.querySelectorAll('[data-with]')], commands = [...document.querySelectorAll('[data-install]')];
  function installWith(name) {
    for (const pick of picks) pick.setAttribute('aria-pressed', pick.dataset.with === name);
    for (const code of commands) {
      code.textContent = ADD[name] + ' ' + code.dataset.install;
      if (code.closest('.code')) colour(code);
    }
  }
  for (const pick of picks) pick.addEventListener('click', () => {
    installWith(pick.dataset.with);
    try { localStorage.setItem(KEPT, pick.dataset.with); } catch { /* it is only a preference */ }
  });
  let kept = null;
  try { kept = localStorage.getItem(KEPT); } catch { /* as above */ }
  if (picks.length && kept !== 'npm' && Object.hasOwn(ADD, kept)) installWith(kept);

  for (const code of document.querySelectorAll('.code code, .sample code')) if (!code.querySelector('.k')) colour(code);

  for (const block of document.querySelectorAll('.code, .deck .sample:has(code)')) {
    const button = document.createElement('button');
    button.className = 'copy'; button.textContent = 'copy';
    button.dataset.copy = '';
    // Which block it copies, for those who cannot see it.
    const name = block.querySelector('figcaption');
    if (name) { name.id ||= 'code-' + document.querySelectorAll('.copy').length; button.setAttribute('aria-describedby', name.id); }
    block.append(button);
  }

  for (const button of document.querySelectorAll('[data-copy]')) {
    const code = button.querySelector('code') ?? button.parentElement.querySelector('code'), note = button.matches('.copy') ? button : button.querySelector('.copy') ?? code, whole = code.textContent, was = note.textContent;
    let reset = 0;
    button.addEventListener('click', async () => {
      // A command changes with the package manager.
      const text = code.dataset.install ? code.textContent : whole;
      button.style.minWidth = button.offsetWidth + 'px';
      try { await navigator.clipboard.writeText(text); note.textContent = said.textContent = 'copied'; note.classList.add('stamp'); }
      catch {
        // Not allowed to copy, so mark the text for the visitor to do it.
        if (code.textContent !== text) code.textContent = text;
        getSelection().selectAllChildren(code);
        said.textContent = 'Press Ctrl or Cmd and C to copy';
        if (note !== code) note.textContent = 'Press Ctrl or Cmd C';
      }
      clearTimeout(reset);
      reset = setTimeout(() => { note.textContent = was; note.classList.remove('stamp'); said.textContent = ''; button.style.minWidth = ''; }, 2000);
    });
  }
})();
