// Reads a page into lines that can be compared: the live page as a replay of it should be, with everything
// private left out the way the recorder leaves it out, and the replayed page as it is.
(() => {
  const MASK = '[data-trail-mask],[contenteditable]:not([contenteditable="false" i])';
  const ADDRESSES = new Set(['src', 'href', 'poster', 'data', 'background', 'xlink:href']);
  const WORDS = new Set(['alt', 'title', 'placeholder', 'aria-label']);
  const KEPT_META = new Set(['viewport', 'color-scheme', 'theme-color']);
  /** Fields whose stars cannot be put into them, so a replay cannot show how much they hold. */
  const SHY = new Set(['number', 'date', 'datetime-local', 'month', 'week', 'time', 'range', 'color', 'file', 'button', 'submit', 'reset', 'image', 'hidden']);
  /** The size the player gives an element that was left out. */
  const SIZED = /^width: [\d.]+px; height: [\d.]+px;$/;
  const stars = text => text.replace(/\S/g, '*');
  const blank = doc => !doc || (!doc.body?.firstChild && !doc.head?.firstChild);
  const cssOf = sheet => { try { let css = ''; for (const rule of sheet.cssRules) css += rule.cssText; return css; } catch { return null; } };
  const frameOf = el => { try { return blank(el.contentDocument) ? null : el.contentDocument; } catch { return null; } };
  function masked(el) {
    for (let at = el; at;) {
      if (at.closest(MASK)) return true;
      const root = at.getRootNode();
      at = root.host ?? root.defaultView?.frameElement;
    }
    return false;
  }

  /** The tree. `live` is the visitor's page, and otherwise it is the replay. */
  function tree(doc, live) {
    const out = [];
    function element(n, hidden, pad) {
      let tag = n.localName, attrs = [...n.attributes].map(a => [a.name, a.value]), inside = true, frame = null;
      // rrweb puts styles of its own beside the head.
      if (n.parentNode === doc.documentElement && tag !== 'head' && tag !== 'body') return;
      if (live) {
        if (n.hasAttribute('data-trail-block')) {
          out.push(pad + '<' + tag + ' ' + JSON.stringify([...attrs.filter(a => a[0] === 'class'), ['style', 'a size']]) + '>');
          return;
        }
        if (n.matches(MASK)) hidden = true;
        // The player makes a <noscript> of a script, so that it can never run.
        if (tag === 'script') { tag = 'noscript'; attrs = []; inside = false; }
        else if (tag === 'title') { attrs = []; inside = false; }
        else if (tag === 'meta') { if (!KEPT_META.has((n.getAttribute('name') || '').toLowerCase())) attrs = []; }
        else if (tag === 'option') attrs = attrs.filter(a => a[0] !== 'selected');
        else if (tag === 'link') {
          const sheet = n.sheet;
          if (sheet ? sheet.disabled : !/(^|\s)stylesheet(\s|$)/i.test(n.getAttribute('rel') || '')) attrs = [];
          else if (sheet && cssOf(sheet)) { tag = 'style'; attrs = attrs.filter(a => a[0] !== 'rel' && a[0] !== 'href'); }
        }
      }
      if (tag === 'noscript' || tag === 'textarea' || tag === 'style' || tag === 'title') inside = false;
      if (tag === 'iframe' || tag === 'frame') { inside = false; frame = frameOf(n); }
      const shown = [];
      for (let [name, value] of attrs) {
        // What a field holds is compared by itself, in `fields`.
        if (name === 'value' || name === 'checked' || name === 'selected' || name.startsWith('rr_') || name === 'autoplay') continue;
        if ((tag === 'iframe' || tag === 'frame') && (name === 'src' || name === 'srcdoc')) continue;
        if (live && name.startsWith('on') && name in n) continue;
        // The player's own marks, and rrweb's: it turns off what the browser would fill in.
        if (!live && (name === 'data-trail-hidden' || name === 'autocomplete')) continue;
        if (live && name === 'autocomplete' && (tag === 'input' || tag === 'textarea' || tag === 'select')) continue;
        if (name === 'style' && value.includes('url(')) continue;
        if (live && hidden && WORDS.has(name)) value = stars(value);
        if (live && (name === 'srcset' || name === 'imagesrcset')) value = value.split(',').map(part => { const [url, ...more] = part.trim().split(/\s+/); return [new URL(url, doc.baseURI).href, ...more].join(' '); }).join(', ');
        else if (live && ADDRESSES.has(name) && value && value[0] !== '#') { try { value = new URL(value, doc.baseURI).href; } catch { /* as it is */ } }
        if (name === 'class') {
          value = value.split(/\s+/).filter(c => live || (c !== ':hover' && c !== 'rrweb-paused')).join(' ');
          if (!live && !value) continue;
        }
        if (!live && name === 'style' && SIZED.test(value)) value = 'a size';
        shown.push([name, value]);
      }
      shown.sort((a, b) => a[0] < b[0] ? -1 : 1);
      out.push(pad + '<' + (n.namespaceURI === 'http://www.w3.org/2000/svg' ? 'svg:' : '') + tag + ' ' + JSON.stringify(shown) + '>');
      if (n.shadowRoot) { out.push(pad + ' #shadow'); into(n.shadowRoot, hidden, pad + '  '); }
      if (inside) into(n, hidden, pad + ' ');
      if (frame) { out.push(pad + ' #frame'); out.push(...tree(frame, live).map(line => pad + '  ' + line)); }
    }
    function into(parent, hidden, pad) {
      for (let c = parent.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 1) element(c, hidden, pad);
        else if (c.nodeType === 3) out.push(pad + JSON.stringify(live && hidden ? stars(c.data) : c.data));
      }
    }
    out.push('#doc ' + doc.compatMode);
    into(doc, live && !!doc.defaultView?.frameElement && masked(doc.defaultView.frameElement), '');
    return out;
  }

  /** What every field holds: how many characters, or whether it is ticked. */
  function fields(doc) {
    const out = [];
    const walk = root => {
      for (const el of root.querySelectorAll('*')) {
        if (el.shadowRoot) walk(el.shadowRoot);
        if (el.localName === 'iframe' && frameOf(el)) walk(frameOf(el));
        if (el.closest('[data-trail-block]')) continue;
        if (el.localName === 'textarea') out.push('textarea ' + el.id + ' ' + el.value.length);
        else if (el.localName === 'input' && (el.type === 'checkbox' || el.type === 'radio')) out.push(el.type + ' ' + el.id + ' ' + el.checked);
        else if (el.localName === 'input' && !SHY.has(el.type)) out.push(el.type + ' ' + el.id + ' ' + el.value.length);
      }
    };
    walk(doc);
    return out;
  }

  /** Where everything is drawn, and how. */
  function drawing(doc) {
    const out = [], win = doc.defaultView;
    const walk = (root, where) => {
      for (const el of root.querySelectorAll('*')) {
        if (el.closest('svg') && el.localName !== 'svg') continue;
        // Stars are not as wide as the text they stand for, and what was left out has nothing in it.
        if (el.parentElement?.closest('[data-trail-mask],[contenteditable],[data-trail-block]')) continue;
        if (['option', 'br', 'script', 'noscript'].includes(el.localName)) continue;
        const box = el.getBoundingClientRect(), css = getComputedStyle(el), field = el.localName === 'input' || el.localName === 'select';
        const left = el.hasAttribute('data-trail-block') || SIZED.test(el.getAttribute('style') ?? '');
        out.push([
          where + el.localName + (el.id && !left ? '#' + el.id : ''),
          Math.round(box.x + win.scrollX), Math.round(box.y + win.scrollY),
          // What was left out keeps the width it had when it was read, also when the window is made narrower.
          left && win.innerWidth !== 1000 ? '-' : Math.round(box.width), Math.round(box.height),
          // The player hides what a shy field says, and the live page has a ring around the field in use.
          css.display, field ? '-' : css.color, css.backgroundColor, css.outlineStyle === 'none' || css.outlineStyle === 'auto' ? '-' : css.outlineWidth,
          css.letterSpacing, css.fontStyle, css.fontWeight, css.textDecorationLine, css.borderLeftWidth, css.paddingLeft, css.marginLeft,
        ].join(' '));
        if (el.shadowRoot) walk(el.shadowRoot, where + '>');
      }
    };
    walk(doc.body, '');
    return out;
  }

  const scroll = doc => [Math.round(doc.defaultView.scrollX), Math.round(doc.defaultView.scrollY), Math.round(doc.getElementById('scroller')?.scrollTop ?? -1)].join(' ');

  /** All of it, for one moment. */
  window.__read = (doc, live) => ({ at: Date.now(), tree: tree(doc, live), fields: fields(doc), drawing: drawing(doc), scroll: scroll(doc) });
})();
