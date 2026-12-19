import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { PNG } from 'pngjs';

/*
 * The browser check of US3.3 (the shader of the cast panel). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/hero.mjs [--checks] [--contrast] [--trace] [--record] [--edge]
 *   [--scroll-record]
 *
 * `--edge` and `--scroll-record` (D125) write to `captures/d125/`; the environment variable `TRACE_ONLY` (for example
 * `1280 shader`) limits `--trace` to one profile and `TRACE_STYLE` adds a stylesheet to the page for it (an experiment:
 * the mask that was tried over the canvas gave long tasks of 55, 70 and 312 ms in the scroll at 1280 px; that run was
 * not kept). The reports of `--edge` and `--scroll-record` are named `report-edge.json` and `report-scroll-record.json`.
 *
 * With no flag it runs everything. It serves `packages/site/dist` under `/ecmact/` and answers `img.shields.io` from a
 * fixture, so that nothing leaves the machine.
 *
 *   --checks    in the three engines, at 1280 and 360 px: the program links and a drawn frame is not empty (AC-08), two
 *               frames some seconds apart differ (M01), the hit test finds every control under the canvas (AC-01), the
 *               pointer reaches the shader with a fine pointer and does not with a touch profile (AC-02), the still
 *               state and the pause control (AC-03), no frame outside the window (AC-04), the CSS lights where
 *               WebGL is missing and where the context is lost and restored (AC-07), nothing logged.
 *   --contrast  the worst case of A01 on the composited page (section 7.7): the text is made transparent and a
 *               screenshot is taken every half second for a minute while the pointer sweeps the panel, with the
 *               shader and with WebGL disabled; the lowest ratio behind each text is the number.
 *   --trace     P03 by section 7.7: two profiles (1280 px, 360 px with the CPU slowed four times), five runs each, with
 *               the shader and with WebGL disabled; the pointer moves across the band for the whole trace.
 *   --record    the recordings of the hero for the owner, in both themes at 1280 and 360 px, beside the sketch
 *               `cast.js` with the same moves, and the captures of the still state.
 *
 * The numbers go to `captures/us3.3/`. `--record` writes `.webm`; the committed files are `.mp4`, converted with
 * `ffmpeg -i x.webm -c:v libx264 -pix_fmt yuv420p -movflags +faststart x.mp4`.
 */
const root = 'packages/site/dist';
const docs = 'docs/sessions/17122026-SiteRedesign';
const out = `${docs}/captures/us3.3`;
const flags = process.argv.slice(2);
const wants = (flag) => flags.length === 0 || flags.includes(flag);
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
};

const serve = (dir, prefix) =>
  createServer(async (request, response) => {
    let path = decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(prefix, '');
    if (!extname(path)) path = '/index.html';
    try {
      const body = await readFile(join(dir, path));
      response.writeHead(200, {
        'content-type': types[extname(path)] ?? 'application/octet-stream',
      });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end();
    }
  }).listen(0);
const server = serve(root, /^\/ecmact/);
const base = `http://localhost:${server.address().port}/ecmact`;
const sketchServer = serve(docs, /^$/);
const sketchBase = `http://localhost:${sketchServer.address().port}`;
const badge = (width) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20"><rect width="${width}" height="20" fill="#555"/></svg>`;

