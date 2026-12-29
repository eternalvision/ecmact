import { createServer } from 'node:http';
import { mkdir, readFile, rename } from 'node:fs/promises';
import { extname, join } from 'node:path';
import {
  args,
  eachEngine,
  installFixtures,
  playwright,
  session,
  siteRoot,
  stamp,
  writeRecord,
} from './lib.mjs';
import { engineNames } from './lists.mjs';

/*
 * The public gallery after the flip (US6.2): the built site as the Workers build it, at `/widgets`. Build first:
 *
 *   VITE_EMBED_URL=https://embed.ecmact.dev/ npx vite build --outDir <folder>   (in packages/site)
 *   npx vite preview --port <port> --strictPort --outDir <folder>   (in packages/site)
 *   node docs/sessions/19122026-WidgetSet/build/public.mjs --origin http://localhost:<port>
 *     [--dist <folder>] [--only layout,walk,anchors,failures,noscript,services,requests,fonts,pause,captures,trace,grain] [--runs 3]
 *     [--engines chromium,firefox,webkit]
 *
 * `embed.ecmact.dev` is answered from `packages/site/dist/embed`, which a build writes; the services of the widgets
 * are answered by the fixtures. Without `--origin` the script serves `--dist` itself. Since D269 nothing stands under the stage: the
 * list and the reference are in a dialog, and since D268 there is no header. Every mode but `trace` and `captures` runs by default. `trace` is AC-19: run it with
 * nothing else running. The record goes to `measure/us6.2-<name>.json`, the pictures to `captures/us6.2/`.
 */
const options = args();
const dist = String(options.dist ?? `${siteRoot}/dist`);
const embed = `${siteRoot}/dist/embed`;
const engines = typeof options.engines === 'string' ? options.engines.split(',') : engineNames;
const modes =
  typeof options.only === 'string'
    ? options.only.split(',')
    : [
        'layout',
        'walk',
        'anchors',
        'failures',
        'noscript',
        'services',
        'requests',
        'fonts',
        'pause',
      ];
const folder = `${session}/captures/us6.2`;

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.json': 'application/json',
  '.mp3': 'audio/mpeg',
};
const server = createServer(async (request, response) => {
  let path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  if (path === '/' || !extname(path)) path = '/index.html';
  try {
    const body = await readFile(join(dist, path));
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
}).listen(0);
const origin =
  typeof options.origin === 'string' ? options.origin : `http://localhost:${server.address().port}`;

/**
 * Opens a page of the built site in a fresh context.
 *
 * @param {import('playwright').Browser} browser - The browser.
 * @param {object} how - The path, language, theme, window, script of the widgets and context options.
 */
const open = async (
  browser,
  {
    path = '/widgets',
    lang = 'en',
    theme = 'light',
    width = 1440,
    height = 900,
    script = 'served',
    fonts = true,
    refuse = false,
    context: more = {},
    init,
    wait = 4000,
    hash = '',
  } = {},
) => {
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme: theme,
    ...more,
  });
  const log = await installFixtures(context, { refuse });
  const embedded = [];
  await context.route('https://embed.ecmact.dev/**', async (route) => {
    const url = new URL(route.request().url());
    embedded.push(url.pathname);
    const isScript = url.pathname.endsWith('.js');
    if (isScript && script === 'refused') return route.abort();
    if (isScript && script === 'missing') return route.fulfill({ status: 404, body: '' });
    if (!isScript && !fonts) return route.abort();
    if (isScript && script === 'held') await new Promise((done) => setTimeout(done, 10_000));
    return route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      contentType: types[extname(url.pathname)],
      body: await readFile(join(embed, url.pathname)),
    });
  });
  if (theme)
    await context.addInitScript((mode) => {
      try {
        window.localStorage.setItem(
          'ecmact-site-theme',
          JSON.stringify({ state: { mode }, version: 0 }),
        );
      } catch {
        /* no storage */
      }
    }, theme);
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  const separator = path.includes('?') ? '&' : '?';
  // a held script holds the load event back, so such a page is only waited for up to its document.
  await page.goto(`${origin}${path}${separator}lang=${lang}${hash}`, {
    waitUntil: script === 'held' ? 'domcontentloaded' : 'load',
  });
  await page.waitForTimeout(wait);
  return { context, page, errors, log, embedded };
};

