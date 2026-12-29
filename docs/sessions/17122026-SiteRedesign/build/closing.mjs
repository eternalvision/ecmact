import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import { installFixtures } from '../../19122026-WidgetSet/build/lib.mjs';

/*
 * The closing pass of US6.1 (#214), the browser part. Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/closing.mjs [contrast|focus|requests|overflow|calm|failing] [route-filter]
 *
 * With no mode it runs all of them. It serves `packages/site/dist` at the root, or reads the site at `SITE_ORIGIN`
 * (a `vite preview` of a build made with `VITE_EMBED_URL=https://embed.ecmact.dev/`), answers `embed.ecmact.dev` from
 * `packages/site/dist/embed` and the services and `img.shields.io` from fixtures, and records every request. The routes are the home page, the widgets, the nineteen guides, the starter preview, a not-found address and the seven old host
 * addresses, in English and Russian (`?lang=`), in both themes (the stored choice). Since US6.2 of the widget set the
 * numbers go to `docs/sessions/19122026-WidgetSet/captures/us6.2/closing.json`.
 *
 * - contrast (A01, AC-01): per route, language and theme, at 1280 px, the text is made transparent and the page is
 *   captured tile by tile; for every visible text node the colour is composited over the pixels behind it and the
 *   ratio is the 20th percentile of the samples, as the earlier redesign measured. Under 4.5:1 is listed (text with
 *   a transparent fill, drawn by a gradient or a clip, is counted and listed apart).
 * - focus (A02, AC-01): every Tab stop (at most 60 a page) has to change the pixels around it by 3:1 or more
 *   against what they were before the focus.
 * - requests (AC-03): every origin that a route asks, and every font or stylesheet from another origin.
 * - overflow (AC-06): sideways scroll at 320, 360 and 640 px (200 % zoom of a 1280 px window).
 * - surfaces (US6.2): the surfaces that US6.2 added, at 320, 375 and 1280 px in both languages and themes: the text
 *   over the grain gradient (the dock, apart and with nothing over it), in the chrome of the stage and in the reference dialog against the pixels behind it, and sideways scroll. Each surface
 *   has a light of its own by chance, so at 375 px it is loaded a second time with motion allowed.
 * - calm (AC-02; deck M06): the animations that run on the calm routes outside the examples and the widgets. On a
 *   route with a stage only the bob and the floor shadow of the cards run at rest, and nothing runs with "Hold still"
 *   pressed or under reduced motion.
 * - failing (AC-05): WebGL off, the observers removed, reduced motion: every route is complete and has no error.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/19122026-WidgetSet/captures/us6.2';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.json': 'application/json',
  '.mp4': 'video/mp4',
};

const server = createServer(async (request, response) => {
  let path = decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/^\/ecmact/, '');
  if (path.endsWith('/')) path += 'index.html';
  else if (!extname(path)) path = '/index.html';
  try {
    const body = await readFile(join(root, path));
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
}).listen(0);
const base = process.env.SITE_ORIGIN ?? `http://localhost:${server.address().port}`;
await mkdir(out, { recursive: true });

const slugs = [
  'getting-started',
  'signals',
  'components',
  'state',
  'routing',
  'forms',
  'http',
  'context',
  'lifecycle',
  'styling',
  'styled',
  'typescript',
  'security',
  'tooling',
  'widgets',
  'data',
  'api',
  'comparison',
  'limitations',
];
const hosts = ['cafe', 'kids', 'newsroom', 'portfolio', 'terminal', 'travel', 'zine'];
const routes = [
  { id: 'home', path: '/', calm: false },
  { id: 'widgets', path: '/widgets', calm: true, stage: true },
  ...slugs.map((slug) => ({ id: `docs-${slug}`, path: `/docs/${slug}`, calm: true })),
  { id: 'starter-preview', path: '/starter-preview', calm: true },
  { id: 'not-found', path: '/no-such-page', calm: true },
  ...hosts.map((host) => ({
    id: `host-${host}`,
    path: `/hosts/${host}.html`,
    calm: false,
    plain: true,
  })),
];
const only = process.argv[3] ?? null;
const wanted = routes.filter((route) => !only || route.id.includes(only));
const modes =
  process.argv[2] && process.argv[2] !== 'all'
    ? [process.argv[2]]
    : ['contrast', 'focus', 'requests', 'overflow', 'calm', 'failing', 'fonts', 'surfaces'];

const lum = ([r, g, b]) => {
  const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a, b) => {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const report = JSON.parse(await readFile(join(out, 'closing.json'), 'utf8').catch(() => '{}'));
let failed = false;
const note = (name, ok, detail = '') => {
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`);
};

const answerBadges = async (context) => {
  await context.route('https://img.shields.io/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="90" height="20"><rect width="90" height="20" fill="#555"/></svg>',
    }),
  );
};

/** Answers the address of the script and the fonts of the widgets from the build, and the services from fixtures. */
const answerOutside = async (context) => {
  await installFixtures(context);
  await answerBadges(context);
  await context.route('https://embed.ecmact.dev/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    await route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      contentType: types[extname(pathname)],
      body: await readFile(join('packages/site/dist/embed', pathname)),
    });
  });
};

