// Loader of the twenty-two widget looks of W10. Each look lives in its own pair
// of files, widgets/<tag>.js and widgets/<tag>.css, and registers itself:
//   LOOKS['tag'] = (st, live) => '<div class="wg wg-tag" data-look="tag">...</div>'
// st is 'sample', 'live' or 'down'; live is the data loadLive() returned for it.
// A look asks for a web font with WIDGET_FONTS.add('Family+Name:wght@400;700')
// (a Google Fonts css2 family string); the loader links them into the document,
// since @font-face does not work inside a Shadow DOM.

window.LOOKS = {};
// a fresh query on every load, so an edited look is never served from the cache
const V = Date.now();
window.WIDGET_FONTS = new Set();
window.TAGS = [
  'print-quote',
  'moon-dial',
  'proof-clock',
  'row-counter',
  'feed-lamp',
  'morse-key',
  'fret-map',
  'clue-box',
  'market-chart',
  'rate-swap',
  'project-card',
  'pin-pad',
  'weather-strip',
  'code-sheet',
  'mail-slip',
  'sky-feed',
  'blog-roll',
  'news-wire',
  'now-playing',
  'film-strip',
  'name-badge',
  'link-tree',
];

// the flag every network widget ends with: sample, live, or the unavailable line
window.flag = (st) =>
  st === 'live'
    ? '<span class="flag live">Live</span>'
    : st === 'down'
      ? '<div class="down"><span>Live data is unavailable. Showing sample data.</span><button type="button">Try again</button></div>'
      : '<span class="flag">Sample data</span>';

window.lookStyles = (id) =>
  `<link rel="stylesheet" href="widgets/_base.css?v=${V}" /><link rel="stylesheet" href="widgets/${id}.css?v=${V}" />`;
window.renderLook = (id, st = 'sample', live) =>
  LOOKS[id]
    ? LOOKS[id](st, live)
    : `<div class="wg" data-look="${id}" style="padding:20px;border:1px dashed #999">&lt;${id}&gt; not drawn yet</div>`;
window.linkFonts = () => {
  if (!WIDGET_FONTS.size) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = `https://fonts.googleapis.com/css2?${[...WIDGET_FONTS].map((f) => 'family=' + f).join('&')}&display=swap`;
  document.head.append(l);
};
// each look's own script
TAGS.forEach((t) => document.write(`<script src="widgets/${t}.js?v=${V}"><${'/'}script>`));

// the live column: real requests, as the widgets make them
window.loadLive = async () => {
  const out = {};
  try {
    const r = await fetch(
      'https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=900',
    );
    const c = (await r.json()).slice(0, 96).reverse(); // [time, low, high, open, close, volume], newest first
    out['market-chart'] = {
      prices: c.map((x) => x[4]),
      last: c[c.length - 1][4],
      time: new Date(c[c.length - 1][0] * 1000).toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  } catch (e) {
    out['market-chart'] = { error: String(e) };
  }
  try {
    const r = await fetch(
      'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=esa.int&limit=10&filter=posts_with_media',
    );
    const item = (await r.json()).feed.find((f) => f.post.embed?.images?.length);
    const p = item.post;
    out['sky-feed'] = {
      post: {
        name: p.author.displayName,
        handle: '@' + p.author.handle,
        avatar: p.author.avatar,
        text: p.record.text.replace(/[<>&]/g, ''),
        img: p.embed.images[0].thumb,
        date: new Date(p.record.createdAt).toLocaleDateString('en-GB'),
      },
    };
  } catch (e) {
    out['sky-feed'] = { error: String(e) };
  }
  return out;
};