/** Reads the stage: the tags of the slots, the boxes, the least gap and what is cut. */
const readStage = (page) =>
  page.evaluate(() => {
    const slots = [...document.querySelectorAll('.deck-slot')];
    const boxes = slots.map((slot) =>
      (slot.querySelector('.deck-card, .deck-tile') ?? slot).getBoundingClientRect(),
    );
    let gap = Infinity;
    let pair = null;
    boxes.forEach((a, i) =>
      boxes.slice(i + 1).forEach((b, j) => {
        const next = Math.max(
          Math.max(a.left, b.left) - Math.min(a.right, b.right),
          Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom),
        );
        if (next < gap) [gap, pair] = [next, [i, i + 1 + j]];
      }),
    );
    const cut = [...document.querySelectorAll('.deck-tile')].flatMap((tile) => {
      const outer = tile.getBoundingClientRect();
      return [...tile.children].flatMap((child) => {
        const r = child.getBoundingClientRect();
        return r.left < outer.left - 1 || r.right > outer.right + 1 || r.bottom > outer.bottom + 1
          ? [child.localName]
          : [];
      });
    });
    return {
      tags: slots.map((slot) => slot.querySelector('[data-tag]')?.getAttribute('data-tag')),
      plain: document.querySelectorAll('deck-box').length,
      column: !!document.querySelector('.deck-stage[data-column]'),
      gap: Math.round(gap * 10) / 10,
      pair,
      cut,
      under: document.querySelectorAll('.deck-page > :not(deck-stage, dialog)').length,
      header: document.querySelectorAll('.site-header, .site-footer').length,
      dock: document.querySelectorAll('header.dock').length,
      info: document.querySelectorAll('.deck-info').length,
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      headline: document.querySelector('h1')?.textContent,
    };
  });

/** Reads what the dialog of the reference shows. */
const readDialog = (page) =>
  page.evaluate(() => {
    const dialog = document.querySelector('.deck-dialog');
    return {
      open: !!dialog?.open,
      list: dialog?.querySelectorAll('.deck-group li').length ?? 0,
      entries: dialog?.querySelectorAll('.widget-reference').length ?? 0,
      heading: dialog?.querySelector('h3')?.id ?? (dialog?.querySelector('#list') ? 'list' : null),
      sideways: dialog ? dialog.scrollWidth - dialog.clientWidth : 0,
      top: dialog?.getBoundingClientRect().top,
    };
  });

/** The tags in the order of the registry, read from the built list of the page. */
const registry = [
  ...(await readFile(`${siteRoot}/src/content/widgets.ts`, 'utf8')).matchAll(
    /^ {4}tag: '([^']+)'/gm,
  ),
].map((match) => match[1]);
const former = [
  ...(await readFile(`${siteRoot}/src/content/widgets.ts`, 'utf8')).matchAll(
    /^ {4}tag: '([^']+)'[\s\S]*?^ {4}former: \[([^\]]*)\]/gm,
  ),
].flatMap(([, tag, olds]) => [...olds.matchAll(/'([^']+)'/g)].map((old) => [old[1], tag]));
const retired = [
  ...(await readFile(`${siteRoot}/src/content/widgets.ts`, 'utf8'))
    .match(/retiredTags[^=]*=\s*\[([^\]]*)\]/)[1]
    .matchAll(/'([^']+)'/g),
].map((match) => match[1]);