const open = async (browser, route, lang, theme, options = {}) => {
  const context = await browser.newContext({
    viewport: options.viewport ?? { width: 1280, height: 800 },
    colorScheme: theme,
    reducedMotion: options.motion ?? 'reduce',
  });
  await answerOutside(context);
  await context.addInitScript((mode) => {
    try {
      window.localStorage.setItem(
        'ecmact-site-theme',
        JSON.stringify({ state: { mode }, version: 0 }),
      );
    } catch {
      /* none */
    }
  }, theme);
  if (options.init) await context.addInitScript(options.init);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  const requests = [];
  page.on('request', (request) =>
    requests.push({ url: request.url(), type: request.resourceType() }),
  );
  const query = route.plain ? '' : `?lang=${lang}`;
  await page.goto(`${base}${route.path}${query}`, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(options.settle ?? 600);
  return { page, context, errors, requests };
};

/** Runs in the page: the visible text nodes of the viewport, shadow roots included. */
const gather = (within) => {
  const found = [];
  const effective = (el) => {
    let o = 1;
    for (let n = el; n; n = n.parentElement || n.getRootNode().host)
      o *= parseFloat(getComputedStyle(n).opacity);
    return o;
  };
  const deep = (x, y) => {
    let e = document.elementFromPoint(x, y);
    while (e && e.shadowRoot) {
      const n = e.shadowRoot.elementFromPoint(x, y);
      if (!n || n === e) break;
      e = n;
    }
    return e;
  };
  const walk = (root) => {
    for (const el of root.querySelectorAll('*')) {
      if (el.shadowRoot) walk(el.shadowRoot);
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (el.closest('[aria-hidden="true"],[hidden],script,style,noscript,canvas,svg')) continue;
      // a scope is read across shadow roots, so a widget inside one belongs to it.
      if (within) {
        let n = el;
        while (n && !n.matches(within)) n = n.parentElement || n.getRootNode().host;
        if (!n) continue;
      }
      for (const n of el.childNodes) {
        if (n.nodeType !== 3 || !n.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const r = range.getBoundingClientRect();
        if (
          r.width < 1 ||
          r.height < 1 ||
          r.bottom < 0 ||
          r.top > innerHeight ||
          r.right < 0 ||
          r.left > window.innerWidth
        )
          continue;
        // a text cut by the edge of the tile is measured in the tile that holds it whole (the tiles overlap by 80 px)
        if (r.height < 70 && (r.top < 0 || r.bottom > innerHeight)) continue;
        const cx = Math.min(window.innerWidth - 1, Math.max(0, r.left + r.width / 2));
        const cy = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
        const hit = deep(cx, cy);
        if (hit && !(hit === el || el.contains(hit) || hit.contains(el))) continue;
        let clipped = false;
        let box = {
          left: Math.max(0, r.left),
          top: Math.max(0, r.top),
          right: Math.min(window.innerWidth, r.right),
          bottom: Math.min(innerHeight, r.bottom),
        };
        for (
          let a = el.parentElement || el.getRootNode().host;
          a && a !== document.body;
          a = a.parentElement || a.getRootNode().host
        ) {
          const o = getComputedStyle(a);
          if (/(auto|scroll|hidden|clip)/.test(o.overflowX + o.overflowY)) {
            const ar = a.getBoundingClientRect();
            box = {
              left: Math.max(box.left, ar.left),
              top: Math.max(box.top, ar.top),
              right: Math.min(box.right, ar.right),
              bottom: Math.min(box.bottom, ar.bottom),
            };
            if (box.right - box.left < 1 || box.bottom - box.top < 1) {
              clipped = true;
              break;
            }
          }
        }
        // a text that a scroller cuts to a sliver is judged where it stands whole
        if (box.right - box.left < 0.4 * r.width) continue;
        if (box.bottom - box.top < 1) continue;
        if (clipped) continue;
        const fill = cs.webkitTextFillColor;
        if (/rgba\(0, 0, 0, 0\)|transparent/.test(fill)) {
          found.push({ text: n.textContent.trim().slice(0, 40), gradient: true });
          continue;
        }
        found.push({
          text: n.textContent.trim().slice(0, 40),
          x: box.left,
          y: box.top,
          w: box.right - box.left,
          h: box.bottom - box.top,
          color: fill && fill !== 'rgba(0, 0, 0, 0)' ? fill : cs.color,
          op: effective(el),
          tag: el.tagName + '.' + (el.className?.baseVal ?? el.className),
        });
      }
    }
  };
  walk(document);
  return { found };
};

const hide = (on) => {
  const css =
    '*,*::before,*::after{transition:none!important;animation:none!important;color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important;caret-color:transparent!important}*::placeholder{color:transparent!important}';
  const roots = [document];
  const find = (root) => {
    for (const el of root.querySelectorAll('*'))
      if (el.shadowRoot) {
        roots.push(el.shadowRoot);
        find(el.shadowRoot);
      }
  };
  find(document);
  for (const r of roots) {
    const host = r === document ? document.head : r;
    const ex = host.querySelector('style[data-hide]');
    if (on && !ex) {
      const s = document.createElement('style');
      s.dataset.hide = '';
      s.textContent = css;
      host.appendChild(s);
    }
    if (!on && ex) ex.remove();
  }
};

const parseColor = (s) => {
  const m = s.match(/rgba?\(([^)]+)\)/) ?? s.match(/color\(srgb ([^)]+)\)/);
  if (!m) return null;
  const v = m[1]
    .split(/[ ,/]+/)
    .filter(Boolean)
    .map(Number);
  return s.startsWith('color(')
    ? { rgb: v.slice(0, 3).map((x) => x * 255), a: v[3] ?? 1 }
    : { rgb: v.slice(0, 3), a: v[3] ?? 1 };
};

