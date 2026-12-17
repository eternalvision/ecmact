// <blog-roll>: the latest posts of a blog as a list. One idea: an ink-blue
// italic day figure hangs in the margin of each row, and an ink line grows
// under the title you point at (the newest one draws itself once on load).
(() => {
  WIDGET_FONTS.add('Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400;1,6..72,500');
  const posts = [
    ['2', 'Dec', 'Working with native Web Components', '6 min read'],
    ['18', 'Nov', 'Signals without a scheduler', '4 min read'],
    ['3', 'Nov', 'A router in the DOM', '7 min read'],
  ];
  LOOKS['blog-roll'] = () =>
    `<div class="wg wg-blog-roll" data-look="blog-roll">
      <header><h4>The ECMact blog</h4><p>New posts, newest first</p></header>
      <ol>${posts
        .map(
          ([d, m, t, r], i) =>
            `<li><a href="#"${i === 0 ? ' class="fresh"' : ''}><span class="day"><b>${d}</b><small>${m}</small></span><span class="txt"><span class="t"><span>${t}</span></span><small>${r}</small></span></a></li>`,
        )
        .join('')}</ol>
      <a class="all" href="#">Read all posts</a>
    </div>`;
})();
