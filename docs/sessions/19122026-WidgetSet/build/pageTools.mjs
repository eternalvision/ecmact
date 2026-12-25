/*
 * Functions that run inside the page, as strings of source for `page.evaluate`: they walk the document and the open
 * shadow roots, as a reader of the page would see them.
 */

/**
 * Lists every visible element that has text of its own, or is a bordered control, with what the script needs to
 * measure it: the colour as rgba, the opacity of the element and of every ancestor together, whether the fill of
 * the text is transparent (a gradient or a clip, listed apart), and the line boxes of the text in document
 * coordinates. Shadow roots are walked, so the widgets are seen as a reader of the page sees them.
 */
export const collectText = () => {
  const out = [];
  let n = 0;
  // A computed colour may come back as oklch() or color(); a 1 by 1 canvas turns any of them into rgba.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  const rgba = (css) => {
    g.clearRect(0, 0, 1, 1);
    g.fillStyle = '#000';
    g.fillStyle = css;
    g.fillRect(0, 0, 1, 1);
    const [r, gr, b, a] = g.getImageData(0, 0, 1, 1).data;
    return [r, gr, b, a / 255];
  };
  const parentOf = (el) =>
    el.parentElement ??
    (el.getRootNode() instanceof window.ShadowRoot ? el.getRootNode().host : null);
  const effective = (el) => {
    let o = 1;
    for (let a = el; a; a = parentOf(a)) o *= Number(getComputedStyle(a).opacity);
    return o;
  };
  const walk = (root, host) => {
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) walk(el.shadowRoot, el);
      if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'OPTION'].includes(el.tagName)) continue;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const nodes = [...el.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim());
      const own = nodes.map((c) => c.textContent.trim()).join(' ');
      const hidden =
        cs.visibility === 'hidden' || cs.display === 'none' || r.width <= 2 || r.height <= 2;
      const control = el.matches(
        'button, a[href], input, select, textarea, [role="button"], [role="switch"], [role="tab"], [role="slider"], [role="radio"], [role="checkbox"], .c-code > span',
      );
      const bw = parseFloat(cs.borderTopWidth) || 0;
      const border = bw > 0 && cs.borderTopStyle !== 'none' ? rgba(cs.borderTopColor) : null;
      if (hidden || (!own && !(control && border))) continue;
      const lines = [];
      for (const node of nodes) {
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const q of range.getClientRects()) {
          // a text that its own box shortens (an ellipsis, a clamp) shows only inside that box (US2.4).
          const left = cs.overflowX === 'visible' ? q.left : Math.max(q.left, r.left);
          const right = cs.overflowX === 'visible' ? q.right : Math.min(q.right, r.right);
          // a clamp hides the lines below its box too: they are not drawn, so they are not scored (D226).
          const top = cs.overflowY === 'visible' ? q.top : Math.max(q.top, r.top);
          const bottom = cs.overflowY === 'visible' ? q.bottom : Math.min(q.bottom, r.bottom);
          if (right > left && bottom > top)
            lines.push([left + window.scrollX, top + window.scrollY, right - left, bottom - top]);
        }
      }
      const fill = rgba(cs.webkitTextFillColor || cs.color);
      const clipped = cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text';
      el.setAttribute('data-m', String(n));
      out.push({
        id: n++,
        tag: el.tagName.toLowerCase(),
        cls: String(el.className || '').slice(0, 40),
        widget: host ? host.localName : 'page',
        text: own.slice(0, 40),
        color: rgba(cs.color),
        opacity: effective(el),
        transparentFill: fill[3] === 0 || clipped,
        size: parseFloat(cs.fontSize),
        weight: Number(cs.fontWeight) || 400,
        control,
        border,
        lines,
        box: [r.left + window.scrollX, r.top + window.scrollY, r.width, r.height],
      });
    }
  };
  walk(document, null);
  return out;
};

/** Hides every text of the page, in every shadow root, and every box shadow, so that the pixels are the ground. */
export const hideText = () => {
  const css =
    '*,*::before,*::after{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;box-shadow:none!important;transition:none!important;caret-color:transparent!important}';
  const roots = [document];
  const walk = (root) => {
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) {
        roots.push(el.shadowRoot);
        walk(el.shadowRoot);
      }
    }
  };
  walk(document);
  for (const root of roots) {
    const style = document.createElement('style');
    style.setAttribute('data-hide', '');
    style.textContent = css;
    (root === document ? document.head : root).appendChild(style);
  }
};

/** Takes the style of `hideText` away again. */
export const showText = () => {
  const walk = (root) => {
    root.querySelectorAll('style[data-hide]').forEach((s) => s.remove());
    for (const el of root.querySelectorAll('*')) if (el.shadowRoot) walk(el.shadowRoot);
  };
  walk(document);
};

/**
 * Lists the texts whose box is cut by a clipping ancestor, or that an ellipsis or a line clamp cuts, apart from a
 * text that its own element shortens and repeats whole in its `title` (L06, D206).
 */