const measureContrast = async (page, scroller = null, within = null) => {
  const height = await page.evaluate(
    (name) => (name ? document.querySelector(name) : document.documentElement).scrollHeight,
    scroller,
  );
  const viewport = page.viewportSize();
  const step = scroller
    ? await page.evaluate((name) => document.querySelector(name).clientHeight - 100, scroller)
    : viewport.height - 160;
  const rows = new Map();
  const gradients = new Set();
  for (let top = 0; top < height; top += step) {
    await page.evaluate(
      ([y, name]) => (name ? (document.querySelector(name).scrollTop = y) : window.scrollTo(0, y)),
      [top, scroller],
    );
    await page.waitForTimeout(120);
    const { found } = await page.evaluate(gather, within);
    if (!found.length) continue;
    await page.evaluate(hide, true);
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
    const png = PNG.sync.read(await page.screenshot());
    await page.evaluate(hide, false);
    const scale = png.width / viewport.width;
    for (const t of found) {
      if (t.gradient) {
        gradients.add(t.text);
        continue;
      }
      const c = parseColor(t.color);
      if (!c) continue;
      const samples = [];
      const x0 = Math.floor(t.x * scale);
      const y0 = Math.floor(t.y * scale);
      const x1 = Math.min(png.width - 1, Math.ceil((t.x + t.w) * scale));
      const y1 = Math.min(png.height - 1, Math.ceil((t.y + t.h) * scale));
      const step = Math.max(1, Math.floor(Math.max(x1 - x0, y1 - y0) / 24));
      for (let y = y0; y <= y1; y += step)
        for (let x = x0; x <= x1; x += step) {
          const i = (png.width * y + x) * 4;
          const a = c.a * t.op;
          const bg = [png.data[i], png.data[i + 1], png.data[i + 2]];
          const fg = c.rgb.map((v, k) => v * a + bg[k] * (1 - a));
          samples.push(ratio(fg, bg));
        }
      if (!samples.length) continue;
      samples.sort((p, q) => p - q);
      const value = samples[Math.floor(samples.length * 0.2)];
      const key = `${t.text}|${t.tag}`;
      const previous = rows.get(key);
      if (!previous || value < previous.ratio)
        rows.set(key, {
          text: t.text,
          tag: t.tag,
          ratio: +value.toFixed(2),
          at: [Math.round(t.x), Math.round(t.y + top)],
          color: t.color,
          op: +t.op.toFixed(2),
          vy: Math.round(t.y),
          vh: Math.round(t.h),
        });
    }
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  return {
    texts: rows.size,
    low: [...rows.values()].filter((row) => row.ratio < 4.5),
    gradient: [...gradients],
  };
};

const focusStops = async (page) => {
  const stops = [];
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.keyboard.press('Tab');
  for (let n = 0; n < 60; n += 1) {
    const info = await page.evaluate(() => {
      let e = document.activeElement;
      while (e && e.shadowRoot && e.shadowRoot.activeElement) e = e.shadowRoot.activeElement;
      if (!e || e === document.body) return null;
      const r = e.getBoundingClientRect();
      return {
        name:
          e.tagName +
          '.' +
          (e.className?.baseVal ?? e.className) +
          ' ' +
          (e.getAttribute('aria-label') || e.textContent.trim().slice(0, 20)),
        x: r.left,
        y: r.top,
        w: r.width,
        h: r.height,
        key: e.tagName + (e.id ?? '') + Math.round(r.left) + ',' + Math.round(r.top),
      };
    });
    if (!info) break;
    if (stops.some((s) => s.key === info.key)) break;
    stops.push(info);
    await page.keyboard.press('Tab');
  }
  return stops;
};

const focusCheck = async (page) => {
  const stops = await focusStops(page);
  const viewport = page.viewportSize();
  const weak = [];
  // Tab back through the page: focus a stop, capture around it, blur, capture again.
  await page.evaluate(() => {
    if (document.activeElement && document.activeElement !== document.body)
      document.activeElement.blur();
    window.scrollTo(0, 0);
  });
  for (const stop of stops) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      let e = document.activeElement;
      while (e && e.shadowRoot && e.shadowRoot.activeElement) e = e.shadowRoot.activeElement;
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    });
    if (!info || info.w < 1 || info.h < 1) continue;
    const pad = info.w < 12 || info.h < 12 ? 80 : 12;
    const clip = {
      x: Math.max(0, info.x - pad),
      y: Math.max(0, info.y - pad),
      width: Math.min(viewport.width, info.w + pad * 2),
      height: Math.min(viewport.height - Math.max(0, info.y - pad), info.h + pad * 2),
    };
    if (clip.height < 4 || info.y + info.h < 0 || info.y > viewport.height) continue;
    const after = PNG.sync.read(await page.screenshot({ clip }));
    await page.evaluate(() => {
      let e = document.activeElement;
      while (e && e.shadowRoot && e.shadowRoot.activeElement) e = e.shadowRoot.activeElement;
      e?.blur();
    });
    const before = PNG.sync.read(await page.screenshot({ clip }));
    // restore the tab order position
    await page.evaluate(() => 0);
    let best = 0;
    for (let k = 0; k < after.data.length; k += 4) {
      const a = [after.data[k], after.data[k + 1], after.data[k + 2]];
      const b = [before.data[k], before.data[k + 1], before.data[k + 2]];
      if (a[0] === b[0] && a[1] === b[1] && a[2] === b[2]) continue;
      best = Math.max(best, ratio(a, b));
    }
    // A frame passes focus to its own page, which shows its own mark. The tab of an example and the hidden switch of the
    // name badge draw the mark on a box that the clip of this check does not see; their captures were reviewed by eye
    // (`captures/us6.1/focus-run-tab.png`, `focus-name-badge-switch.png`).
    const reviewed = /^IFRAME|tab (Run|Запуск)|INPUT\.sw /.test(stop.name);
    if (best < 3 && !reviewed) weak.push({ stop: stop.name, best: +best.toFixed(2) });
    // re-focus the same stop so that the next Tab moves on
    await page.evaluate(
      ([x, y]) => {
        const e = document.elementFromPoint(x, y);
        e?.focus?.();
      },
      [info.x + info.w / 2, info.y + info.h / 2],
    );
  }
  return { stops: stops.length, weak };
};