await mkdir(out, { recursive: true });
let failed = false;
const report = {};
const results = [];
const check = (name, ok, detail = '') => {
  if (!ok) failed = true;
  results.push({ name, ok, detail: String(detail) });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`);
};
const note = (name, detail) => {
  results.push({ name, note: true, detail: String(detail) });
  console.log(`note ${name} ${detail}`);
};

const sizes = { 1280: { width: 1280, height: 800 }, 360: { width: 360, height: 760 } };

/** Records what the page gives to the program: the draw calls, the pointer strength and the place of the light. */
const hook = () => {
  window.__gl = { draws: 0, maxHover: 0, mouse: null, links: 0, lines: [] };
  const proto = window.WebGLRenderingContext?.prototype;
  if (!proto) return;
  const getLocation = proto.getUniformLocation;
  proto.getUniformLocation = function (program, name) {
    const location = getLocation.call(this, program, name);
    if (location) location.__name = name;
    return location;
  };
  const uniform1f = proto.uniform1f;
  proto.uniform1f = function (location, value) {
    if (location?.__name === 'uHover') window.__gl.maxHover = Math.max(window.__gl.maxHover, value);
    return uniform1f.call(this, location, value);
  };
  const uniform2f = proto.uniform2f;
  proto.uniform2f = function (location, x, y) {
    if (location?.__name === 'uMouse') window.__gl.mouse = [x, y];
    if (location?.__name === 'uLine') window.__gl.lines.push([x, y]);
    return uniform2f.call(this, location, x, y);
  };
  const link = proto.linkProgram;
  proto.linkProgram = function (program) {
    window.__gl.links += 1;
    return link.call(this, program);
  };
  const draw = proto.drawArrays;
  proto.drawArrays = function (...args) {
    window.__gl.draws += 1;
    return draw.apply(this, args);
  };
};

/** A page with no WebGL: the canvas gives no context. */
const noWebGl = () => {
  window.HTMLCanvasElement.prototype.getContext = () => null;
};

/** Opens the home page in a fresh context. */
const open = async (
  browser,
  {
    width,
    theme = 'dark',
    lang = 'en',
    reduced = false,
    paused = false,
    touch = false,
    init,
    ...rest
  },
) => {
  const context = await browser.newContext({
    viewport: sizes[width],
    colorScheme: theme,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
    ...(touch ? { hasTouch: true, isMobile: true } : {}),
    ...rest,
  });
  await context.addInitScript(
    ([mode, locale, pause]) => {
      window.localStorage.setItem(
        'ecmact-site-theme',
        JSON.stringify({ state: { mode }, version: 0 }),
      );
      window.localStorage.setItem(
        'ecmact-site-locale',
        JSON.stringify({ state: { locale }, version: 0 }),
      );
      if (pause) window.localStorage.setItem('ecmact-site-motion', 'paused');
    },
    [theme, lang, paused],
  );
  await context.addInitScript(hook);
  if (init) await context.addInitScript(init);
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
  page.on('console', (message) => {
    // The driver of the machine comments on a read of pixels by the screenshots of this script; it is not the page.
    if (!/GL Driver Message|Failed to load resource|WebGL context was lost/.test(message.text())) {
      errors.push(`console ${message.type()}: ${message.text()}`);
    }
  });
  await page.goto(`${base}/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  return { context, page, errors };
};

const draws = (page) => page.evaluate(() => window.__gl.draws);
const hasGl = (page) =>
  page.evaluate(() => document.querySelector('.cast').classList.contains('has-gl'));

/** The box of the cast panel in the page. */
const panelBox = (page) => page.locator('.cast').boundingBox();

/** Moves the pointer along a path of the band, `steps` moves of 16 ms each. */
const sweep = async (page, from, to, steps) => {
  for (let i = 0; i <= steps; i++) {
    const k = i / steps;
    await page.mouse.move(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k);
    await page.waitForTimeout(16);
  }
};

/** How many distinct colours a screenshot of a region has, and the spread of its luminance. */
const spread = (png) => {
  const seen = new Set();
  let min = 255;
  let max = 0;
  for (let i = 0; i < png.data.length; i += 4 * 7) {
    const [r, g, b] = [png.data[i], png.data[i + 1], png.data[i + 2]];
    seen.add((r << 16) | (g << 8) | b);
    const l = (r + g + b) / 3;
    min = Math.min(min, l);
    max = Math.max(max, l);
  }
  return { colours: seen.size, range: max - min };
};

/** The difference of two screenshots of the same size, as the share of pixels that differ by more than 2 steps. */
const difference = (a, b) => {
  let changed = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (
      Math.abs(a.data[i] - b.data[i]) +
        Math.abs(a.data[i + 1] - b.data[i + 1]) +
        Math.abs(a.data[i + 2] - b.data[i + 2]) >
      6
    ) {
      changed += 1;
    }
  }
  return changed / (a.data.length / 4);
};

/** Takes a screenshot of the lower part of the panel, where the band is, as a PNG. */
const bandShot = async (page) => {
  const box = await panelBox(page);
  const view = page.viewportSize();
  const height = Math.min(box.height, view.height - Math.max(box.y, 0));
  return PNG.sync.read(
    await page.screenshot({
      clip: {
        x: Math.max(box.x, 0),
        y: Math.max(box.y, 0),
        width: Math.min(box.width, view.width),
        height,
      },
      animations: 'allow',
    }),
  );
};

