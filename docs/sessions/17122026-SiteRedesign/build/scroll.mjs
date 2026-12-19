import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

/*
 * The browser check of US3.2 (the scroll motion of the home page). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/scroll.mjs [--trace]
 *
 * It serves `packages/site/dist` under `/ecmact/` and answers `img.shields.io` from a fixture. In the three engines
 * it checks, at 1280 and 360 px, the states of the word reveal at the end point of the rule and one step before it
 * (H04), the two end states of the fan and the hit test of the centre of every card (H11), the keyboard walk
 * through the fan, the end of the scroll, the rise of the closing call (M10), the pause control (M09), the reduced
 * motion (M04) and the sideways overflow (H09). In Chromium it takes the captures of W02, W03 and W15 into
 * `captures/us3.2/`. With `--trace` it also measures the scrolling by the method of section 7.7 (two profiles, five
 * runs each, no pointer) and writes `captures/us3.2/trace.json`; the shader of US3.3 does not exist yet, so the trace is the
 * trace of the CSS lights.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us3.2';
const withTrace = process.argv.includes('--trace');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
};

const server = createServer(async (request, response) => {
  let path = decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/^\/ecmact/, '');
  if (!extname(path)) path = '/index.html';
  try {
    const body = await readFile(join(root, path));
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
}).listen(0);
const base = `http://localhost:${server.address().port}/ecmact`;
const badge = (width) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20"><rect width="${width}" height="20" fill="#555"/></svg>`;

await mkdir(out, { recursive: true });
let failed = false;
const check = (name, ok, detail = '') => {
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`);
};

const sizes = { 1280: { width: 1280, height: 800 }, 360: { width: 360, height: 760 } };

/** Opens the home page in a fresh context. */
const open = async (browser, { width, theme = 'dark', lang = 'en', reduced = false, preset }) => {
  const context = await browser.newContext({
    viewport: sizes[width],
    colorScheme: theme,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  await context.addInitScript(
    ([mode, locale, paused]) => {
      window.localStorage.setItem(
        'ecmact-site-theme',
        JSON.stringify({ state: { mode }, version: 0 }),
      );
      window.localStorage.setItem(
        'ecmact-site-locale',
        JSON.stringify({ state: { locale }, version: 0 }),
      );
      if (paused) window.localStorage.setItem('ecmact-site-motion', 'paused');
    },
    [theme, lang, preset === 'paused'],
  );
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === 'img.shields.io') {
      return route.fulfill({ contentType: 'image/svg+xml', body: badge(90) });
    }
    return route.continue();
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return { context, page, errors };
};

/** Scrolls so that the top of `selector` is at `top` pixels from the top of the window. */
const placeTop = async (page, selector, top) => {
  await page.evaluate(
    ([sel, wanted]) => {
      const rect = document.querySelector(sel).getBoundingClientRect();
      window.scrollTo({ top: window.scrollY + rect.top - wanted, behavior: 'instant' });
    },
    [selector, top],
  );
  await page.waitForTimeout(150);
};

const litCount = (page) => page.evaluate(() => document.querySelectorAll('.reveal span.on').length);
const openValue = (page) =>
  page.evaluate(() => document.querySelector('.cards').style.getPropertyValue('--open'));

/** The hit test of the centre of every card: which card answers there. */
const hits = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.cards .cd')].map((card) => {
      const rect = card.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return hit?.closest('.cd') === card;
    }),
  );