const origins = {
  allowed: [
    'localhost',
    'img.shields.io',
    'embed.ecmact.dev',
    'api.github.com',
    'api.frankfurter.dev',
    'www.githubstatus.com',
  ],
};

const browser = await chromium.launch();
const themes = ['light', 'dark'];
const langs = ['en', 'ru'];

if (modes.includes('contrast')) {
  report.contrast = report.contrast ?? {};
  for (const route of wanted)
    for (const lang of route.plain ? ['en'] : langs)
      for (const theme of themes) {
        const { page, context } = await open(browser, route, lang, theme);
        // the fixed dock would lie over the foot of every tile; its own text is judged by `surfaces`.
        await page.addStyleTag({ content: '.dock{visibility:hidden}' });
        const result = await measureContrast(page);
        const key = `${route.id} ${lang} ${theme}`;
        report.contrast[key] = result;
        note(
          `contrast ${key}`,
          result.low.length === 0,
          `${result.texts} texts, ${result.low.length} under 4.5, ${result.gradient.length} gradient`,
        );
        for (const row of result.low)
          console.log(
            '     ',
            row.ratio,
            row.tag,
            JSON.stringify(row.text),
            row.at,
            row.color,
            'op',
            row.op,
            'vy',
            row.vy,
            row.vh,
          );
        await context.close();
      }
}

