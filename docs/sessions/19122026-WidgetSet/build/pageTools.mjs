/*
 * Functions that run inside the page, as strings of source for `page.evaluate`: they walk the document and the open
 * shadow roots, as a reader of the page would see them.
 */

/** Marks every visible element that has text of its own, and returns what the script needs to measure it. */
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
  const walk = (root, host) => {
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) walk(el.shadowRoot, el);
      if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'OPTION'].includes(el.tagName)) continue;
      const own = [...el.childNodes]
        .filter((c) => c.nodeType === 3 && c.textContent.trim())
        .map((c) => c.textContent.trim())
        .join(' ');
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const hidden =
        cs.visibility === 'hidden' ||
        cs.display === 'none' ||
        r.width < 1 ||
        r.height < 1 ||
        Number(cs.opacity) === 0;
      const control = el.matches(
        'button, a[href], input, select, textarea, [role="button"], [role="switch"], [role="tab"], [role="slider"], [role="radio"], [role="checkbox"]',
      );
      const bw = parseFloat(cs.borderTopWidth) || 0;
      const border = bw > 0 && cs.borderTopStyle !== 'none' ? cs.borderTopColor : null;
      if (hidden || (!own && !(control && border))) continue;
      el.setAttribute('data-m', String(n));
      let owner = host ?? el;
      while (owner.getRootNode() instanceof window.ShadowRoot) owner = owner.getRootNode().host;
      out.push({
        id: n++,
        tag: el.tagName.toLowerCase(),
        cls: String(el.className || '').slice(0, 40),
        widget: (host ?? el).localName,
        text: own.slice(0, 40),
        color: rgba(cs.color),
        size: parseFloat(cs.fontSize),
        weight: Number(cs.fontWeight) || 400,
        control,
        border: border ? rgba(border) : null,
        borderWidth: bw,
      });
    }
  };
  walk(document, null);
  return out;
};

/** Lists the texts whose box is cut by a clipping ancestor, or that an ellipsis or a line clamp cuts. */
export const findClipped = () => {
  const out = [];
  const walk = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      const el = node.parentElement;
      if (!el || ['SCRIPT', 'STYLE'].includes(el.tagName)) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const t = range.getBoundingClientRect();
      if (t.width < 1 || t.height < 1) continue;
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
            by: `${a.localName}${a.className ? '.' + String(a.className).split(' ')[0] : ''}`,
            over: Math.round(
              Math.max(t.right - r.right, r.left - t.left, t.bottom - r.bottom, r.top - t.top),
            ),
          };
          break;
        }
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