const report = {};
let failures = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failures += 1;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`);
};

/**
 * Puts pictures side by side, each under its label, into one picture.
 *
 * @param {import('playwright').Browser} browser - The browser.
 * @param {string} name - The file name, without its extension.
 * @param {[string, Buffer][]} pictures - The labels and the pictures.
 */
const side = async (browser, name, pictures) => {
  const context = await browser.newContext({ deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.setContent(
    `<body style="margin:0;display:inline-flex;gap:24px;padding:16px;background:#808080;font:14px sans-serif">${pictures
      .map(
        ([label, picture]) =>
          `<figure style="margin:0"><figcaption style="padding:4px 0;color:#000">${label}</figcaption><img src="data:image/png;base64,${picture.toString('base64')}" style="display:block;zoom:.5"></figure>`,
      )
      .join('')}</body>`,
  );
  await page.locator('body').screenshot({ path: `${folder}/${name}.png` });
  await context.close();
};

const run = {
  /** AC-01, AC-03, AC-04: the stage and what stands under it, at every size. */
  async layout(browser, engine) {
    const out = {};
    const sizes = [
      [1440, 900],
      [1280, 600],
      [1024, 768],
      [760, 556],
      [759, 800],
      [640, 760],
      [360, 760],
      [320, 640],
    ];
    for (const lang of ['en', 'ru'])
      for (const theme of ['light', 'dark'])
        for (const [width, height] of lang === 'en' && theme === 'light' ? sizes : [sizes[0]]) {
          // reduced motion: the slots are measured where they rest, not where a bob has them.
          const { context, page, errors } = await open(browser, {
            lang,
            theme,
            width,
            height,
            context: { reducedMotion: 'reduce' },
          });
          const read = await readStage(page);
          const key = `${engine} ${lang} ${theme} ${width}x${height}`;
          const ok =
            errors.length === 0 &&
            read.tags.join() === registry.join() &&
            read.plain === 0 &&
            read.under === 0 &&
            read.header === 0 &&
            read.dock === 1 &&
            read.info === 28 &&
            read.gap >= 0 &&
            read.cut.length === 0 &&
            read.sideways <= 0 &&
            read.column === width < 760;
          out[key] = { ...read, tags: read.tags.length, errors };
          check(
            `layout ${key}`,
            ok,
            `gap ${read.gap} cut ${read.cut.length} sideways ${read.sideways} column ${read.column}`,
          );
          // the reference of every card, by its own button, and the list by "All widgets".
          const wrong = [];
          if (lang === 'en' ? theme === 'light' || width === 1440 : width === 1440) {
            await page.locator('.deck-all').dispatchEvent('click');
            const all = await readDialog(page);
            out[key].all = all;
            check(
              `dialog list ${key}`,
              all.open && all.list === 28 && all.sideways <= 0,
              JSON.stringify(all),
            );
            await page.locator('.deck-close').click();
            for (const tag of engine === 'chromium' && width === 1440 ? registry : [registry[0]]) {
              await page.locator(`.deck-slot:has(${tag}) .deck-info`).dispatchEvent('click');
              const one = await readDialog(page);
              if (!one.open || one.entries !== 1 || one.heading !== tag || one.sideways > 0)
                wrong.push(`${tag} ${JSON.stringify(one)}`);
              await page.keyboard.press('Escape');
            }
            const closed = await readDialog(page);
            check(`dialog entries ${key}`, wrong.length === 0 && !closed.open, wrong.join('; '));
          }
          await context.close();
        }
    return out;
  },

  /** AC-03: the Tab walk, and the wheel past the ends of the field. */
  async walk(browser, engine) {
    const { context, page } = await open(browser, {});
    const tab = engine === 'webkit' ? 'Alt+Tab' : 'Tab';
    const seen = [];
    const hidden = [];
    let left = false;
    for (let step = 0; step < 320; step += 1) {
      await page.keyboard.press(tab);
      const at = await page.evaluate(async () => {
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        let element = document.activeElement;
        const slot = element?.closest?.('.deck-slot');
        while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
        const stage = element && document.querySelector('.deck-stage');
        const inStage = !!document.activeElement?.closest?.('.deck-stage');
        const r = element?.getBoundingClientRect();
        const s = stage?.getBoundingClientRect();
        const visible =
          !slot || (r.right > s.left && r.left < s.right && r.bottom > s.top && r.top < s.bottom);
        return {
          inStage,
          tag: slot?.querySelector('[data-tag]')?.getAttribute('data-tag') ?? null,
          visible,
        };
      });
      if (at.tag && seen.at(-1) !== at.tag) seen.push(at.tag);
      if (at.tag && !at.visible) hidden.push(at.tag);
      if (seen.length === 28 && !at.inStage) {
        left = true;
        break;
      }
    }
    check(
      `walk ${engine} order`,
      seen.join() === registry.join(),
      `${seen.length} slots, ${new Set(seen).size} different`,
    );
    check(`walk ${engine} in view`, hidden.length === 0, hidden.join());
    check(`walk ${engine} leaves the stage`, left);
    // D269: the stage fills the page and nothing stands under it, so there is no page to scroll to (J16 superseded).
    const scrolled = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    check(`walk ${engine} nothing under the stage`, scrolled <= 0, `page overflows by ${scrolled}`);
    await context.close();
    return { seen: seen.length, hidden, left, scrolled };
  },

  /** AC-05: every anchor, new and old, lands on its entry. */
  async anchors(browser, engine) {
    const cases = [
      ...registry.map((tag) => [tag, tag]),
      ...former,
      ...retired.map((old) => [old, 'reference']),
    ];
    cases.push(['list', 'list'], ['reference', 'reference']);
    const wanted = engine === 'chromium' ? cases : [cases[3], former[0], [retired[0], 'reference']];
    const missed = [];
    for (const [hash, target] of wanted) {
      const { context, page } = await open(browser, {
        hash: `#${hash}`,
        wait: 2600,
        context: { reducedMotion: 'reduce' },
      });
      // the list, the head of the reference and a retired anchor open the list (D271).
      const sheetOnly = target === 'reference' || target === 'list';
      const at = await page.evaluate(
        (id) => {
          const element = document.getElementById(id);
          return {
            open: !!document.querySelector('.deck-dialog')?.open,
            top: element?.getBoundingClientRect().top,
          };
        },
        sheetOnly ? 'list' : target,
      );
      // Firefox jumps to the element that the address names once the page has loaded: an anchor that stands before the
      // head of the reference then shows that head, with the list above it.
      const jumped =
        engine === 'firefox' &&
        sheetOnly &&
        (await page.evaluate(() => {
          const top = document.getElementById('reference')?.getBoundingClientRect().top;
          return top !== undefined && top > 0 && top < window.innerHeight;
        }));
      if (!at.open || at.top === undefined || (!jumped && (at.top < -4 || at.top > 450)))
        missed.push(`${hash}->${target} at ${JSON.stringify(at)}`);
      await context.close();
    }
    check(`anchors ${engine}`, missed.length === 0, `${wanted.length} asked ${missed.join('; ')}`);
    return { asked: wanted.length, former: former.length, retired: retired.length, missed };
  },

  /** AC-12: the script refused, missing and held, and the fonts refused. */
  async failures(browser, engine) {
    const out = {};
    for (const script of ['refused', 'missing', 'held']) {
      const { context, page, errors } = await open(browser, {
        script,
        wait: 3200,
        init: () => {
          window.shifts = 0;
          try {
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries())
                if (!entry.hadRecentInput) window.shifts += entry.value;
            }).observe({ type: 'layout-shift', buffered: true });
          } catch {
            window.shifts = null;
          }
        },
      });
      const before = await readStage(page);
      await page.locator('.deck-all').dispatchEvent('click');
      const sheet = await readDialog(page);
      check(
        `script ${script} ${engine} list`,
        sheet.open && sheet.list === 28,
        JSON.stringify(sheet),
      );
      await page.keyboard.press('Escape');
      // the box is moved by its grip with the keys, and stays moved when a held script arrives.
      const grip = page.locator('.deck-grip').first();
      await grip.focus();
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(400);
      const places = () =>
        page.evaluate(() =>
          [...document.querySelectorAll('.deck-slot')].map(
            (slot) => `${slot.style.getPropertyValue('--x')} ${slot.style.getPropertyValue('--y')}`,
          ),
        );
      const moved = await places();
      const shiftBefore = await page.evaluate(() => window.shifts);
      let after = null;
      let placesAfter = moved;
      let shift = 0;
      if (script === 'held') {
        await page.waitForTimeout(9000);
        after = await readStage(page);
        placesAfter = await places();
        shift = (await page.evaluate(() => window.shifts)) - shiftBefore;
      }
      const ok =
        errors.length === 0 &&
        before.tags.length === 28 &&
        before.plain === 28 &&
        before.info === 28 &&
        (script !== 'held' ||
          (after.plain === 0 && placesAfter.join() === moved.join() && !(shift > 0.001)));
      check(
        `script ${script} ${engine}`,
        ok,
        `boxes ${before.plain}${after ? ` then ${after.plain}` : ''} shift ${shift}`,
      );
      out[script] = { before: before.plain, after: after?.plain, shift, errors };
      await context.close();
    }
    const { context, page, errors } = await open(browser, {
      fonts: false,
      context: { reducedMotion: 'reduce' },
    });
    const read = await readStage(page);
    check(`fonts refused ${engine}`, errors.length === 0 && read.plain === 0, `${errors.length}`);
    out.fonts = { errors };
    await context.close();
    return out;
  },

  /** AC-13: with every script off the noscript line and its link show. */
  async noscript(browser, engine) {
    const out = {};
    for (const path of ['/', '/widgets', '/examples']) {
      const { context, page } = await open(browser, {
        path,
        theme: null,
        context: { javaScriptEnabled: false },
        wait: 200,
      });
      const text = await page
        .locator('noscript')
        .first()
        .innerText()
        .catch(() => '');
      const link = page.getByRole('link', { name: 'README of the repository' });
      const visible = await link.isVisible();
      check(`noscript ${engine} ${path}`, visible, visible ? '' : text);
      out[path] = visible;
      if (path === '/widgets' && engine === 'chromium') {
        await mkdir(folder, { recursive: true });
        await page.screenshot({ path: `${folder}/noscript-widgets.png` });
      }
      await context.close();
    }
    return out;
  },

  /** AC-14: a service is asked when its widget comes into the part of the field that shows, and not before. */
  async services(browser, engine) {
    const hosts = ['api.github.com', 'api.frankfurter.dev'];
    const asked = (log) =>
      log.requests
        .map((entry) => new URL(entry.url).hostname)
        .filter((host) => hosts.includes(host));
    const out = {};
    for (const [name, width, height] of [
      ['stage', 1440, 900],
      ['column', 390, 844],
    ]) {
      const { context, page, errors, log } = await open(browser, {
        width,
        height,
        refuse: true,
        // the currency line needs a region in the language of the browser (N05): WebKit otherwise takes that of the system.
        context: { reducedMotion: 'reduce', locale: 'en-US' },
      });
      const shows = (tag) =>
        page.evaluate((name) => {
          const r = document.querySelector(name).getBoundingClientRect();
          return (
            r.right > 0 && r.left < window.innerWidth && r.bottom > 0 && r.top < window.innerHeight
          );
        }, tag);
      const before = asked(log);
      const startOk = (await shows('local-price')) || !before.includes(hosts[1]);
      for (const tag of ['repo-pulse', 'local-price']) {
        if (name === 'stage') await page.locator(`.deck-slot:has(${tag}) .deck-grip`).focus();
        else await page.locator(tag).scrollIntoViewIfNeeded();
        await page.waitForTimeout(1200);
      }
      const later = asked(log);
      // `repo-pulse` of the gallery has no `repo`, so it shows its sample and asks nothing.
      check(
        `services ${engine} ${name}`,
        errors.length === 0 && startOk && later.includes(hosts[1]) && !later.includes(hosts[0]),
        `before ${[...new Set(before)].join()} later ${[...new Set(later)].join()}`,
      );
      const atStart = before;
      out[name] = { atStart, later, errors };
      await context.close();
    }
    const { context, page, errors } = await open(browser, {
      context: { reducedMotion: 'reduce' },
      init: () => {
        window.fetch = () => Promise.reject(new TypeError('no network'));
      },
    });
    const drawn = await page.evaluate(
      (tags) =>
        tags.filter((tag) => document.querySelector(tag)?.shadowRoot?.textContent.trim().length > 0)
          .length,
      registry,
    );
    check(`fetch fails ${engine}`, errors.length === 0 && drawn >= 22, `${drawn} drawn`);
    out.fetchFails = { drawn, errors };
    await context.close();
    return out;
  },

  /** AC-02, AC-08: what the route asks for, once; what the home page and a guide do not ask for. */
  async requests(browser, engine) {
    const out = {};
    for (const lang of ['en', 'ru']) {
      const { context, page, errors, log, embedded } = await open(browser, {
        lang,
        context: { reducedMotion: 'reduce' },
      });
      const count = () => [log.requests.length, embedded.length];
      const places = () =>
        page.evaluate(() =>
          [...document.querySelectorAll('.deck-slot')]
            .map((slot) => slot.style.getPropertyValue('--x') + slot.style.getPropertyValue('--y'))
            .join(),
        );
      const home = await places();
      await page.locator('.deck-grip').first().focus();
      await page.keyboard.press('ArrowRight');
      const first = count();
      // left by the home link: the `/docs` link loses the history entry, since a redirect of the router replaces it.
      await page.locator('.dock a.logo').click();
      await page.waitForTimeout(1500);
      await page.goBack();
      await page.waitForTimeout(3000);
      const again = await places();
      // twice is judged by the mode `fonts`: an interception of requests turns the cache off.
      const fonts = embedded.filter((path) => path.startsWith('/fonts/'));
      const scripts = embedded.filter((path) => path.endsWith('.js')).length;
      check(
        `requests ${engine} ${lang}`,
        errors.length === 0 && scripts === 1 && again === home,
        `script ${scripts}, fonts ${fonts.length}, places ${again === home}`,
      );
      out[lang] = { first, last: count(), scripts, fonts };
      await context.close();
    }
    for (const path of ['/', '/docs/getting-started']) {
      const { context, embedded } = await open(browser, { path });
      check(`requests ${engine} ${path}`, embedded.length === 0, embedded.join());
      out[path] = embedded;
      await context.close();
    }
    return out;
  },

  /**
   * AC-08: every font file is downloaded once. No request is intercepted here, since an interception turns the cache
   * off: a copy of the build whose address of the embed Worker names a local server is served, and that server counts.
   */
  async fonts(browser, engine) {
    const hits = [];
    const assets = createServer(async (request, response) => {
      const { pathname } = new URL(request.url, 'http://x');
      if (pathname.startsWith('/fonts/')) hits.push(pathname);
      try {
        const body = await readFile(join(embed, pathname));
        response.writeHead(200, {
          'content-type': types[extname(pathname)] ?? 'application/octet-stream',
          'access-control-allow-origin': '*',
          'cache-control': 'public, max-age=0, must-revalidate',
        });
        response.end(body);
      } catch {
        response.writeHead(404);
        response.end();
      }
    }).listen(0);
    const address = `http://localhost:${assets.address().port}/`;
    const site = createServer(async (request, response) => {
      let path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
      if (path === '/' || !extname(path)) path = '/index.html';
      try {
        let body = await readFile(join(dist, path));
        if (/\.(js|css)$/.test(path))
          body = body.toString().replaceAll('https://embed.ecmact.dev/', address);
        response.writeHead(200, {
          'content-type': types[extname(path)] ?? 'application/octet-stream',
        });
        response.end(body);
      } catch {
        response.writeHead(404);
        response.end();
      }
    }).listen(0);
    const out = {};
    for (const lang of ['en', 'ru']) {
      hits.length = 0;
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      await page.goto(`http://localhost:${site.address().port}/widgets?lang=${lang}`);
      await page.waitForTimeout(5000);
      const twice = [...new Set(hits.filter((path, index) => hits.indexOf(path) !== index))];
      check(
        `fonts once ${engine} ${lang}`,
        hits.length > 0 && twice.length === 0,
        `${hits.length} hits, twice ${twice.join(' ')}`,
      );
      out[lang] = { hits: hits.length, twice };
      await context.close();
    }
    assets.close();
    site.close();
    return out;
  },

  /** AC-18, D188: one pause, shared by the dock and the stage, and a paused stage has no entrance. */
  async pause(browser, engine) {
    const { context, page } = await open(browser, {});
    const still = () => page.getAttribute('.deck-stage', 'data-still');
    const dock = () => page.getAttribute('.dock-pause', 'aria-pressed');
    await page.locator('.deck-hold').click();
    const byStage = { still: (await still()) !== null, dock: await dock() };
    await page.locator('.dock-pause').click();
    const byDockOff = { still: (await still()) !== null, dock: await dock() };
    await page.locator('.dock-pause').click();
    const byDockOn = { still: (await still()) !== null, dock: await dock() };
    await page.reload();
    await page.waitForTimeout(300);
    const names = await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.playState === 'running')
        .map((a) => `${a.animationName ?? a.transitionProperty}@${a.effect.target?.className}`),
    );
    check(
      `pause ${engine}`,
      byStage.still &&
        byStage.dock === 'true' &&
        !byDockOff.still &&
        byDockOn.still &&
        names.length === 0,
      `stage ${JSON.stringify(byStage)}, dock off ${JSON.stringify(byDockOff)}, on ${JSON.stringify(byDockOn)}, running after reload ${names.length} ${[...new Set(names)].slice(0, 4).join(' ')}`,
    );
    await context.close();
    return { byStage, byDockOff, byDockOn, running: names.length };
  },

  /** AC-20 and V08: the pictures and the recording. */
  async captures(browser, engine) {
    if (engine !== 'chromium') return {};
    await mkdir(folder, { recursive: true });
    const shot = async (name, how, before) => {
      const { context, page } = await open(browser, how);
      if (before) await before(page);
      await page.screenshot({ path: `${folder}/${name}.png` });
      await context.close();
    };
    for (const theme of ['light', 'dark']) {
      await shot(`stage-${theme}-1440`, { theme });
      await shot(`column-${theme}-375`, { width: 375, height: 812, theme });
      await shot(`dialog-${theme}-1440`, { theme, hash: '#poll-card', wait: 4000 });
      await shot(`dialog-list-${theme}-375`, { width: 375, height: 812, theme, hash: '#list' });
      for (const [name, width, height] of [
        ['1440', 1440, 900],
        ['375', 375, 812],
      ])
        await shot(
          `docs-grain-${theme}-${name}`,
          { path: '/docs/components', theme, width, height },
          async (page) => {
            await page.locator('.code').first().scrollIntoViewIfNeeded();
            await page.waitForTimeout(600);
          },
        );
    }
    await shot('stage-ru-dark-1440', { lang: 'ru', theme: 'dark' });
    await shot('stage-reduced-motion-1440', { context: { reducedMotion: 'reduce' } });
    await shot('column-390', { width: 390, height: 844 });
    await shot(
      'home-fan-1440',
      { path: '/', context: { reducedMotion: 'reduce' } },
      async (page) => {
        await page.locator('.fan').scrollIntoViewIfNeeded();
        await page.waitForTimeout(600);
      },
    );
    // the three editorial tiles as they are, and with their ground taken from the tile, for the owner to choose.
    for (const theme of ['light', 'dark']) {
      const pair = await open(browser, {
        theme,
        context: { reducedMotion: 'reduce', deviceScaleFactor: 2 },
      });
      await pair.page.addStyleTag({
        content: '.deck-hero,.deck-chip,.deck-tools,.deck-map,header.dock{visibility:hidden}',
      });
      for (const tag of ['scroll-badge', 'big-stat', 'photo-stack']) {
        const slot = pair.page.locator(`.deck-slot:has(${tag})`);
        await pair.page.locator(`.deck-slot:has(${tag}) .deck-grip`).focus();
        await pair.page.waitForTimeout(600);
        await pair.page.evaluate(() => document.activeElement.blur());
        const now = await slot.screenshot();
        await pair.page.evaluate((name) => {
          document.querySelector(`.deck-tile ${name}`).style.setProperty('--w-bg', 'transparent');
        }, tag);
        await pair.page.waitForTimeout(500);
        const clear = await slot.screenshot();
        await pair.page.evaluate((name) => {
          document.querySelector(`.deck-tile ${name}`).style.removeProperty('--w-bg');
        }, tag);
        await side(browser, `tile-${tag}-${theme}`, [
          ['as it is', now],
          ['--w-bg: transparent', clear],
        ]);
      }
      await pair.context.close();
    }
    // each card as it stands on the public stage, upright.
    const { context, page } = await open(browser, {
      context: { reducedMotion: 'reduce', deviceScaleFactor: 2 },
    });
    await page.addStyleTag({
      content: '.deck-hero,.deck-chip,.deck-tools,.deck-map{visibility:hidden}',
    });
    for (const tag of registry) {
      await page.locator(`.deck-slot:has(${tag}) .deck-grip`).focus();
      await page.waitForTimeout(500);
      await page.evaluate(() => document.activeElement.blur());
      await page
        .locator(`.deck-slot:has(${tag})`)
        .screenshot({ path: `${folder}/card-${tag}.png` });
    }
    await context.close();
    const video = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: folder, size: { width: 1440, height: 900 } },
    });
    await video.route('https://embed.ecmact.dev/**', async (route) => {
      const { pathname } = new URL(route.request().url());
      await route.fulfill({
        headers: { 'access-control-allow-origin': '*' },
        contentType: types[extname(pathname)],
        body: await readFile(join(embed, pathname)),
      });
    });
    const film = await video.newPage();
    await film.goto(`${origin}/widgets?lang=en`);
    await film.waitForTimeout(5000);
    const grip = film.locator('.deck-slot:has(price-toggle) .deck-grip');
    await grip.focus();
    await film.waitForTimeout(900);
    const box = await grip.boundingBox();
    await film.mouse.move(box.x + 10, box.y + 10);
    await film.mouse.down();
    await film.mouse.move(box.x - 260, box.y + 180, { steps: 30 });
    await film.mouse.up();
    await film.waitForTimeout(900);
    await film.mouse.move(1100, 500);
    await film.mouse.down();
    await film.mouse.move(500, 250, { steps: 40 });
    await film.mouse.up();
    await film.waitForTimeout(900);
    for (let step = 0; step < 6; step += 1) {
      await film.locator('.deck-out').click();
      await film.waitForTimeout(250);
    }
    await film.waitForTimeout(1500);
    const recorded = film.video();
    await video.close();
    await rename(await recorded.path(), `${folder}/stage.webm`);
    return {};
  },
};