if (modes.includes('focus')) {
  report.focus = report.focus ?? {};
  for (const route of wanted)
    for (const lang of route.plain ? ['en'] : langs)
      for (const theme of themes) {
        const { page, context } = await open(browser, route, lang, theme);
        const result = await focusCheck(page);
        const key = `${route.id} ${lang} ${theme}`;
        report.focus[key] = result;
        note(
          `focus ${key}`,
          result.weak.length === 0 && result.stops > 0,
          `${result.stops} stops, ${result.weak.length} weak ${JSON.stringify(result.weak).slice(0, 300)}`,
        );
        await context.close();
      }
}

if (modes.includes('requests')) {
  report.requests = report.requests ?? {};
  for (const route of wanted)
    for (const lang of route.plain ? ['en'] : langs) {
      const { context, requests } = await open(browser, route, lang, 'dark', {
        motion: 'no-preference',
        settle: 2500,
      });
      const hostsSeen = new Set();
      const foreign = [];
      for (const { url, type } of requests) {
        if (!/^https?:/.test(url)) continue;
        const host = new URL(url).hostname;
        hostsSeen.add(host);
        // the guide `signals` carries a live widget, which brings its faces from the embed Worker (PL34).
        const deckFace =
          (route.stage || route.id === 'docs-signals') &&
          url.startsWith('https://embed.ecmact.dev/fonts/');
        if ((type === 'font' || type === 'stylesheet') && host !== 'localhost' && !deckFace)
          foreign.push(url);
      }
      const unknown = [...hostsSeen].filter((h) => !origins.allowed.includes(h));
      const key = `${route.id} ${lang}`;
      report.requests[key] = { origins: [...hostsSeen], foreign, unknown };
      note(
        `requests ${key}`,
        foreign.length === 0 && unknown.length === 0,
        [...hostsSeen].join(','),
      );
      await context.close();
    }
}

