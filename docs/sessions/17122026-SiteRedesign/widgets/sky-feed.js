// <sky-feed>: one post at a time on a flat electric-violet frame; the next posts
// wait as flat coloured sheets behind, and the shown one slides over them.
// Live: the latest picture post of a Bluesky account; sample: a drawn planet.
(() => {
  WIDGET_FONTS.add('Schibsted+Grotesk:wght@400;500;600;700;800');
  const esc = (s) => String(s).replace(/[<>&"]/g, '');
  const cut = (s, n = 170) => (s.length > n ? s.slice(0, s.lastIndexOf(' ', n)) + '…' : s);
  const sample = {
    name: 'Sample Space Agency',
    handle: '@sample.space',
    text: 'Sample post. A ringed planet drawn in CSS stands in for the latest picture until the feed answers.',
    date: 'Sample',
  };
  LOOKS['sky-feed'] = (st, live) => {
    const p = st === 'live' && live?.post ? live.post : sample;
    const real = p !== sample;
    const av = real
      ? `<img class="av" src="${esc(p.avatar)}" alt="" />`
      : '<span class="av" aria-hidden="true"><i></i></span>';
    const pic = real
      ? `<img class="pic" src="${esc(p.img)}" alt="Picture attached to the post" />`
      : '<div class="pic drawn" role="img" aria-label="Sample picture: a ringed planet"><i class="ring"></i><i class="planet"></i><i class="ring front"></i></div>';
    return `<div class="wg wg-sky-feed" data-look="sky-feed">
  <div class="stack">
    <article class="post">
      <header>${av}<div class="who"><b>${esc(p.name)}</b><span>${esc(p.handle)}</span></div></header>
      ${pic}
      <p class="txt">${esc(cut(p.text))}</p>
      <footer>
        <span class="when">${esc(p.date)}</span>
        <span class="count">1 of 10</span>
        <span class="arrows"><button type="button" aria-label="Previous post" disabled><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg></button><button type="button" aria-label="Next post"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg></button></span>
      </footer>
    </article>
  </div>
  ${flag(st)}
</div>`;
  };
})();