/** AC-19: the longest task of the entrance, a pan, a zoom, a drag and the scroll of the column, on a slowed processor. */
const trace = async () => {
  const runs = Number(options.runs ?? 3);
  const browser = await playwright.chromium.launch();
  const rows = [];
  for (let index = 0; index < runs; index += 1) {
    const row = {};
    for (const [name, width, height] of [
      ['stage', 1440, 900],
      ['column', 390, 844],
    ]) {
      const context = await browser.newContext({
        viewport: { width, height },
        ...(name === 'column' ? { isMobile: true, hasTouch: true, deviceScaleFactor: 3 } : {}),
      });
      await installFixtures(context);
      await context.route('https://embed.ecmact.dev/**', async (route) => {
        const { pathname } = new URL(route.request().url());
        await route.fulfill({
          headers: { 'access-control-allow-origin': '*' },
          contentType: types[extname(pathname)],
          body: await readFile(join(embed, pathname)),
        });
      });
      await context.addInitScript(() => {
        window.tasks = [];
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries())
            window.tasks.push({ start: entry.startTime, ms: entry.duration });
        }).observe({ type: 'longtask', buffered: true });
      });
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      const phase = async (label, act, pause = 1500) => {
        const from = await page.evaluate(() => performance.now());
        await page.evaluate(() => {
          window.frames_ = [];
          let last = performance.now();
          const tick = (now) => {
            window.frames_.push(now - last);
            last = now;
            window.ticking = requestAnimationFrame(tick);
          };
          window.ticking = requestAnimationFrame(tick);
        });
        await act();
        await page.waitForTimeout(pause);
        const read = await page.evaluate((start) => {
          window.cancelAnimationFrame(window.ticking);
          const long = window.tasks.filter((task) => task.start >= start).map((task) => task.ms);
          const all = window.frames_.slice(1);
          return {
            over: long.filter((ms) => ms > 50).map((ms) => Math.round(ms)),
            longest: Math.round(Math.max(0, ...long)),
            missed: all.length
              ? Math.round((all.filter((ms) => ms > 25).length / all.length) * 1000) / 1000
              : 0,
          };
        }, from);
        row[label] = read;
      };
      await page.goto(`${origin}/widgets?lang=en`, { waitUntil: 'commit' });
      await page.waitForTimeout(8000);
      if (name === 'stage') {
        row.entrance = {
          over: await page.evaluate(() =>
            window.tasks.filter((task) => task.ms > 50).map((task) => Math.round(task.ms)),
          ),
          longest: Math.round(
            await page.evaluate(() => Math.max(0, ...window.tasks.map((task) => task.ms))),
          ),
          all: await page.evaluate(() =>
            window.tasks.map((task) => `${Math.round(task.start)}:${Math.round(task.ms)}`),
          ),
        };
        await phase('pan', async () => {
          await page.mouse.move(1100, 600);
          await page.mouse.down();
          await page.mouse.move(300, 200, { steps: 60 });
          await page.mouse.up();
        });
        await phase('zoom', async () => {
          for (let step = 0; step < 6; step += 1) {
            await page.locator('.deck-out').click();
            await page.waitForTimeout(200);
          }
        });
        await phase('drag', async () => {
          const box = await page.evaluate(() => {
            const found = [...document.querySelectorAll('.deck-grip')]
              .map((grip) => grip.getBoundingClientRect())
              .find((r) => r.left > 560 && r.right < 1000 && r.top > 120 && r.bottom < 700);
            return found && { x: found.x + found.width / 2, y: found.y + found.height / 2 };
          });
          if (!box) return;
          await page.mouse.move(box.x, box.y);
          await page.mouse.down();
          await page.mouse.move(box.x - 300, box.y + 150, { steps: 60 });
          await page.mouse.up();
        });
      } else {
        await phase(
          'column',
          () =>
            page.evaluate(async () => {
              const end = document.querySelector('.deck-stage').getBoundingClientRect().bottom;
              for (let y = 0; y < end; y += 120) {
                window.scrollTo(0, y);
                await new Promise((done) => setTimeout(done, 40));
              }
            }),
          500,
        );
      }
      await context.close();
    }
    rows.push(row);
    console.log(`run ${index + 1}`, JSON.stringify(row));
  }
  await browser.close();
  return rows;
};