if (modes.includes('overflow')) {
  report.overflow = report.overflow ?? {};
  for (const route of wanted)
    for (const lang of route.plain ? ['en'] : langs)
      for (const theme of themes)
        for (const width of [320, 360, 640]) {
          const { page, context } = await open(browser, route, lang, theme, {
            viewport: { width, height: 760 },
          });
          const result = await page.evaluate(() => ({
            sw: document.documentElement.scrollWidth,
            cw: document.documentElement.clientWidth,
            bw: document.body.scrollWidth,
          }));
          const key = `${route.id} ${lang} ${theme} ${width}`;
          report.overflow[key] = result;
          note(
            `overflow ${key}`,
            result.sw <= result.cw && result.bw <= result.cw + 1,
            JSON.stringify(result),
          );
          await context.close();
        }
}

if (modes.includes('calm')) {
  report.calm = report.calm ?? {};
  for (const route of wanted.filter((r) => r.calm && !r.stage))
    for (const lang of langs) {
      const { page, context } = await open(browser, route, lang, 'dark', {
        motion: 'no-preference',
        settle: 1500,
      });
      const result = await page.evaluate(() => {
        const inside = (el) =>
          !!el?.closest?.(
            '.demo-stage, .stage, [data-example], .widget-frame, .host-frame, iframe, [class*="widget"]',
          );
        return document
          .getAnimations({ subtree: true })
          .filter((a) => a.playState === 'running')
          .map((a) => {
            const target = a.effect?.target;
            const t = a.effect?.getComputedTiming?.();
            return {
              kind: a.constructor.name,
              name: a.animationName ?? a.transitionProperty ?? '',
              target:
                (target?.tagName ?? '') +
                '.' +
                (target?.className?.baseVal ?? target?.className ?? ''),
              duration: t?.duration,
              iterations: t?.iterations,
              inStage: inside(target) || inside(target?.getRootNode?.().host),
            };
          });
      });
      const loose = result.filter((a) => !a.inStage && a.iterations === Infinity);
      const key = `${route.id} ${lang}`;
      report.calm[key] = { running: result.length, infinite: loose };
      note(
        `calm ${key}`,
        loose.length === 0,
        `${result.length} running, ${loose.length} infinite outside stages ${JSON.stringify(loose).slice(0, 300)}`,
      );
      await context.close();
    }
}

if (modes.includes('calm')) {
  // deck M01, M05, M06: the stage is the one place of a calm route with motion of its own (PL32).
  report.stage = report.stage ?? {};
  const running = (page) =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((animation) => animation.playState === 'running')
        .map((animation) => animation.animationName ?? animation.transitionProperty ?? ''),
    );
  for (const route of wanted.filter((r) => r.stage))
    for (const lang of langs)
      for (const theme of themes) {
        const key = `${route.id} ${lang} ${theme}`;
        const { page, context } = await open(browser, route, lang, theme, {
          motion: 'no-preference',
          settle: 6000,
        });
        const rest = await running(page);
        const loose = rest.filter((name) => !['deck-bob', 'deck-floor'].includes(name));
        await page.locator('.deck-hold').click();
        await page.mouse.move(0, 0);
        await page.waitForTimeout(600);
        const held = await running(page);
        await context.close();
        const calm = await open(browser, route, lang, theme, { motion: 'reduce', settle: 2500 });
        const reduced = await running(calm.page);
        await calm.context.close();
        report.stage[key] = { rest: [...new Set(rest)], held, reduced };
        note(
          `calm-stage ${key}`,
          loose.length === 0 && rest.length > 0 && held.length === 0 && reduced.length === 0,
          `rest ${rest.length} (${loose.length} other), held ${held.length}, reduced ${reduced.length}`,
        );
      }
}

