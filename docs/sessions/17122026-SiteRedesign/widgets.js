// Markup of the twenty-two widget looks (W10) and the live column of the four
// network widgets. Sample data is marked as sample. The live column really asks
// the services, as the widgets will: Coinbase candles, the Bluesky feed of
// esa.int, the MDN sample video, and the owner's Spotify player in a sandboxed
// frame of its /embed page.

const flag = (st) =>
  st === 'live'
    ? '<span class="flag live">Live</span>'
    : st === 'down'
      ? '<div class="down"><span>Live data is unavailable. Showing sample data.</span><button type="button">Try again</button></div>'
      : '<span class="flag">Sample data</span>';

// a seeded random walk stands in for the sample candles
const walk = (n, seed) => {
  let s = seed;
  let v = 50;
  return Array.from({ length: n }, () => {
    s = (s * 16807) % 2147483647;
    v += (s / 2147483647 - 0.49) * 6;
    return v;
  });
};
const line = (vals) => {
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const pts = vals.map(
    (v, i) =>
      `${((i / (vals.length - 1)) * 100).toFixed(2)},${(38 - ((v - min) / (max - min || 1)) * 34).toFixed(2)}`,
  );
  return `<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="mg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffd479" stop-opacity=".35"/><stop offset="1" stop-color="#ffd479" stop-opacity="0"/></linearGradient></defs><polygon fill="url(#mg)" points="0,40 ${pts.join(' ')} 100,40"/><polyline fill="none" stroke="#ffd479" stroke-width="1.6" vector-effect="non-scaling-stroke" points="${pts.join(' ')}"/></svg>`;
};

const sampleFeed = {
  name: 'Sample space agency',
  handle: '@sample.example',
  text: 'Sample post: a sunrise over the Atlantic, seen from orbit. This text ships with the widget and is shown until the feed answers.',
  img: 'radial-gradient(circle at 78% 64%, #fff7d6 0 3%, #ffcf6b 4%, transparent 14%), radial-gradient(ellipse 150% 70% at 50% 118%, #0e3a8a 0 58%, #58a8ff 60%, #b9e0ff 61.5%, transparent 66%), linear-gradient(#01040f, #0a1a44)',
};