/**
 * The cost of the grain gradient on a docs page with several surfaces in the window (D272): the share of frames over
 * 25 ms, the mean frame and the tasks over 50 ms in five seconds, idle and with the pointer moving, with the motion on
 * and with it paused, on a plain and on a four times slowed processor, headless and headed. Headless Chromium draws
 * WebGL in software, so its numbers say nothing about a real GPU: the renderer is recorded beside each row.
 */
const grain = async () => {
  const out = [];
  for (const headless of [true, false]) {
    const browser = await playwright.chromium.launch({ headless });
    for (const rate of [1, 4])
      for (const paused of [false, true]) {
        const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
        await context.addInitScript((still) => {
          if (still) window.localStorage.setItem('ecmact-site-motion', 'paused');
          window.tasks = [];
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) window.tasks.push(entry.duration);
          }).observe({ type: 'longtask' });
        }, paused);
        const page = await context.newPage();
        const cdp = await context.newCDPSession(page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate });
        await page.goto(`${origin}/docs/components?lang=en`);
        await page.waitForTimeout(1500);
        await page.locator('.code').first().scrollIntoViewIfNeeded();
        await page.waitForTimeout(1500);
        const about = await page.evaluate(() => {
          const gl = document.createElement('canvas').getContext('webgl');
          const info = gl?.getExtension('WEBGL_debug_renderer_info');
          return {
            renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : null,
            surfaces: [...document.querySelectorAll('canvas.grain')].filter((canvas) => {
              const box = canvas.getBoundingClientRect();
              return box.bottom > 0 && box.top < innerHeight && box.width > 0;
            }).length,
          };
        });
        for (const pointer of [false, true]) {
          await page.evaluate(() => {
            window.tasks.length = 0;
            window.frames_ = [];
            let last = performance.now();
            const tick = (now) => {
              window.frames_.push(now - last);
              last = now;
              window.ticking = requestAnimationFrame(tick);
            };
            window.ticking = requestAnimationFrame(tick);
          });
          const until = Date.now() + 5000;
          let step = 0;
          while (Date.now() < until) {
            step += 1;
            if (pointer)
              await page.mouse.move(400 + 300 * Math.sin(step / 8), 400 + 200 * Math.cos(step / 8));
            await page.waitForTimeout(16);
          }
          const read = await page.evaluate(() => {
            window.cancelAnimationFrame(window.ticking);
            const all = window.frames_.slice(1);
            return {
              frames: all.length,
              mean: Math.round((all.reduce((sum, ms) => sum + ms, 0) / all.length) * 10) / 10,
              missed: Math.round((all.filter((ms) => ms > 25).length / all.length) * 1000) / 1000,
              over: window.tasks.filter((ms) => ms > 50).map(Math.round),
            };
          });
          const row = { headless, rate, paused, pointer, ...about, ...read };
          out.push(row);
          console.log(JSON.stringify(row));
        }
        await context.close();
      }
    await browser.close();
  }
  return out;
};

for (const mode of modes) {
  if (mode === 'grain') {
    report.grain = await grain();
    continue;
  }
  if (mode === 'trace') {
    report.trace = await trace();
    continue;
  }
  report[mode] = await eachEngine((engine, browser) => run[mode](browser, engine), engines);
}
server.close();
const name = typeof options.only === 'string' ? options.only.replaceAll(',', '-') : 'public';
await writeRecord(`us6.2-${name}`, { ...(await stamp('public')), failures, ...report });
console.log(failures ? `${failures} FAILED` : 'all checks ok');
process.exit(failures ? 1 : 0);