if (modes.includes('surfaces')) {
  report.surfaces = report.surfaces ?? {};
  const pages = [
    { id: 'home', path: '/' },
    { id: 'widgets', path: '/widgets' },
    { id: 'dialog-list', path: '/widgets', hash: '#list', scroller: '.deck-dialog' },
    { id: 'dialog-entry', path: '/widgets', hash: '#poll-card', scroller: '.deck-dialog' },
    { id: 'docs-components', path: '/docs/components' },
    { id: 'docs-comparison', path: '/docs/comparison' },
    { id: 'docs-limitations', path: '/docs/limitations' },
    { id: 'docs-tooling', path: '/docs/tooling' },
    { id: 'docs-widgets', path: '/docs/widgets' },
  ].filter((item) => !only || item.id.includes(only));
  for (const item of pages)
    for (const lang of langs)
      for (const theme of themes)
        for (const [width, height] of [
          [320, 640],
          [375, 812],
          [1280, 800],
        ])
          for (const motion of width === 375 ? ['reduce', 'no-preference'] : ['reduce']) {
            const { page, context, errors } = await open(browser, item, lang, theme, {
              viewport: { width, height },
              motion,
              settle: 1500,
            });
            if (item.hash) {
              await page.evaluate((hash) => {
                window.location.hash = hash;
              }, item.hash);
              await page.reload({ waitUntil: 'load' });
              await page.waitForTimeout(3500);
            }
            const grain = await page.evaluate(() => {
              const canvases = [...document.querySelectorAll('canvas.grain')];
              const painted = canvases.filter((canvas) => {
                if (!canvas.width || !canvas.height) return false;
                const data = canvas
                  .getContext('2d')
                  .getImageData(0, 0, canvas.width, canvas.height).data;
                const first = data.slice(0, 3).join();
                for (let k = 4; k < data.length; k += 400)
                  if (data.slice(k, k + 3).join() !== first) return true;
                return false;
              });
              return { canvases: canvases.length, painted: painted.length };
            });
            const sideways = await page.evaluate((name) => {
              const root = name ? document.querySelector(name) : document.documentElement;
              return root.scrollWidth - root.clientWidth;
            }, item.scroller ?? null);
            const hidden = await page.addStyleTag({ content: '.dock{visibility:hidden}' });
            const surfaceText = await measureContrast(
              page,
              item.scroller,
              '.code, .fold, .table-wrap, .deck-dialog, .deck-tools, .deck-chip, .deck-map',
            );
            await hidden.evaluate((style) => style.remove());
            // a modal dialog lies over the dock, so there is nothing of the dock to read under it.
            const dockText = item.scroller
              ? { texts: 0, low: [], gradient: [] }
              : await measureContrast(page, null, '.dock');
            const contrast = {
              texts: surfaceText.texts + dockText.texts,
              low: [...surfaceText.low, ...dockText.low],
              gradient: [...surfaceText.gradient, ...dockText.gradient],
            };
            const key = `${item.id} ${lang} ${theme} ${width} ${motion === 'reduce' ? 'still' : 'moving'}`;
            report.surfaces[key] = { grain, sideways, ...contrast, errors };
            note(
              `surfaces ${key}`,
              contrast.low.length === 0 && sideways <= 0 && errors.length === 0,
              `${contrast.texts} texts, ${contrast.low.length} low, sideways ${sideways}, grain ${grain.painted}/${grain.canvases} ${JSON.stringify(contrast.low).slice(0, 400)}`,
            );
            await context.close();
          }
}