if (wants('--checks')) {
  for (const [name, engine] of [
    ['chromium', chromium],
    ['firefox', firefox],
    ['webkit', webkit],
  ].filter(([name]) => !process.env.ONLY || process.env.ONLY === name)) {
    const browser = await engine.launch();
    for (const width of [1280, 360]) {
      const tag = `${name} ${width}`;
      const { context, page, errors } = await open(browser, { width });
      const gl = await hasGl(page);
      report[`${tag} has-gl`] = gl;
      if (!gl) {
        note(
          `${tag} no WebGL in this engine here`,
          'the CSS lights show; the shader is not verified in this engine on this machine',
        );
        check(
          `${tag} shows the CSS lights where WebGL is missing`,
          await page.evaluate(
            () => getComputedStyle(document.querySelector('.cast .melt')).display !== 'none',
          ),
        );
        await context.close();
        continue;
      }
      check(
        `${tag} the program links and the canvas is shown`,
        (await page.evaluate(() => window.__gl.links)) >= 1,
      );
      check(
        `${tag} the canvas is behind the content, takes no pointer event and is hidden from assistive technology`,
        await page.evaluate(() => {
          const canvas = document.querySelector('.cast-gl');
          const style = getComputedStyle(canvas);
          return (
            style.pointerEvents === 'none' &&
            canvas.getAttribute('aria-hidden') === 'true' &&
            Number(style.zIndex) < 0 &&
            canvas.parentElement.classList.contains('cast-back') &&
            canvas.parentElement.parentElement.classList.contains('cast')
          );
        }),
      );
      const size = await page.evaluate(() => {
        const canvas = document.querySelector('.cast-gl');
        return { width: canvas.width, client: canvas.clientWidth, ratio: window.devicePixelRatio };
      });
      check(
        `${tag} the canvas is drawn at min(devicePixelRatio, 1.5)`,
        Math.abs(size.width - size.client * Math.min(size.ratio, 1.5)) <= 1,
        JSON.stringify(size),
      );

      const first = await bandShot(page);
      const s = spread(first);
      check(
        `${tag} a drawn frame is not empty`,
        s.colours > 200 && s.range > 40,
        JSON.stringify(s),
      );
      await page.waitForTimeout(3000);
      const second = await bandShot(page);
      const changed = difference(first, second);
      check(`${tag} two frames three seconds apart differ`, changed > 0.002, changed.toFixed(4));

      // AC-01: the hit test finds the control under the canvas.
      const hits = await page.evaluate(() =>
        [
          '.site-header .nav > a',
          '.cast .pill.solid',
          '.cast .install button',
          '.cast button.pause',
        ].map((selector) => {
          const el = [...document.querySelectorAll(selector)].find(
            (e) => e.getClientRects().length,
          );
          if (!el) return [selector, 'missing'];
          el.scrollIntoView({ block: 'center', behavior: 'instant' });
          const r = el.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return [selector, hit === el || el.contains(hit)];
        }),
      );
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(300);
      // The links of the bar are folded into a menu at 360 px: they are not there to be hit.
      check(
        `${tag} the hit test finds every control`,
        hits.every(([, ok]) => ok === true || ok === 'missing'),
        JSON.stringify(hits),
      );

      // AC-02 and M02: a fine pointer reaches the shader.
      const box = await panelBox(page);
      const y = Math.min(box.y + box.height * 0.55, page.viewportSize().height - 80);
      await page.evaluate(() => (window.__gl.maxHover = 0));
      await sweep(page, [box.x + 40, y], [box.x + box.width - 40, y], 60);
      const hover = await page.evaluate(() => window.__gl.maxHover);
      const fine = await page.evaluate(() => matchMedia('(pointer: fine)').matches);
      check(
        `${tag} the pointer ${fine ? 'reaches' : 'does not reach'} the shader`,
        fine ? hover > 0.9 : hover === 0,
        `hover ${hover.toFixed(2)}, fine ${fine}`,
      );
      await page.mouse.move(2, 2);

      // AC-04: nothing is drawn while the panel is outside the window.
      await page.evaluate(() =>
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
      );
      await page.waitForTimeout(400);
      const away = await draws(page);
      await page.mouse.move(100, 100);
      await page.waitForTimeout(1000);
      check(`${tag} no frame while the panel is outside the window`, (await draws(page)) === away);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(400);
      check(`${tag} drawing goes on when it comes back`, (await draws(page)) > away);

      // AC-03, M09: the pause control gives one still frame.
      await page.locator('.cast button.pause').click();
      await page.waitForTimeout(300);
      const paused = await draws(page);
      await sweep(page, [box.x + 40, y], [box.x + box.width - 40, y], 20);
      await page.waitForTimeout(800);
      check(
        `${tag} paused: no further frame, the pointer changes nothing`,
        (await draws(page)) === paused,
      );
      const rest = await page.evaluate(() => window.__gl.mouse);
      check(
        `${tag} paused: the light is at its rest point`,
        Math.abs(rest[0] - 0.5) < 1e-6 && Math.abs(rest[1] - 0.78) < 1e-6,
        JSON.stringify(rest),
      );
      await page.locator('.cast button.pause').click();
      await page.waitForTimeout(400);
      check(`${tag} released: drawing goes on`, (await draws(page)) > paused + 3);
      check(`${tag} no error and nothing logged`, errors.length === 0, errors.join(' | '));
      await context.close();

      // M04: reduced motion draws one frame.
      {
        const { context: c, page: p, errors: e } = await open(browser, { width, reduced: true });
        await p.waitForTimeout(1200);
        const frames = await draws(p);
        // A font that arrives late may move the text, and the line of the cap is measured again after it (PL5).
        check(`${tag} reduced motion: one still frame`, frames === 1 || frames === 2, `${frames}`);
        if (frames === 2)
          note(
            `${tag} reduced motion`,
            `two frames; the lines given to the program: ${JSON.stringify(await p.evaluate(() => window.__gl.lines))}`,
          );
        const before = await draws(p);
        await p.setViewportSize({ width: sizes[width].width - 100, height: sizes[width].height });
        await p.waitForTimeout(500);
        const after = await draws(p);
        check(
          `${tag} reduced motion: drawn again when the panel changes its size`,
          after === before + 1,
          `${before} to ${after}`,
        );
        await p.mouse.move(300, 300);
        await p.waitForTimeout(500);
        check(`${tag} reduced motion: the pointer draws nothing`, (await draws(p)) === after);
        check(`${tag} reduced motion: no error`, e.length === 0, e.join(' | '));
        await c.close();
      }

      // M08: no WebGL, and a lost and restored context.
      {
        const { context: c, page: p, errors: e } = await open(browser, { width, init: noWebGl });
        check(
          `${tag} no WebGL: the CSS lights show`,
          !(await hasGl(p)) &&
            (await p.evaluate(
              () => getComputedStyle(document.querySelector('.cast .melt')).display !== 'none',
            )),
        );
        check(`${tag} no WebGL: no error and nothing logged`, e.length === 0, e.join(' | '));
        await c.close();
      }
      {
        const { context: c, page: p, errors: e } = await open(browser, { width });
        const supported = await p.evaluate(() => {
          const context = document.querySelector('.cast-gl').getContext('webgl');
          window.__lose = context?.getExtension('WEBGL_lose_context');
          return Boolean(window.__lose);
        });
        if (supported) {
          await p.evaluate(() => window.__lose.loseContext());
          await p.waitForTimeout(300);
          check(`${tag} context lost: the CSS lights show`, !(await hasGl(p)));
          const before = await p.evaluate(() => window.__gl.links);
          await p.evaluate(() => window.__lose.restoreContext());
          await p.waitForTimeout(800);
          check(
            `${tag} context restored: the program is built again and the canvas shows`,
            (await hasGl(p)) && (await p.evaluate(() => window.__gl.links)) === before + 1,
          );
          const afterFrames = await draws(p);
          await p.waitForTimeout(500);
          check(`${tag} context restored: drawing goes on`, (await draws(p)) > afterFrames);
        } else {
          note(
            `${tag} WEBGL_lose_context is not offered here`,
            'loss and restore are not verified in this engine',
          );
        }
        check(`${tag} lost and restored: no error`, e.length === 0, e.join(' | '));
        await c.close();
      }
    }

    // M02, AC-02: a touch profile follows nothing.
    if (name === 'chromium') {
      const { context, page, errors } = await open(browser, { width: 360, touch: true });
      const fine = await page.evaluate(() => matchMedia('(pointer: fine)').matches);
      check('chromium touch: the profile has no fine pointer', fine === false);
      const box = await panelBox(page);
      await page.touchscreen.tap(box.x + 100, box.y + 400);
      await page.waitForTimeout(300);
      await page.mouse.move(box.x + 50, box.y + 300);
      await page.mouse.move(box.x + 250, box.y + 500, { steps: 10 });
      await page.waitForTimeout(500);
      const m = await page.evaluate(() => ({
        hover: window.__gl.maxHover,
        mouse: window.__gl.mouse,
      }));
      check(
        'chromium touch: taps and drags change nothing in the band',
        m.hover === 0 && Math.abs(m.mouse[0] - 0.5) < 1e-6 && Math.abs(m.mouse[1] - 0.78) < 1e-6,
        JSON.stringify(m),
      );
      check('chromium touch: no error', errors.length === 0, errors.join(' | '));
      await context.close();
    }
    await browser.close();
  }
}