for (const [name, engine] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
].filter(([name]) => !process.env.ONLY || process.env.ONLY === name)) {
  const browser = await engine.launch();
  for (const width of [1280, 360]) {
    const tag = `${name} ${width}`;
    const height = sizes[width].height;
    const { context, page, errors } = await open(browser, { width });
    check(
      `${tag} the motion is engaged`,
      (await page.evaluate(() => document.querySelector('main').dataset.motion)) === 'live',
    );
    // H04: the word reveal at the end point and one step before it.
    const words = await page.evaluate(() => document.querySelectorAll('.reveal span').length);
    await placeTop(page, '.reveal p', height);
    check(
      `${tag} no word lit while the paragraph is below the window`,
      (await litCount(page)) === 0,
    );
    await placeTop(page, '.reveal p', 0.223 * height + 3);
    const before = await litCount(page);
    await placeTop(page, '.reveal p', 0.22 * height - 3);
    const after = await litCount(page);
    check(
      `${tag} the last word is lit at 22% and not at 22.6%`,
      before === words - 1 && after === words,
      `${before}/${after} of ${words}`,
    );
    if (name === 'chromium') {
      await placeTop(page, '.reveal p', 0.5 * height);
      await page.screenshot({ path: `${out}/reveal-half-${width}.png` });
      await placeTop(page, '.reveal p', 0.12 * height);
      await page.screenshot({ path: `${out}/reveal-lit-${width}.png` });
    }
    // H05, H11: the fan at its two end states.
    await placeTop(page, '.cards', height - 200);
    const stackedHits = await hits(page);
    const stacked = await page.evaluate(() =>
      document.querySelector('.cards').hasAttribute('data-stacked'),
    );
    if (width === 1280) {
      check(
        `${tag} the fan is a stack: --open ${await openValue(page)}, only the top card is hit`,
        stacked && stackedHits.filter(Boolean).length === 1 && stackedHits.at(-1),
        JSON.stringify(stackedHits),
      );
      if (name === 'chromium') await page.screenshot({ path: `${out}/fan-stacked-${width}.png` });
      await placeTop(page, '.cards', 0.5 * height);
      if (name === 'chromium') await page.screenshot({ path: `${out}/fan-half-${width}.png` });
      await placeTop(page, '.cards', 0.15 * height);
      const openHits = await hits(page);
      check(
        `${tag} the fan is open and the centre of every card hits its own card`,
        (await openValue(page)) === '1' && openHits.every(Boolean),
        JSON.stringify(openHits),
      );
      if (name === 'chromium') await page.screenshot({ path: `${out}/fan-open-${width}.png` });
      // Just above the stacked threshold (--open 0.7) every centre is a target of its own.
      await placeTop(page, '.cards', 0.38 * height);
      const nearOpen = Number(await openValue(page));
      const nearHits = await hits(page);
      check(
        `${tag} the fan at --open ${nearOpen.toFixed(2)} is not stacked and every centre hits its own card`,
        nearOpen >= 0.7 && nearHits.every(Boolean),
        JSON.stringify(nearHits),
      );
      // A press on the top card of the stack follows its link: the fan does not move from under the pointer.
      await placeTop(page, '.cards', height - 200);
      const target = await page.evaluate(() => {
        const rect = document.querySelector('.cards .cd:last-child').getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      });
      await page.mouse.click(target.x, target.y);
      await page.waitForTimeout(300);
      check(
        `${tag} a mouse click on the top card of the stack leads to its entry`,
        page.url().endsWith('/widgets#clue-box'),
        page.url(),
      );
      await page.goto(`${base}/`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      // The keyboard walk: focus enters while the fan is stacked.
      await placeTop(page, '.cards', 0.35 * height);
      await page.evaluate(() => document.querySelector('.cards .cd').focus());
      await page.waitForTimeout(100);
      const walk = await page.evaluate(() => {
        const card = document.activeElement;
        const rect = card.getBoundingClientRect();
        const hit = document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
        );
        return {
          open: document.querySelector('.cards').style.getPropertyValue('--open'),
          top: hit?.closest('.cd') === card,
        };
      });
      check(
        `${tag} focus opens the fan at once, the focused card is on top`,
        walk.open === '1' && walk.top,
        JSON.stringify(walk),
      );
      const tabs = [];
      for (let i = 0; i < 4; i++) {
        // Safari does not Tab onto links unless Option is held.
        await page.keyboard.press(name === 'webkit' ? 'Alt+Tab' : 'Tab');
        tabs.push(
          await page.evaluate(() => {
            const card = document.activeElement.closest?.('.cd');
            if (!card) return false;
            const rect = card.getBoundingClientRect();
            return (
              document
                .elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
                ?.closest('.cd') === card
            );
          }),
        );
      }
      check(
        `${tag} Tab through the fan: every focused card is wholly hit at its centre`,
        tabs.every(Boolean),
        JSON.stringify(tabs),
      );
      await page.evaluate(() => document.activeElement.blur());
    } else {
      const flat = await page.evaluate(() => {
        const cards = document.querySelector('.cards');
        return {
          transform: getComputedStyle(cards.querySelector('.cd')).transform,
          overflow: getComputedStyle(cards).overflowX,
          snap: getComputedStyle(cards).scrollSnapType,
        };
      });
      check(
        `${tag} the fan is a flat snap row`,
        flat.transform === 'none' && flat.overflow === 'auto' && flat.snap.startsWith('x'),
        JSON.stringify(flat),
      );
      if (name === 'chromium') await page.screenshot({ path: `${out}/fan-flat-${width}.png` });
    }
    // The end of the scroll: every word lit wherever the paragraph stands.
    await page.evaluate(() =>
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
    );
    await page.waitForTimeout(200);
    check(`${tag} at the end of the page every word is lit`, (await litCount(page)) === words);
    // M10: the closing call has risen and is usable.
    await page.waitForTimeout(1500);
    const rise = await page.evaluate(() => ({
      state: document.querySelector('.closing').dataset.rise,
      opacities: [...document.querySelectorAll('.closing > *')].map(
        (el) => getComputedStyle(el).opacity,
      ),
    }));
    check(
      `${tag} the closing call has risen`,
      rise.state === 'in' && rise.opacities.every((v) => v === '1'),
      JSON.stringify(rise),
    );
    if (name === 'chromium') await page.screenshot({ path: `${out}/closing-${width}.png` });
    // Back up: the reveal goes dark again.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(200);
    check(`${tag} back at the top no word is lit`, (await litCount(page)) === 0);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    check(`${tag} no sideways scroll`, overflow <= 0, String(overflow));
    check(`${tag} no page error`, errors.length === 0, errors.join('; '));
    // M09: the pause control.
    const control = page.locator('.cast button.pause');
    check(
      `${tag} the pause control is a named button, not pressed`,
      (await control.getAttribute('aria-pressed')) === 'false' &&
        (await control.innerText()) === 'Pause motion',
    );
    const running = () =>
      page.evaluate(
        () =>
          document
            .getAnimations()
            .filter((a) => a.playState === 'running' && a.effect?.target?.closest?.('.melt'))
            .length,
      );
    check(
      `${tag} the lights drift before the pause`,
      (await running()) === 3,
      String(await running()),
    );
    await control.focus();
    await page.keyboard.press('Space');
    check(
      `${tag} Space presses it: aria-pressed true and no light moves`,
      (await control.getAttribute('aria-pressed')) === 'true' && (await running()) === 0,
    );
    if (name === 'chromium') {
      await placeTop(page, '.cast', height - 1);
      await page.evaluate(() =>
        window.scrollTo({
          top: document.querySelector('.cast').offsetHeight - innerHeight + 60,
          behavior: 'instant',
        }),
      );
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${out}/pause-${width}.png` });
    }
    await page.reload({ waitUntil: 'networkidle' });
    check(
      `${tag} the choice survives a reload`,
      (await page.locator('.cast button.pause').getAttribute('aria-pressed')) === 'true' &&
        (await running()) === 0,
    );
    await context.close();
    // M04: reduced motion.
    const reduced = await open(browser, { width, reduced: true });
    const state = await reduced.page.evaluate(() => ({
      motion: document.querySelector('main').dataset.motion,
      lit: document.querySelectorAll('.reveal span.on').length,
      total: document.querySelectorAll('.reveal span').length,
      open: document.querySelector('.cards').style.getPropertyValue('--open'),
      rise: document.querySelector('.closing').dataset.rise,
      opacities: [...document.querySelectorAll('.closing > *')].map(
        (el) => getComputedStyle(el).opacity,
      ),
      behavior: getComputedStyle(document.documentElement).scrollBehavior,
      running: document
        .getAnimations()
        .filter((a) => a.playState === 'running' && a.effect?.target?.closest?.('.melt')).length,
    }));
    check(
      `${tag} reduced motion: all lit, fan open, closing in place, no smooth scroll, nothing runs`,
      state.motion === undefined &&
        state.lit === state.total &&
        state.open === '' &&
        state.rise === undefined &&
        state.opacities.every((v) => v === '1') &&
        state.behavior === 'auto' &&
        state.running === 0,
      JSON.stringify(state),
    );
    await reduced.context.close();
    // M08: no IntersectionObserver.
    const bare = await browser.newContext({ viewport: sizes[width] });
    await bare.addInitScript(() => {
      delete window.IntersectionObserver;
    });
    const barePage = await bare.newPage();
    await barePage.route('**/img.shields.io/**', (route) =>
      route.fulfill({ contentType: 'image/svg+xml', body: badge(90) }),
    );
    await barePage.goto(`${base}/`, { waitUntil: 'networkidle' });
    const missing = await barePage.evaluate(() => ({
      motion: document.querySelector('main').dataset.motion,
      lit: document.querySelectorAll('.reveal span.on').length,
      total: document.querySelectorAll('.reveal span').length,
      open: document.querySelector('.cards').style.getPropertyValue('--open'),
      opacities: [...document.querySelectorAll('.closing > *')].map(
        (el) => getComputedStyle(el).opacity,
      ),
    }));
    check(
      `${tag} no IntersectionObserver: all lit, fan open, closing call in place`,
      missing.motion === undefined &&
        missing.lit === missing.total &&
        missing.open === '' &&
        missing.opacities.every((v) => v === '1'),
      JSON.stringify(missing),
    );
    await bare.close();
  }
  await browser.close();
}

if (withTrace) {
  const browser = await chromium.launch();
  const result = {};
  for (const [profile, width, rate] of [
    ['1280', 1280, 1],
    ['360-cpu4', 360, 4],
  ]) {
    result[profile] = [];
    for (let run = 0; run < 5; run++) {
      const context = await browser.newContext({ viewport: sizes[width] });
      await context.addInitScript(() => {
        window.__m = { long: [], frames: [], shift: 0 };
        new PerformanceObserver((list) =>
          list.getEntries().forEach((e) => window.__m.long.push(e.duration)),
        ).observe({ type: 'longtask', buffered: true });
        new PerformanceObserver((list) =>
          list.getEntries().forEach((e) => {
            if (!e.hadRecentInput && e.startTime < 5000) window.__m.shift += e.value;
          }),
        ).observe({ type: 'layout-shift', buffered: true });
        let last = 0;
        const tick = (t) => {
          if (last) window.__m.frames.push(t - last);
          last = t;
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      await context.route('**/*', (route) => {
        const url = new URL(route.request().url());
        return url.hostname === 'img.shields.io'
          ? route.fulfill({ contentType: 'image/svg+xml', body: badge(90) })
          : route.continue();
      });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate });
      await page.goto(`${base}/`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() => {
        window.__m.long.length = 0;
        window.__m.frames.length = 0;
      });
      // Ten seconds down, five back. The pointer is not moved: the band it reacts to is the shader of US3.3.
      await page.evaluate(
        () =>
          new Promise((done) => {
            const end = document.documentElement.scrollHeight - innerHeight;
            const start = performance.now();
            const step = (now) => {
              const t = now - start;
              const y =
                t < 10000 ? (t / 10000) * end : Math.max(0, end - ((t - 10000) / 5000) * end);
              window.scrollTo({ top: y, behavior: 'instant' });
              if (t < 15000) requestAnimationFrame(step);
              else done();
            };
            requestAnimationFrame(step);
          }),
      );
      const m = await page.evaluate(() => window.__m);
      const sorted = [...m.frames].sort((a, b) => a - b);
      result[profile].push({
        longTasks: m.long.length,
        longest: Math.max(0, ...m.long),
        over20: m.frames.filter((f) => f > 20).length / m.frames.length,
        p95: sorted[Math.floor(sorted.length * 0.95)],
        shift: m.shift,
      });
      await context.close();
    }
    console.log(profile, JSON.stringify(result[profile]));
  }
  await browser.close();
  await writeFile(`${out}/trace.json`, JSON.stringify(result, null, 2));
}

server.close();
process.exit(failed ? 1 : 0);
