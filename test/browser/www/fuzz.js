// Random changes to one corner of the page, the same ones for the same seed.
window.__fuzz = seed => {
  let s = (seed + 1) * 2654435761 >>> 0 || 1;
  const rnd = n => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s % n; };
  const root = document.getElementById('fuzz');
  const all = () => [root, ...root.querySelectorAll('*')];
  const nodes = () => { const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT); while (w.nextNode()) out.push(w.currentNode); return out; };
  const TAGS = ['div', 'span', 'p', 'b', 'ul', 'li', 'section', 'i'];
  const make = () => {
    if (rnd(4) === 0) return document.createTextNode('t' + rnd(1000));
    const el = document.createElement(TAGS[rnd(TAGS.length)]);
    if (rnd(2)) el.textContent = 'e' + rnd(1000);
    if (rnd(3) === 0) el.append(make());
    if (rnd(5) === 0) el.setAttribute('data-trail-mask', '');
    return el;
  };
  const place = node => { const els = all().filter(e => !node.contains(e)), p = els[rnd(els.length)], kids = p.childNodes; p.insertBefore(node, kids[rnd(kids.length + 1)] ?? null); };
  const ops = 1 + rnd(7);
  for (let i = 0; i < ops; i++) {
    const list = nodes(), pick = list[rnd(list.length)];
    switch (rnd(8)) {
      case 0: case 1: place(make()); break;
      case 2: if (pick) pick.remove(); break;
      case 3: if (pick) place(pick); break;
      case 4: if (pick?.nodeType === 1) pick.setAttribute('data-n', String(rnd(100))); break;
      case 5: if (pick?.nodeType === 3) pick.data = 'c' + rnd(1000); else if (pick) pick.setAttribute('class', 'k' + rnd(5)); break;
      case 6: if (pick?.nodeType === 1) { if (pick.hasAttribute('data-trail-mask')) pick.removeAttribute('data-trail-mask'); else if (rnd(3) === 0) pick.setAttribute('data-trail-mask', ''); } break;
      case 7: if (pick?.nodeType === 1 && pick.firstChild) pick.append(pick.firstChild); break;
    }
  }
  if (root.querySelectorAll('*').length > 60) for (const el of [...root.children].slice(0, 5)) el.remove();
};
