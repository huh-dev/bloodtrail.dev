// The search of the docs. It reads the text of the page, and of the privacy page the first time it is opened, so there is no index to keep in step.
// Nothing that is typed leaves the browser.
(function () {
  'use strict';
  const opener = document.querySelector('.seek-open'), picks = document.querySelector('.picks');
  const make = (tag, className, ...inside) => { const made = document.createElement(tag); made.className = className; made.append(...inside); return made; };
  const box = make('dialog', 'seek');
  box.setAttribute('aria-label', 'Search the docs');
  box.innerHTML = '<div class="seek-field"><input type="text" role="combobox" aria-label="Search the docs" aria-expanded="false" aria-controls="seek-found" aria-autocomplete="list" placeholder="Search the docs" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go"><button>close</button></div><div class="seek-found" id="seek-found" role="listbox" aria-label="Found"></div><p class="seek-none" hidden></p><p class="said" role="status"></p>';
  box.firstChild.prepend(opener.querySelector('.ic').cloneNode(true));
  document.body.append(box);
  const input = box.querySelector('input'), list = box.querySelector('.seek-found'), none = box.querySelector('.seek-none'), said = box.querySelector('.said');

  // As it is searched: one kind of space and of apostrophe. As long as what is shown, so a place in one is the same place in the other.
  const flat = text => text.replace(/\s+/g, ' ').trim();
  const plain = text => text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

  // Everything under one title is one result. A result shows the line that fits best: a paragraph, a row of a table or a line of code.
  function read(page, address) {
    const parts = [];
    let chapter = address ? 'Privacy' : '', part = null, icon = null;
    for (const node of page.querySelectorAll('main :is(h1, h2, h3, h4, section p, section li, section tbody tr, section figure.code)')) {
      const level = /^H(\d)$/.exec(node.tagName)?.[1];
      if (level) {
        if (level === '1' && !address) continue;
        const title = flat(node.textContent).replace(/^\d+\. /, '');
        icon = (address ? node : document.querySelector(`.side a[href="#${node.id}"]`))?.querySelector('.ic') ?? icon;
        if (level === '2' && !address) chapter = title;
        parts.push(part = { href: address + (node.id && '#' + node.id), title, chapter: chapter === title ? '' : chapter, icon, head: address ? null : node, lines: [] });
        continue;
      }
      if (!part || node.closest('.picks')) continue;
      let lines;
      if (node.tagName === 'FIGURE') lines = [node.querySelector('figcaption')?.textContent ?? '', ...node.querySelector('code').textContent.split('\n')];
      // The name of an option, and what it does.
      else if (node.tagName === 'TR') lines = [node.cells[0].textContent + ': ' + node.cells[node.cells.length - 1].textContent];
      else lines = [node.textContent];
      const only = {};
      for (const name of ['server', 'pages']) {
        const host = node.closest(`[data-${name}]`);
        if (host) only[name] = host.dataset[name].split(' ');
      }
      const kinds = Object.entries(only).flatMap(([name, values]) => values.map(value => label(name, value))).join(' ');
      lines.map(flat).forEach((line, i) => { if (/\w/.test(line) || (line && node.tagName === 'TR')) part.lines.push({ text: line, named: node.tagName === 'TR' ? flat(node.cells[0].textContent).length : 0, node, row: node.tagName === 'FIGURE' ? i - 1 : -1, only, kinds }); });
    }
    return parts;
  }

  // Some of the text is only for one server or one way to build pages. What is not for the visitor's own is found too, and is picked on the way there.
  const option = (name, value) => picks.querySelector(`input[name="${name}"][value="${value}"]`);
  const label = (name, value) => flat(option(name, value).parentElement.textContent);
  function toPick(line, words) {
    return Object.entries(line.only).flatMap(([name, values]) => {
      if (values.some(value => option(name, value).checked)) return [];
      return [option(name, values.find(value => words.some(word => word.test(label(name, value)))) ?? values[0])];
    });
  }

  // "masking" finds "masked" too. A word that starts with what was typed counts for more than one that has it inside.
  const safe = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function wordsOf(asked) {
    return plain(flat(asked)).split(' ').filter(Boolean).map(word => {
      const stem = word.replace(/(?:ing|ed|es|s|e)$/i, '');
      return new RegExp(stem !== word && stem.length > 3 ? `${safe(word)}|${safe(stem)}\\w*` : safe(word), 'i');
    });
  }
  function fits(word, text) {
    const at = text.search(word);
    return at < 0 ? 0 : at === 0 || /[^a-z0-9]/i.test(text[at - 1]) ? 2 : 1;
  }
  function search(asked) {
    const words = wordsOf(asked), whole = plain(flat(asked)).toLowerCase(), found = [];
    if (!words.length) return found;
    for (const part of parts) {
      const missing = new Set(words), title = plain(part.title);
      let score = title.toLowerCase() === whole ? 100 : 0, best = null, most = 0;
      for (const word of words) {
        const here = fits(word, title);
        if (here || fits(word, part.chapter)) missing.delete(word);
        score += here * 20;
      }
      for (const line of part.lines) {
        const text = plain(line.text), name = text.slice(0, line.named);
        let points = 0;
        for (const word of words) {
          const here = fits(word, text) * 4 + fits(word, name) * 6 || fits(word, line.kinds) * 4;
          if (here) missing.delete(word);
          points += here;
        }
        if (points && words.length > 1 && text.toLowerCase().includes(whole)) points += 8;
        // Rather a line for what the visitor uses, unless they asked for another.
        if (points) points = Math.max(.1, points - 5 * toPick(line, words).filter(pick => !words.some(word => word.test(label(pick.name, pick.value)))).length);
        if (points > most) { most = points; best = line; }
      }
      const has = words.filter(word => !missing.has(word) && /[a-z0-9]/i.test(word.source)).length;
      if (!missing.size || has) found.push({ part, has: missing.size ? has : Infinity, line: best ?? part.lines[0], hit: Boolean(best), score: score + most, words });
    }
    // What has every word, or else what has the most of them. Equal ones stay in the order of the text.
    const top = Math.max(...found.map(({ has }) => has));
    return found.filter(({ has }) => has === top).sort((a, b) => b.score - a.score).slice(0, 20);
  }

  function marked(text, words) {
    const every = new RegExp(words.map(word => word.source).join('|'), 'gi'), parts = [];
    let end = 0;
    for (const hit of plain(text).matchAll(every)) {
      parts.push(text.slice(end, hit.index), make('mark', '', text.slice(hit.index, end = hit.index + hit[0].length)));
    }
    return [...parts, text.slice(end)];
  }
  // Long text starts a little before the first word that was found.
  function cut(text, words) {
    const first = Math.min(...words.map(word => plain(text).search(word)).filter(at => at >= 0), Infinity);
    if (first === Infinity || first < 70) return text;
    return '…' + text.slice(text.indexOf(' ', first - 45) + 1 || first);
  }

  let parts = [], privacy = null, results = [], at = -1;
  function point(to, scroll = true) {
    list.children[at]?.setAttribute('aria-selected', 'false');
    at = to;
    const row = list.children[at];
    if (!row) { input.removeAttribute('aria-activedescendant'); return; }
    row.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', row.id);
    if (scroll) row.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }
  function show() {
    const asked = flat(input.value);
    results = search(asked);
    list.replaceChildren(...results.map(({ part, line, words }, i) => {
      const row = make('a', '', part.icon?.cloneNode(true) ?? '', make('b', '', ...marked(part.title, words)));
      const needs = line ? toPick(line, words).map(pick => label(pick.name, pick.value)) : [];
      const where = [part.chapter, needs.length && 'for ' + needs.join(' and ')].filter(Boolean).join(', ');
      if (where) row.append(make('small', '', where));
      if (line) row.append(make('span', '', ...marked(cut(line.text, words), words)));
      row.id = 'seek-' + i; row.href = part.href; row.tabIndex = -1;
      row.setAttribute('role', 'option'); row.setAttribute('aria-selected', 'false');
      return row;
    }));
    list.scrollTop = 0;
    input.setAttribute('aria-expanded', String(results.length > 0));
    none.hidden = !asked || results.length > 0;
    none.textContent = none.hidden ? '' : `Nothing in the docs about “${asked}”.`;
    said.textContent = !asked ? '' : results.length ? results.length + (results.length === 1 ? ' result' : ' results') : none.textContent;
    point(results.length ? 0 : -1);
  }

  function open() {
    if (box.open) return;
    const here = read(document, '');
    parts = [...here, ...privacy ?? []];
    box.showModal();
    input.select();
    show();
    // The other page of the docs. Without it, this page can still be searched, and the next time it is opened it is tried again.
    if (!privacy) {
      privacy = [];
      fetch('../privacy/').then(answer => answer.ok ? answer.text() : Promise.reject()).then(text => {
        privacy = read(new DOMParser().parseFromString(text, 'text/html'), '../privacy/');
        parts = [...here, ...privacy];
        // Not under the hand of someone who is already choosing.
        if (box.open && at < 1) show();
      }).catch(() => { privacy = null; });
    }
  }

  input.addEventListener('input', show);
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && results.length) { event.preventDefault(); point((at + step + results.length) % results.length); }
    else if (event.key === 'Enter') { event.preventDefault(); list.children[at]?.click(); }
  });
  list.addEventListener('pointermove', event => {
    const row = event.target.closest('a');
    if (row && row !== list.children[at]) point([...list.children].indexOf(row), false);
  });
  list.addEventListener('click', event => {
    const row = event.target.closest('a');
    if (!row || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const { part: { head }, line, hit, words } = results[[...list.children].indexOf(row)];
    box.close();
    if (!head) return;
    const needs = hit ? toPick(line, words) : [];
    for (const pick of needs) pick.checked = true;
    needs[0]?.dispatchEvent(new Event('change', { bubbles: true }));
    // The link itself goes to the title. After that, further down if what was found would be below the window.
    setTimeout(() => {
      head.tabIndex = -1;
      head.focus({ preventScroll: true });
      // At once: from one end of the text to the other is a long way to scroll.
      head.scrollIntoView({ behavior: 'instant' });
      if (!hit) return;
      const node = line.row < 0 ? line.node : strip(line.node, line.row);
      if (node.getBoundingClientRect().bottom - head.getBoundingClientRect().top > innerHeight - 48) node.scrollIntoView({ block: 'center', behavior: 'instant' });
      // Only a colour, so it is there with reduced motion too.
      const lit = 'rgb(220 31 58 / .32)';
      node.animate([{ backgroundColor: lit }, { backgroundColor: lit, offset: .45 }, {}], 2200).onfinish = () => { if (node !== line.node) node.remove(); };
    });
  });
  // A strip over one line of code, since a block can be higher than the window. Every line is as high as the next.
  function strip(figure, row) {
    const code = figure.querySelector('code'), all = code.textContent.trimEnd().split('\n').length;
    const range = document.createRange();
    range.selectNodeContents(code);
    const { top, height } = range.getBoundingClientRect(), made = make('i', 'seek-line');
    made.style.top = top - figure.getBoundingClientRect().top + height / all * row + 'px';
    made.style.height = height / all + 'px';
    figure.append(made);
    return made;
  }
  opener.addEventListener('click', open);
  box.querySelector('button').addEventListener('click', () => box.close());
  // Beside it.
  box.addEventListener('pointerdown', event => { if (event.target === box) box.close(); });
  addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.altKey) return;
    const k = event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.shiftKey;
    const slash = event.key === '/' && !event.metaKey && !event.ctrlKey && !event.target.closest?.('input:not([type="radio"]), textarea, select, [contenteditable]');
    if (k || slash) { event.preventDefault(); open(); }
  });
})();