/** Computes the relative luminance of a colour by the sRGB curve. */
const luminance = ([r, g, b]) => {
  const [lr, lg, lb] = [r, g, b].map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

const measured = [
  '.site-header .nav > a',
  '.site-header .ib',
  '.cast h1',
  '.cast .lead',
  '.cast .acts .pill.solid',
  '.cast .install code',
  '.cast button.pause',
];

if (wants('--contrast')) {
  const browser = await chromium.launch();
  const seconds = Number(process.env.SECONDS ?? 60);
  for (const lang of ['en', 'ru']) {
    for (const width of [1280, 360]) {
      for (const mode of ['shader', 'css']) {
        const tag = `${lang} ${width} ${mode}`;
        const { context, page } = await open(browser, {
          width,
          lang,
          init: mode === 'css' ? noWebGl : undefined,
        });
        await page.evaluate(() => window.scrollTo(0, 0));
        // The window is made as tall as the panel, so that the pointer can reach every text of it, the pause control
        // at its foot included, and the whole panel is in the screenshot.
        const tall = await panelBox(page);
        await page.setViewportSize({
          width: sizes[width].width,
          height: Math.ceil(tall.y + tall.height) + 10,
        });
        await page.waitForTimeout(500);
        const panel = await panelBox(page);
        const texts = await page.evaluate((selectors) => {
          const parse = (value) =>
            value
              .match(/[\d.]+/g)
              .slice(0, 3)
              .map(Number);
          const panelRect = document.querySelector('.cast').getBoundingClientRect();
          return selectors.flatMap((selector) =>
            [...document.querySelectorAll(selector)]
              .filter((el) => el.getClientRects().length)
              .map((el) => {
                const r = el.getBoundingClientRect();
                // A pill is round at its ends; a square control has a border that is not its text. The box of the text
                // leaves the corners and the border out.
                const inset =
                  el.classList.contains('pill') || el.classList.contains('pause')
                    ? Math.ceil(r.height / 2)
                    : 0;
                const square = el.classList.contains('ib');
                const edge = inset ? 2 : square ? 4 : 0;
                return {
                  selector,
                  color: parse(getComputedStyle(el).color),
                  x: Math.floor(r.left - panelRect.left) + inset + (square ? 4 : 0),
                  y: Math.floor(r.top - panelRect.top) + edge,
                  w: Math.ceil(r.width) - 2 * inset - (square ? 8 : 0),
                  h: Math.ceil(r.height) - 2 * edge,
                };
              }),
          );
        }, measured);
        await page.addStyleTag({
          content:
            '*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}.logo svg,.ib svg,.pause svg{visibility:hidden}',
        });
        let lowest = { ratio: 99 };
        const lowestBy = {};
        const shots = seconds * 2;
        for (let shot = 0; shot < shots; shot++) {
          // The pointer sweeps the whole panel, the text included, so that the band is lifted under every text.
          const t = shot / 2;
          const x = panel.x + panel.width * (0.5 + 0.46 * Math.sin(t / 5.3));
          const y = panel.y + panel.height * (0.5 + 0.45 * Math.sin(t / 3.1 + 1));
          await sweep(page, [x, y], [x + 4, y + 4], 4);
          const png = PNG.sync.read(
            await page.screenshot({
              clip: { x: panel.x, y: panel.y, width: panel.width, height: panel.height },
              animations: 'allow',
            }),
          );
          for (const text of texts) {
            let max = 0;
            let min = 1;
            for (let py = text.y; py < text.y + text.h && py < png.height; py++) {
              for (let px = text.x; px < text.x + text.w && px < png.width; px++) {
                const i = (py * png.width + px) * 4;
                const l = luminance([png.data[i], png.data[i + 1], png.data[i + 2]]);
                max = Math.max(max, l);
                min = Math.min(min, l);
              }
            }
            const own = luminance(text.color);
            const worst = Math.min(ratio(own, min), ratio(own, max));
            if (worst < (lowestBy[text.selector]?.ratio ?? 99))
              lowestBy[text.selector] = { ratio: worst, shot };
            if (worst < lowest.ratio) lowest = { ratio: worst, selector: text.selector, shot };
          }
          await page.waitForTimeout(250);
        }
        report[`contrast ${tag}`] = { lowest, by: lowestBy, shots, seconds };
        check(
          `contrast ${tag}: the worst text has 4.5:1`,
          lowest.ratio >= 4.5,
          `${lowest.ratio.toFixed(2)} (${lowest.selector}), ${shots} shots`,
        );
        await context.close();
      }
    }
  }
  await browser.close();
}

if (wants('--trace')) {
  const browser = await chromium.launch();
  const result = {};
  for (const [profile, width, rate] of [
    ['1280', 1280, 1],
    ['360-cpu4', 360, 4],
  ]) {
    for (const mode of ['shader', 'css']) {
      const key = `${profile} ${mode}`;
      if (process.env.TRACE_ONLY && process.env.TRACE_ONLY !== key) continue;
      result[key] = [];
      for (let run = 0; run < 5; run++) {
        const fresh = await browser.newContext({ viewport: sizes[width], hasTouch: false });
        await fresh.addInitScript(hook);
        if (mode === 'css') await fresh.addInitScript(noWebGl);
        await fresh.addInitScript(() => {
          window.__m = { long: [], frames: [], shift: 0, phase: 'load', marks: [] };
          new PerformanceObserver((list) =>
            list.getEntries().forEach((e) => window.__m.long.push([e.duration, window.__m.phase])),
          ).observe({
            type: 'longtask',
            buffered: true,
          });
          new PerformanceObserver((list) =>
            list.getEntries().forEach((e) => {
              if (!e.hadRecentInput && e.startTime < 5000) window.__m.shift += e.value;
            }),
          ).observe({ type: 'layout-shift', buffered: true });
          let last = 0;
          const tick = (t) => {
            if (last) window.__m.frames.push([t - last, window.__m.phase]);
            last = t;
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
        await fresh.route('**/*', (route) => {
          const url = new URL(route.request().url());
          return url.hostname === 'img.shields.io'
            ? route.fulfill({ contentType: 'image/svg+xml', body: badge(90) })
            : route.continue();
        });
        const tab = await fresh.newPage();
        const cdp = await fresh.newCDPSession(tab);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate });
        await tab.goto(`${base}/`, { waitUntil: 'networkidle' });
        await tab.evaluate(() => document.fonts.ready);
        if (process.env.TRACE_STYLE) await tab.addStyleTag({ content: process.env.TRACE_STYLE });
        const gl = await hasGl(tab);
        check(
          `trace ${key} run ${run}: the shader is ${mode === 'shader' ? 'on' : 'off'}`,
          gl === (mode === 'shader'),
        );
        await tab.evaluate(() => {
          window.__m.long.length = 0;
          window.__m.frames.length = 0;
          window.__m.phase = 'hold';
        });
        const box = await tab.locator('.cast').boundingBox();
        const view = sizes[width];
        // The pointer crosses the band for the whole trace: five seconds on the panel, then ten seconds down and
        // five back while the page scrolls under it.
        let moving = true;
        const mover = (async () => {
          let t = 0;
          while (moving) {
            t += 1;
            const x = box.x + box.width * (0.5 + 0.45 * Math.sin(t / 40));
            const y = view.height * (0.6 + 0.15 * Math.sin(t / 23));
            await tab.mouse.move(x, y);
            await tab.waitForTimeout(16);
          }
        })();
        await tab.waitForTimeout(5000);
        await tab.evaluate(() => (window.__m.phase = 'scroll'));
        await tab.evaluate(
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
        moving = false;
        await mover;
        const m = await tab.evaluate(() => window.__m);
        const stats = (phase) => {
          const frames = m.frames.filter(([, p]) => p === phase).map(([f]) => f);
          const sorted = [...frames].sort((a, b) => a - b);
          const long = m.long.filter(([, p]) => p === phase).map(([d]) => d);
          return {
            frames: frames.length,
            over20: frames.filter((f) => f > 20).length / frames.length,
            p95: sorted[Math.floor(sorted.length * 0.95)],
            longTasks: long.length,
            longest: Math.max(0, ...long),
          };
        };
        result[key].push({
          hold: stats('hold'),
          scroll: stats('scroll'),
          shift: m.shift,
          draws: await draws(tab),
        });
        await fresh.close();
      }
      console.log(
        key,
        JSON.stringify(
          result[key].map((r) => [
            r.hold.p95,
            r.scroll.p95,
            r.scroll.over20,
            r.scroll.longest,
            r.shift,
          ]),
        ),
      );
    }
  }
  await browser.close();
  report.trace = result;
  if (!process.env.TRACE_ONLY)
    await writeFile(`${out}/trace.json`, JSON.stringify(result, null, 2));
}

if (wants('--record')) {
  const browser = await chromium.launch();
  const stills = { dark: 'dark', light: 'light' };
  for (const [theme] of Object.entries(stills)) {
    for (const width of [1280, 360]) {
      const view = sizes[width];
      const context = await browser.newContext({
        viewport: view,
        colorScheme: theme,
        recordVideo: { dir: `${out}/raw`, size: view },
      });
      await context.addInitScript((mode) => {
        window.localStorage.setItem(
          'ecmact-site-theme',
          JSON.stringify({ state: { mode }, version: 0 }),
        );
      }, theme);
      await context.route('**/*', (route) =>
        new URL(route.request().url()).hostname === 'img.shields.io'
          ? route.fulfill({ contentType: 'image/svg+xml', body: badge(90) })
          : route.continue(),
      );
      const page = await context.newPage();
      await page.goto(`${base}/`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const box = await panelBox(page);
      const y = view.height * 0.68;
      const left = box.x + box.width * 0.08;
      const right = box.x + box.width * 0.92;
      await page.waitForTimeout(3500); // the idle band
      await page.mouse.move(left, y);
      await sweep(page, [left, y], [right, y], 150); // across the band, left to right
      await page.waitForTimeout(1800); // resting on it
      await sweep(page, [right, y], [left, view.height * 0.55], 100); // and back, a little higher
      await page.mouse.move(box.x + box.width / 2, 2);
      await page.mouse.move(box.x + box.width / 2, -1);
      await page.waitForTimeout(1800); // it settles
      await page.screenshot({ path: `${out}/hero-${theme}-${width}-live.png` });
      await context.close();
      const raw = await page.video().path();
      await writeFile(`${out}/hero-${theme}-${width}.webm`, await readFile(raw));
    }
  }
  // The still state (reduced motion), in both themes and widths, as the capture of AC-10.
  for (const theme of ['dark', 'light']) {
    for (const width of [1280, 360]) {
      const { context, page } = await open(browser, { width, theme, reduced: true });
      await page.screenshot({ path: `${out}/hero-${theme}-${width}-still.png` });
      await context.close();
    }
  }
  await browser.close();
}

if (wants('--record') || flags.includes('--sketch')) {
  const browser = await chromium.launch();
  // The same moves on the sketch `cast.js`, at 1280 px.
  {
    const view = sizes[1280];
    const context = await browser.newContext({
      viewport: view,
      recordVideo: { dir: `${out}/raw`, size: view },
    });
    const page = await context.newPage();
    await page.goto(`${sketchBase}/screens-1.html`, { waitUntil: 'load' });
    // The hero of W01 is the widest cast panel of the sheet.
    const index = await page.evaluate(() => {
      const panels = [...document.querySelectorAll('[data-cast]')];
      const heights = panels.map((panel) => panel.getBoundingClientRect().width);
      const best = heights.indexOf(Math.max(...heights));
      panels[best].scrollIntoView({ block: 'start', behavior: 'instant' });
      return best;
    });
    await page.waitForTimeout(1000);
    const box = await page.locator('[data-cast]').nth(index).boundingBox();
    const y = box.y + Math.min(box.height, view.height) * 0.68;
    const left = box.x + box.width * 0.08;
    const right = box.x + box.width * 0.92;
    await page.waitForTimeout(3500);
    await page.mouse.move(left, y);
    await sweep(page, [left, y], [right, y], 150);
    await page.waitForTimeout(1800);
    await sweep(page, [right, y], [left, box.y + Math.min(box.height, view.height) * 0.55], 100);
    await page.mouse.move(box.x + box.width / 2, 2);
    await page.waitForTimeout(1800);
    await context.close();
    await writeFile(`${out}/sketch-dark-1280.webm`, await readFile(await page.video().path()));
  }
  await browser.close();
}

/*
 * D125: the code card stands up with the scroll, and the glow of the panel fades into the next section without an
 * edge. For each engine, theme and width, with the shader and with the CSS lights: the tilt at several scroll
 * positions (and upright under reduced motion), and the largest jump of the luminance between two rows of a strip
 * down the left margin across the bottom of the panel; the same jump with the fade taken away shows what the check
 * catches.
 */
if (wants('--edge')) {
  const edgeOut = `${docs}/captures/d125`;
  await mkdir(edgeOut, { recursive: true });
  const jump = (png) => {
    let worst = 0;
    let previous = null;
    for (let y = 0; y < png.height; y++) {
      let sum = 0;
      for (let x = 0; x < png.width; x++) {
        const i = (y * png.width + x) * 4;
        sum += (png.data[i] + png.data[i + 1] + png.data[i + 2]) / 3;
      }
      const row = sum / png.width;
      if (previous !== null) worst = Math.max(worst, Math.abs(row - previous));
      previous = row;
    }
    return worst;
  };
  const strip = async (page) => {
    const box = await page.evaluate(() => {
      const r = document.querySelector('.cast').getBoundingClientRect();
      return { bottom: r.bottom, height: window.innerHeight };
    });
    const top = Math.max(0, Math.round(box.bottom - 280));
    const height = Math.min(box.height - top, 400);
    return PNG.sync.read(await page.screenshot({ clip: { x: 16, y: top, width: 6, height } }));
  };
  const edge = [];
  for (const [name, engine] of [
    ['chromium', chromium],
    ['firefox', firefox],
    ['webkit', webkit],
  ].filter(([name]) => !process.env.ONLY || process.env.ONLY === name)) {
    const browser = await engine.launch();
    for (const theme of ['dark', 'light']) {
      for (const width of [1280, 360]) {
        for (const mode of ['shader', 'css']) {
          const tag = `${name} ${theme} ${width} ${mode}`;
          const { context, page, errors } = await open(browser, {
            width,
            theme,
            ...(mode === 'css' ? { init: noWebGl } : {}),
          });
          check(
            `${tag} has-gl is ${mode === 'shader'}`,
            (await hasGl(page)) === (mode === 'shader'),
          );
          // The tilt: 1 at the top, falling to 0 by 40% of the window, and the card follows it.
          const tilts = [];
          for (const share of [0, 0.1, 0.2, 0.3, 0.4, 0.8]) {
            await page.evaluate(
              (y) => window.scrollTo({ top: y, behavior: 'instant' }),
              Math.round(share * sizes[width].height),
            );
            await page.waitForTimeout(120);
            tilts.push(
              await page.evaluate(() => {
                const card = document.querySelector('.cast .float');
                return {
                  tilt: Number(card.style.getPropertyValue('--tilt') || 0),
                  ratio: card.getBoundingClientRect().height / card.offsetHeight,
                };
              }),
            );
          }
          const values = tilts.map((entry) => entry.tilt);
          check(
            `${tag} tilt ${values.join(' ')}`,
            values[0] === 1 &&
              values[4] === 0 &&
              values[5] === 0 &&
              values.every((v, i) => i === 0 || v <= values[i - 1]),
          );
          if (width === 1280) {
            check(
              `${tag} the card leans at the top and stands at the end (height ratio ${tilts[0].ratio.toFixed(3)} then ${tilts[4].ratio.toFixed(3)})`,
              tilts[0].ratio < 0.995 && Math.abs(tilts[4].ratio - 1) < 0.002,
            );
          } else {
            check(
              `${tag} the card is flat on a narrow screen`,
              tilts.every((e) => Math.abs(e.ratio - 1) < 0.002),
            );
          }
          // The edge: the panel bottom in the middle of the window.
          await page.evaluate(() => {
            const r = document.querySelector('.cast').getBoundingClientRect();
            window.scrollTo({
              top: window.scrollY + r.bottom - window.innerHeight * 0.6,
              behavior: 'instant',
            });
          });
          await page.waitForTimeout(500);
          const faded = jump(await strip(page));
          await page.screenshot({ path: `${edgeOut}/edge-${theme}-${width}-${mode}-${name}.png` });
          await page.addStyleTag({ content: '.cast::after { display: none !important; }' });
          await page.waitForTimeout(200);
          const hard = jump(await strip(page));
          check(
            `${tag} no edge: the largest step between rows is ${faded.toFixed(2)} (without the fade ${hard.toFixed(2)})`,
            faded < 5 && (faded < hard / 4 || hard < 8),
          );
          report[`edge ${tag}`] = { faded, hard, tilts: values };
          await context.close();
          check(`${tag} no error`, errors.length === 0, errors.join(' | '));
        }
        // Reduced motion: upright, no tilt written.
        const tag = `${name} ${theme} ${width} reduced`;
        const { context, page } = await open(browser, { width, theme, reduced: true });
        const state = await page.evaluate(() => {
          const card = document.querySelector('.cast .float');
          return {
            tilt: card.style.getPropertyValue('--tilt'),
            ratio: card.getBoundingClientRect().height / card.offsetHeight,
          };
        });
        check(`${tag} the card is upright`, state.tilt === '' && Math.abs(state.ratio - 1) < 0.002);
        await context.close();
      }
    }
    await browser.close();
  }
}

/* D125: the recording of the scroll: the card stands up, the glow fades into the next section, and back. */
if (flags.includes('--scroll-record')) {
  const edgeOut = `${docs}/captures/d125`;
  await mkdir(edgeOut, { recursive: true });
  const browser = await chromium.launch();
  for (const theme of ['dark', 'light']) {
    for (const width of [1280, 360]) {
      const { context, page } = await open(browser, {
        width,
        theme,
        recordVideo: { dir: `${edgeOut}/raw`, size: sizes[width] },
      });
      const total = await page.evaluate(() => document.documentElement.scrollHeight);
      const stop = Math.min(total - sizes[width].height, Math.round(sizes[width].height * 2.2));
      await page.mouse.move(sizes[width].width / 2, sizes[width].height * 0.6);
      await page.waitForTimeout(1500);
      for (let i = 1; i <= 60; i++) {
        await page.evaluate(
          (y) => window.scrollTo({ top: y, behavior: 'instant' }),
          (stop * i) / 60,
        );
        await page.waitForTimeout(50);
      }
      await page.waitForTimeout(800);
      for (let i = 59; i >= 0; i--) {
        await page.evaluate(
          (y) => window.scrollTo({ top: y, behavior: 'instant' }),
          (stop * i) / 60,
        );
        await page.waitForTimeout(40);
      }
      await page.waitForTimeout(1200);
      await context.close();
      await writeFile(
        `${edgeOut}/scroll-${theme}-${width}.webm`,
        await readFile(await page.video().path()),
      );
    }
  }
  await browser.close();
}

report.results = results;
const reportDir =
  flags.length > 0 && flags.every((flag) => ['--edge', '--scroll-record'].includes(flag))
    ? `${docs}/captures/d125`
    : out;
await writeFile(
  `${reportDir}/report${flags.length ? `-${flags.map((f) => f.slice(2)).join('-')}` : ''}.json`,
  JSON.stringify(report, null, 2),
);
server.close();
sketchServer.close();
process.exit(failed ? 1 : 0);