export const findClipped = () => {
  const out = [];
  const walk = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      const el = node.parentElement;
      if (!el || ['SCRIPT', 'STYLE'].includes(el.tagName)) continue;
      // A visually hidden text (a box of a pixel or two, as `sr-only` makes) is not drawn, so nothing is cut.
      const own = el.getBoundingClientRect();
      if (own.width <= 2 || own.height <= 2) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const drawn = range.getBoundingClientRect();
      if (drawn.width < 1 || drawn.height < 1) continue;
      let t = { top: drawn.top, right: drawn.right, bottom: drawn.bottom, left: drawn.left };
      let cut = null;
      for (
        let a = el;
        a;
        a =
          a.parentElement ??
          (a.getRootNode() instanceof window.ShadowRoot ? a.getRootNode().host : null)
      ) {
        const s = getComputedStyle(a);
        const clips = [s.overflowX, s.overflowY].some((v) => v === 'hidden' || v === 'clip');
        const r = a.getBoundingClientRect();
        if (
          clips &&
          (t.right > r.right + 1 ||
            t.left < r.left - 1 ||
            t.bottom > r.bottom + 1 ||
            t.top < r.top - 1)
        ) {
          cut = {
            box: a,
            self: a === el,
            by: `${a.localName}${a.className ? '.' + String(a.className).split(' ')[0] : ''}`,
            over: Math.round(
              Math.max(t.right - r.right, r.left - t.left, t.bottom - r.bottom, r.top - t.top),
            ),
          };
          break;
        }
        // what a scroller holds is reached by scrolling it, so beyond it only the box of the scroller can be cut.
        const scrolls = (v) => v === 'auto' || v === 'scroll';
        if (scrolls(s.overflowY))
          t = { ...t, top: Math.max(t.top, r.top), bottom: Math.min(t.bottom, r.bottom) };
        if (scrolls(s.overflowX))
          t = { ...t, left: Math.max(t.left, r.left), right: Math.min(t.right, r.right) };
      }
      if (!cut && cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1)
        cut = { by: 'ellipsis', over: el.scrollWidth - el.clientWidth };
      if (
        !cut &&
        cs.webkitLineClamp &&
        cs.webkitLineClamp !== 'none' &&
        el.scrollHeight > el.clientHeight + 1
      )
        cut = { by: 'line-clamp', over: el.scrollHeight - el.clientHeight };
      // L06 lets a text be shortened with an ellipsis when it stays whole for assistive technology and in its title:
      // an element that shortens itself, and says all of its text in `title`, is not reported (D206).
      // the title may stand on the box that shortens: a button around its label, a row around its text behind a
      // list mark, which the title leaves out (US2.9).
      const titled = el.closest('[title]');
      const said = node.textContent.replace(/^\s*›\s+/, '').trim();
      if (
        cut &&
        titled &&
        (cut.self || cut.by === 'ellipsis' || cut.by === 'line-clamp' || cut.box === titled) &&
        titled.getAttribute('title').trim() === said
      )
        cut = null;
      if (cut) delete cut.box;
      if (cut)
        out.push({
          text: node.textContent.trim().slice(0, 40),
          element: el.localName + (el.className ? '.' + String(el.className).split(' ')[0] : ''),
          ...cut,
        });
    }
    for (const el of root.querySelectorAll('*')) if (el.shadowRoot) walk(el.shadowRoot);
  };
  walk(document.body);
  return out;
};

/**
 * Lists the cards whose parts overlap: the label, the elements of the body and the caption of a card must not cover one
 * another (L04, L06). A part with no drawn box, or a visually hidden one, is skipped.
 */
export const findOverlaps = () => {
  const out = [];
  const drawn = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 2 && r.height > 2 && cs.display !== 'none' && cs.visibility !== 'hidden'
      ? r
      : null;
  };
  const walk = (root) => {
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) {
        const inner = el.shadowRoot;
        const parts = [
          ...inner.querySelectorAll('.label, .caption'),
          ...inner.querySelectorAll('.body > *'),
          // a child with `display: contents` has no box: its own children are compared (D226).
          ...inner.querySelectorAll('.body > .slot > *'),
        ]
          .map((part) => [part, drawn(part)])
          .filter(([, rect]) => rect);
        for (let i = 0; i < parts.length; i += 1)
          for (let j = i + 1; j < parts.length; j += 1) {
            const [a, ra] = parts[i];
            const [b, rb] = parts[j];
            if (a.contains(b) || b.contains(a)) continue;
            const x = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
            const y = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
            if (x > 1 && y > 1)
              out.push({
                by: 'overlap',
                self: false,
                over: Math.round(y),
                text: `${el.localName}: ${a.className} over ${b.className}`,
              });
          }
        walk(inner);
      }
    }
  };
  walk(document);
  return out;
};