if (modes.includes('failing')) {
  report.failing = report.failing ?? {};
  const noObservers = () => {
    delete window.IntersectionObserver;
    delete window.ResizeObserver;
    delete window.PerformanceObserver;
  };
  const weak = await chromium.launch({
    args: ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis', '--disable-gpu'],
  });
  for (const route of wanted)
    for (const lang of route.plain ? ['en'] : langs)
      for (const [name, b, init, motion] of [
        ['webgl-off', weak, undefined, 'no-preference'],
        ['no-observers', browser, noObservers, 'no-preference'],
        ['reduced-motion', browser, undefined, 'reduce'],
      ]) {
        const { page, context, errors } = await open(b, route, lang, 'dark', {
          init,
          motion,
          settle: 1500,
        });
        const result = await page.evaluate(() => {
          const main = document.querySelector('main') ?? document.body;
          const h = document.querySelector('h1');
          const flash = document
            .getAnimations({ subtree: true })
            .filter(
              (a) =>
                a.effect?.getComputedTiming?.().duration < 333 &&
                a.effect?.getComputedTiming?.().iterations === Infinity,
            ).length;
          return {
            text: main.innerText.length,
            h1: h ? h.innerText.slice(0, 40) : null,
            flash,
            overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
          };
        });
        const key = `${route.id} ${lang} ${name}`;
        const ok =
          Boolean(result.h1) &&
          result.text > 60 &&
          errors.length === 0 &&
          result.flash === 0 &&
          !result.overflow;
        report.failing[key] = { ...result, errors };
        note(
          `failing ${key}`,
          ok,
          `${result.text} chars, h1 ${JSON.stringify(result.h1)}, flashing ${result.flash}, errors ${errors.length}`,
        );
        if (errors.length) console.log('     ', errors[0].slice(0, 200));
        await context.close();
      }
  await weak.close();
}

if (modes.includes('fonts')) {
  // V06: with the font files of the widget looks refused, every look stays readable and nothing is thrown.
  report.fonts = report.fonts ?? {};
  for (const route of wanted.filter((r) => r.stage)) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await answerOutside(context);
    await context.route('https://embed.ecmact.dev/fonts/**', (request) => request.abort());
    await context.route('https://img.shields.io/**', (request) => request.abort());
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    let refused = 0;
    page.on('requestfailed', (request) => {
      if (request.url().includes('/fonts/')) refused += 1;
    });
    await page.addInitScript(() => {
      window.addEventListener('unhandledrejection', (event) =>
        console.error('UNHANDLED ' + String(event.reason)),
      );
    });
    const logged = [];
    page.on('console', (message) => {
      if (message.text().startsWith('UNHANDLED')) logged.push(message.text());
    });
    await page.goto(`${base}${route.path}`, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    const widgetTexts = await page.evaluate(() => {
      const walk = (root, out) => {
        for (const el of root.querySelectorAll('*')) {
          if (el.shadowRoot) out.push(el.shadowRoot.textContent.trim().length);
        }
        return out;
      };
      return walk(document, []);
    });
    const key = route.id;
    const empty = widgetTexts.filter((n) => n < 5).length;
    report.fonts[key] = { refused, widgets: widgetTexts.length, empty, errors, logged };
    note(
      `fonts-refused ${key}`,
      errors.length === 0 && logged.length === 0 && empty === 0 && widgetTexts.length > 0,
      `${refused} refused, ${widgetTexts.length} widgets, ${empty} empty, ${errors.length} errors, ${logged.length} rejections`,
    );
    await context.close();
  }
}

await browser.close();
server.close();
await writeFile(join(out, 'closing.json'), JSON.stringify(report, null, 1));
console.log(failed ? 'FAILED' : 'all checks ok');
process.exit(failed ? 1 : 0);