const looks = {
  'print-quote': () => `<h4>Print quote</h4><p class="sub">Posters on coated stock</p>
    <div class="cards"><label class="on"><b>A5</b>148 × 210</label><label><b>A4</b>210 × 297</label><label><b>A3</b>297 × 420</label></div>
    <div class="total"><span>100 copies</span><span class="odo"><span>€</span><span>3</span><span>8</span><span>.</span><span>4</span><span>0</span></span></div>`,
  'moon-dial':
    () => `<div class="rings"><div class="moon"></div><span class="knob"></span></div><h4>First quarter</h4><p class="sub">day 9 of 29 · 57% lit · approximate</p>
    <div class="ctl"><button type="button">‹</button><button type="button" class="today">Today</button><button type="button">›</button><button type="button">N</button></div>`,
  'proof-clock':
    () => `<div class="label">Country loaf</div><div class="arch"><small>Starts in</small><b>01:59:57</b><small>loaf out at 11:42 AM</small></div>
    <div class="stages"><span>Autolyse</span><span class="on">Bulk</span><span>Shape</span><span>Proof</span><span>Bake</span></div>
    <div class="temp"><span>Kitchen</span><b>24 °C</b></div><div class="track"><i></i><b></b></div>`,
  'row-counter':
    () => `<div class="top"><span>Raglan sleeve</span><button type="button" aria-label="Undo">↺</button></div>
    <div class="tap"><b>0</b><small>tap for a row</small></div><div class="dots"><i class="on"></i><i></i><i></i><i></i><i></i><i></i></div><div class="foot">Repeat 1 · next starts at row 7</div>`,
  'feed-lamp':
    () => `<div class="tabs"><span class="on">KILN 2</span><span>KILN 1</span><span>GLAZE</span></div>
    <div class="state"><span class="lamp"></span><div><b>Kiln is done</b><small>Fired at 14:20 · 200 · attempt 1 of 3</small></div></div>
    <div class="meta"><span>checked 12 s ago</span><button type="button">RETRY</button></div>`,
  'morse-key':
    () => `<div class="hd"><span>SHIFT SIGNAL</span><span>12 WPM</span></div><div class="out">SOS_</div><div class="tape" aria-label="dot dot dot, dash dash dash, dot dot dot">${'sss lll sss'
      .split('')
      .map((c) => (c === ' ' ? '<b></b>' : `<i class="${c}"></i>`))
      .join('')}</div>
    <button type="button" class="key">HOLD TO SEND</button><div class="note">short is a dot, long is a dash</div>`,
  'fret-map': () => `<h4>E blues</h4><div class="sub">drop D tuning · frets 0 to 8</div>
    <div class="keys"><span>A</span><span>C</span><span>D</span><span class="on">E</span><span>G</span></div>
    <div class="frets">${Array.from({ length: 48 }, (_, i) => `<i class="${[0, 18, 37].includes(i) ? 'r' : [3, 6, 10, 13, 21, 24, 27, 30, 34, 40, 43, 46].includes(i) ? 'n' : ''}">${[0, 18, 37].includes(i) ? 'E' : ''}</i>`).join('')}</div>`,
  'clue-box':
    () => `<div class="kind">Crossword clue · 5 letters</div><h4>What a baker kneads</h4><div class="len">(5)</div>
    <div class="cells"><span>D</span><span>O</span><span class="e"></span><span class="e"></span><span class="e"></span></div>
    <div class="acts"><button type="button">Check</button><u>Reveal</u></div>`,
  'market-chart': (st, live) => {
    const v = live?.prices ?? walk(96, 7);
    const px = live?.last ?? 97210.4;
    const ch = live ? ((v[v.length - 1] - v[0]) / v[0]) * 100 : 1.82;
    return `<div class="hd"><span>BTC / USD</span><span class="rng"><span class="on">1D</span><span>1W</span><span>1M</span></span></div>
    <div class="px">${px.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}</div><div class="ch${ch >= 0 ? ' up' : ''}">${ch >= 0 ? '+' : ''}${ch.toFixed(2)}% · 1D</div>
    ${line(v)}<div class="src">${st === 'live' ? `Coinbase Exchange · updated ${live?.time ?? ''}` : 'Coinbase Exchange'}</div>${flag(st)}`;
  },
  'rate-swap':
    () => `<div class="lbl">You send</div><div class="field"><span>100</span><b>EUR</b></div><div class="swap">⇅</div>
    <div class="lbl">They get</div><div class="res">2,430 <span>CZK</span></div><div class="note">1 EUR = 24.30 CZK · sample rate</div>`,
  'project-card':
    () => `<div class="kind">FEATURED PROJECT</div><h4>Build with ECMact</h4><p>A reactive UI library for plain TypeScript and native Web Components.</p>
    <div class="tags"><span>TypeScript</span><span>Signals</span><span>MIT</span></div><a href="#">Explore ECMact ↗</a>`,
  'pin-pad':
    () => `<div class="hd">FOUR-DIGIT CODE</div><div class="dots"><i class="f"></i><i class="f"></i><i></i><i></i></div>
    <div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k) => `<span${k === '⌫' ? ' class="x"' : k === '' ? ' class="gap"' : ''}>${k}</span>`).join('')}</div><div class="note">Demo input. No verification or storage.</div>`,
  'weather-strip':
    () => `<div class="city"><span class="on">Prague</span><span>Helsinki</span><span>Lisbon</span></div>
    <div class="now"><b>2°</b><div><small>Overcast</small><small>High 4° · Low −1°</small></div></div>
    <div class="days"><span class="on">Mon<b>2°</b></span><span>Tue<b>4°</b></span><span>Wed<b>1°</b></span><span>Thu<b>−2°</b></span><span>Fri<b>3°</b></span></div>`,
  'code-sheet':
    () => `<div class="tabs"><span class="on">main.ts</span><span>app.ts</span><button type="button">Copy</button></div>
<pre><span class="k">import</span> { mount, signal, tags }
  <span class="k">from</span> <span class="s">'ecmact'</span>;

<span class="k">const</span> count = <span class="f">signal</span>(0);

<span class="f">mount</span>(<span class="s">'#app'</span>, tags.<span class="f">button</span>(
  { onclick: () =&gt; count.value++ },
  () =&gt; <span class="s">\`Clicked \${count.value}\`</span>,
));</pre>`,
  'mail-slip':
    () => `<div class="kind">Newsletter</div><h4>One short letter when a release lands</h4><p>No tracking, unsubscribe in one click.</p>
    <div class="form"><span>you@example.com</span><button type="button">Subscribe</button></div><div class="note">Demo only. No email is sent.</div>`,
  'sky-feed': (st, live) => {
    const f = live?.post ?? sampleFeed;
    const av = live?.post?.avatar
      ? `background-image:url('${live.post.avatar}')`
      : 'background:#fff;color:#0a7cff';
    const img = live?.post?.img
      ? `background-image:url('${live.post.img}')`
      : `background:${sampleFeed.img}`;
    return `<div class="hd"><span class="av" style="${av}">${live?.post?.avatar ? '' : 'S'}</span><div class="who"><b>${f.name}</b><small>${f.handle}</small></div></div>
    <div class="img" style="${img}"></div><p class="txt">${f.text}</p>
    <div class="ft"><span>${live?.post?.date ?? 'Sample post'} · 1 of 10</span><span class="arr"><button type="button" aria-label="Previous post">←</button><button type="button" aria-label="Next post">→</button></span></div>${flag(st)}`;
  },
  'blog-roll': () => `<h4>From the blog</h4>
    <a class="row"><b><u>Working with native Web Components</u></b><small>Dec 2 · 6 min read</small></a>
    <a class="row"><b>Signals without a scheduler</b><small>Nov 18 · 4 min read</small></a>
    <a class="row"><b>A router in the DOM</b><small>Nov 3 · 7 min read</small></a>`,
  'news-wire': () => `<div class="kind">RELEASE NOTES</div><h4>ECMact updates</h4>
    <div class="tl"><div><b>3.2</b><small>Standalone applications</small></div><div><b>3.1.2</b><small>Fixes in the router</small></div><div><b>3.1</b><small>Resources and route data</small></div></div><a href="#">View releases ↗</a>`,
  'now-playing': (
    st,
  ) => `<div class="hd"><span class="disc"></span><div><b>Now playing</b><small>em-spotify-widget · sandboxed frame</small></div></div>
    <div class="player">${st === 'live' ? '<iframe src="https://spotify-widget.eternalvision.cc/embed" sandbox="allow-scripts allow-same-origin allow-popups" loading="lazy" title="Spotify player"></iframe>' : '<div class="np"><span>Not playing</span><i></i></div>'}</div>${flag(st)}`,
  'film-strip': (
    st,
  ) => `<h4>Sample video · CC0</h4><div class="vid">${st === 'live' ? '<video src="https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4" muted playsinline preload="metadata"></video>' : '<div class="still"><span aria-hidden="true">▶</span><small>flower.mp4 · 0:05</small></div>'}</div>
    <div class="ctl"><button type="button">Play</button><span class="bar"><i></i></span><button type="button">Mute</button></div><div class="src">${st === 'live' ? 'interactive-examples.mdn.mozilla.net' : 'the video loads when you press Play'}</div>${flag(st)}`,
  'name-badge':
    () => `<span class="hello">HELLO, MY NAME IS</span><div class="row"><span class="av">SN</span><div><b>Sample Name</b><small>Front-end engineer · sample</small></div></div>
    <div class="acts"><span>View portfolio ↗</span><span>Flip</span></div>`,
  'link-tree': () =>
    `<h4>Find me elsewhere</h4><p>Code, work and music.</p><div class="icons"><a href="#">GH</a><a href="#">PF</a><a href="#">SP</a><a href="#">npm</a></div>`,
};

const glass = {
  'market-chart': 'glass-bg',
  'weather-strip': 'glass-bg sky',
  'now-playing': 'glass-bg vinyl',
};

window.renderLook = (id, st = 'sample', live) => {
  const html = `<div class="wg wg-${id}" data-look="${id}">${looks[id](st, live)}</div>`;
  return glass[id] ? `<div class="${glass[id]}">${html}</div>` : html;
};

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
