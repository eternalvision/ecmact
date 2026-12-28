import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdtemp, readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { names, engineNames } from './lists.mjs';
import { frankfurterAnswer, githubAnswer } from './fixtures/services.mjs';

/*
 * Shared helpers of the scripts of this session (US0.2): a local server under the base path, the three engines,
 * the fixtures that answer the origins, the builder of a session page (PL4), the contrast maths and the records.
 * Run every script from the repository root, on Node 22, after `npm run build --workspace packages/site` when a
 * script reads the built site.
 */

export const repo = process.cwd();
export const session = `${repo}/docs/sessions/19122026-WidgetSet`;
export const require = createRequire(`${repo}/package.json`);
export const playwright = require('playwright');
export const { PNG } = require('pngjs');
export const dist = `${repo}/packages/site/dist`;
export const siteRoot = `${repo}/packages/site`;
export const base = '/ecmact';

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.txt': 'text/plain',
  '.webmanifest': 'application/manifest+json',
  '.mp3': 'audio/mpeg',
};

/**
 * Reads the arguments of a script: `--name value` pairs and bare flags.
 *
 * @returns {Record<string, string|true>} The arguments.
 */
export const args = () => {
  const out = {};
  const list = process.argv.slice(2);
  for (let i = 0; i < list.length; i++) {
    if (!list[i].startsWith('--')) continue;
    const next = list[i + 1];
    if (next !== undefined && !next.startsWith('--')) out[list[i].slice(2)] = list[++i];
    else out[list[i].slice(2)] = true;
  }
  return out;
};

/**
 * Starts a local server under the base path of the site. The folders are tried in order; a map of memory files
 * (path to text) wins over them.
 *
 * @param {{folders: {prefix: string, root: string}[], memory?: Record<string, string>}} options - What to serve.
 * @returns {Promise<{origin: string, close: () => void}>} The origin, with the base path not included.
 */
export const serve = async ({ folders, memory = {} }) => {
  const server = createServer(async (request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
    if (memory[path] !== undefined) {
      response.writeHead(200, { 'content-type': types[extname(path)] ?? 'text/html' });
      return response.end(memory[path]);
    }
    for (const { prefix, root } of folders) {
      if (!path.startsWith(prefix)) continue;
      let file = join(root, path.slice(prefix.length));
      if (path.endsWith('/')) file = join(file, 'index.html');
      try {
        const body = await readFile(file);
        const type = types[extname(file)] ?? 'application/octet-stream';
        // a media element asks for a part of its file (WebKit does not play without the answer 206).
        const range =
          type.startsWith('audio/') && /^bytes=(\d+)-(\d*)$/.exec(request.headers.range);
        if (range) {
          const from = Number(range[1]);
          const to = range[2] ? Math.min(Number(range[2]), body.length - 1) : body.length - 1;
          response.writeHead(206, {
            'content-type': type,
            'content-range': `bytes ${from}-${to}/${body.length}`,
            'accept-ranges': 'bytes',
            'content-length': to - from + 1,
          });
          return response.end(body.subarray(from, to + 1));
        }
        response.writeHead(200, { 'content-type': type });
        return response.end(body);
      } catch {
        /* try the next folder, then the SPA fallback */
      }
    }
    const spa = folders.find((folder) => folder.root === dist);
    if (spa && path.startsWith(spa.prefix) && !extname(path)) {
      response.writeHead(200, { 'content-type': 'text/html' });
      return response.end(await readFile(join(dist, 'index.html')));
    }
    response.writeHead(404);
    response.end();
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  return { origin: `http://localhost:${server.address().port}`, close: () => server.close() };
};

/** Serves the built site under the base path. */
export const serveSite = () => {
  if (!existsSync(`${dist}/index.html`))
    throw new Error('no build: run `npm run build --workspace packages/site` first');
  return serve({ folders: [{ prefix: `${base}/`, root: dist }] });
};

/**
 * Starts a browser that makes no sound: a script may play the real clip of `audio-clip`, and nobody at the machine is
 * to hear it. The widget is not changed. Chromium has a switch and Firefox a preference; WebKit has neither, so every
 * page of it mutes a media element just before it plays, which keeps `play`, `pause`, `ended` and seeking as they are.
 *
 * @param {string} name - The engine.
 * @returns {Promise<import('playwright').Browser>} The browser.
 */
export const launchSilent = async (name) => {
  const quiet = {
    chromium: { args: ['--mute-audio'] },
    firefox: { firefoxUserPrefs: { 'media.volume_scale': '0.0' } },
  };
  const browser = await playwright[name].launch(quiet[name]);
  if (name !== 'webkit') return browser;
  const mute = () => {
    const real = window.HTMLMediaElement.prototype.play;
    window.HTMLMediaElement.prototype.play = function play() {
      this.muted = true;
      return real.call(this);
    };
  };
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (options) => {
    const context = await newContext(options);
    await context.addInitScript(mute);
    return context;
  };
  const newPage = browser.newPage.bind(browser);
  browser.newPage = async (options) => {
    const page = await newPage(options);
    await page.addInitScript(mute);
    return page;
  };
  return browser;
};

/**
 * Runs a function in each of the three engines, with a browser for each, and closes the browser after it.
 *
 * @param {(name: string, browser: import('playwright').Browser) => Promise<unknown>} run - What to do.
 * @param {string[]} [only] - The engines to run; all three by default.
 * @returns {Promise<Record<string, unknown>>} The results by engine.
 */
export const eachEngine = async (run, only = engineNames) => {
  const out = {};
  for (const name of only) {
    const browser = await launchSilent(name);
    try {
      out[name] = await run(name, browser);
    } finally {
      await browser.close();
    }
  }
  return out;
};

/** A photo-free PNG of a flat grey, for the images that a fixture answers. */
export const flatPng = (width = 32, height = 20, grey = 128) => {
  const png = new PNG({ width, height });
  png.data.fill(grey);
  return PNG.sync.write(png);
};

/** The answers of the origins that the widgets may contact (N01). Everything else is refused. */
export const fixtureAnswers = {
  'api.github.com': githubAnswer,
  'api.frankfurter.dev': frankfurterAnswer,
  'interactive-examples.mdn.mozilla.net': () => ({
    contentType: 'video/mp4',
    body: Buffer.alloc(16),
  }),
  'cdn.bsky.app': () => ({ contentType: 'image/png', body: flatPng() }),
  'public.api.bsky.app': () => ({
    contentType: 'application/json',
    body: JSON.stringify({ feed: [] }),
  }),
  'api.exchange.coinbase.com': () => ({
    contentType: 'application/json',
    body: JSON.stringify([]),
  }),
  'api.open-meteo.com': () => ({ contentType: 'application/json', body: JSON.stringify({}) }),
};

/**
 * Answers every request that leaves the local server: from a fixture where one exists and is allowed, and refused
 * otherwise. Every request is kept, so a script can list them (AC-08: with the network refused the scripts run).
 *
 * @param {import('playwright').BrowserContext} context - The context.
 * @param {{refuse?: boolean, status?: Record<string, number>, pending?: boolean}} [options] - `refuse` refuses even
 * the fixtures; `status` answers an origin with a status (a 429, say); `pending` makes the commit activity of GitHub
 * answer 202, as it does while it counts.
 * @returns {{requests: {url: string, origin: string, local: boolean, outcome: string}[]}} The log.
 */
export const installFixtures = async (
  context,
  { refuse = false, status = {}, pending = false } = {},
) => {
  const log = { requests: [] };
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    const entry = { url: route.request().url(), origin: url.origin, local, outcome: 'served' };
    log.requests.push(entry);
    if (local || url.protocol === 'data:' || url.protocol === 'blob:') return route.continue();
    const answer = fixtureAnswers[url.hostname];
    if (status[url.hostname]) {
      entry.outcome = `status ${status[url.hostname]}`;
      return route.fulfill({
        status: status[url.hostname],
        headers: { 'access-control-allow-origin': '*' },
        body: '',
      });
    }
    if (refuse || !answer) {
      entry.outcome = 'refused';
      return route.abort();
    }
    entry.outcome = 'fixture';
    const { status: answered = 200, contentType, body } = answer(url, { pending });
    return route.fulfill({
      status: answered,
      headers: { 'access-control-allow-origin': '*' },
      contentType,
      body,
    });
  });
  return log;
};

/**
 * Bundles the source of an entry as a classic script (PL4), with the aliases of the site. The stylesheets that the
 * entry imports come out as a file of the same name beside the script.
 *
 * @param {string} source - The source of the entry, a module of TypeScript; `/src/...` reads the sources of the site.
 * @param {string} [name] - The name of the script, without the extension.
 * @returns {Promise<{dir: string, file: string, css: string}>} The folder of the build and the file names.
 */
export const buildEntry = async (source, name = 'session') => {
  const { build } = await import(require.resolve('vite', { paths: [siteRoot] }));
  const dir = await mkdtemp(join(tmpdir(), 'widget-session-'));
  const entry = join(dir, 'entry.ts');
  await writeFile(entry, source);
  await build({
    configFile: false,
    root: siteRoot,
    logLevel: 'error',
    base: `${base}/`,
    resolve: {
      alias: [
        { find: /^ecmact$/, replacement: `${repo}/src/index.ts` },
        { find: /^@site\//, replacement: `${siteRoot}/src/` },
      ],
    },
    build: {
      outDir: join(dir, 'out'),
      emptyOutDir: true,
      lib: {
        entry,
        formats: ['iife'],
        name: 'EcmactSession',
        fileName: () => `${name}.js`,
        cssFileName: name,
      },
    },
  });
  return { dir: join(dir, 'out'), file: `${name}.js`, css: `${name}.css` };
};

/**
 * Builds the temporary script of a session page (PL4): the `define` functions of the widgets that the list names,
 * bundled as a classic script with the aliases of the site, the fonts beside it as for the public script.
 *
 * @param {string[]} tags - The tags.
 * @param {string} [name] - The name of the script, without the extension.
 * @returns {Promise<{dir: string, file: string}>} The folder of the build and the file name of the script.
 */
export const buildSession = async (tags, name = 'session') => {
  const lines = tags.map((tag) => {
    const { file, define } = names(tag);
    return `import { ${define} } from '/src/widgets/${file}.ts';`;
  });
  return buildEntry(
    `${lines.join('\n')}\n${tags.map((tag) => `${names(tag).define}();`).join('\n')}\n`,
    name,
  );
};

/**
 * Makes the HTML of a session page that shows widgets of a list, one under the other, in a column of a given width.
 *
 * @param {{tag: string, attributes?: Record<string, string>}[]} items - The widgets.
 * @param {{width?: number, background?: string, script?: string}} [options] - The width of the column, the ground.
 * @returns {string} The HTML.
 */
export const sessionPage = (
  items,
  { width = 360, background = '#f1f0ec', script = `${base}/embed/session.js` } = {},
) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>session</title>
<style>body{margin:0;padding:24px;background:${background};font:16px/1.4 system-ui}
.row{width:${width}px;margin:0 0 24px;position:relative}</style></head>
<body>${items
  .map(({ tag, attributes = {} }) => {
    const attrs = Object.entries(attributes)
      .map(([k, v]) => ` ${k}="${String(v).replace(/"/g, '&quot;')}"`)
      .join('');
    return `<div class="row" data-tag="${tag}"><${tag}${attrs}></${tag}></div>`;
  })
  .join('\n')}
<script src="${script}"></script></body></html>`;

/**
 * Serves a session page and its script with the fonts beside it, as the public script serves them.
 *
 * @param {string[]} tags - The tags.
 * @param {(origin: string) => {path: string, html: string}[]} pages - The pages to serve, by path under the base.
 * @returns {Promise<{origin: string, close: () => void}>} The server.
 */
export const serveSession = async (tags, pages) => serveBuilt(await buildSession(tags), pages);

/**
 * Serves the pages and a build that is already made, with the fonts of the widgets beside it as the public script
 * serves them and the fonts of the site under `/fonts/`.
 *
 * @param {{dir: string}} built - The build.
 * @param {{path: string, html: string}[]} pages - The pages to serve, by path under the base.
 * @returns {Promise<{origin: string, close: () => void}>} The server.
 */
export const serveBuilt = (built, pages) => {
  const memory = {};
  pages.forEach(({ path, html }) => (memory[`${base}${path}`] = html));
  return serve({
    memory,
    folders: [
      { prefix: `${base}/embed/fonts/`, root: `${siteRoot}/widget-public/fonts` },
      { prefix: `${base}/embed/`, root: built.dir },
      { prefix: `${base}/fonts/`, root: `${siteRoot}/public/fonts` },
      { prefix: `${base}/audio/`, root: `${siteRoot}/public/audio` },
    ],
  });
};

/** The relative luminance of an sRGB colour. */
export const lum = ([r, g, b]) => {
  const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

/** The contrast ratio of two sRGB colours. */
export const ratio = (a, b) => {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/**
 * Parses a computed colour.
 *
 * @param {string} text - `rgb(...)` or `rgba(...)`.
 * @returns {[number, number, number, number]} The channels and the alpha.
 */
export const parseColor = (text) => {
  const m = text.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0];
  return [m[0], m[1], m[2], m[3] ?? 1];
};

/**
 * Writes a record of a script.
 *
 * @param {string} name - The name of the file, without the extension.
 * @param {unknown} data - The data.
 * @param {{system?: boolean}} [extra] - Whether to add the system line.
 */
export const writeRecord = async (name, data) => {
  await mkdir(`${session}/measure`, { recursive: true });
  const file = `${session}/measure/${name}.json`;
  await writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
  return file;
};

/**
 * Says where and on what a number was measured: the script, the system and the commit (section 7.9).
 *
 * @param {string} script - The name of the script.
 * @returns {Promise<Record<string, string>>} The line.
 */
export const stamp = async (script) => {
  const { execSync } = await import('node:child_process');
  return {
    script,
    system: `${process.platform} ${process.arch}, node ${process.version}`,
    commit: execSync('git rev-parse --short HEAD', { cwd: repo }).toString().trim(),
    at: new Date().toISOString(),
  };
};

/** The gzip size of a buffer or text. */
export const gz = (data) => gzipSync(data, { level: 9 }).length;

/**
 * Makes the body of a skeleton script: it opens the built site in the three engines, takes its arguments and writes
 * an empty record that names the story which makes the script work.
 *
 * @param {{script: string, story: string, measures: string}} options - The script, its story and what it will measure.
 */
export const skeleton = async ({ script, story, measures }) => {
  const server = await serveSite();
  try {
    const engines = await eachEngine(async (name, browser) => {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const log = await installFixtures(context);
      const page = await context.newPage();
      const response = await page.goto(`${server.origin}${base}/`);
      const title = await page.title();
      await context.close();
      return {
        opened: response?.status() === 200,
        title,
        requests: log.requests.length,
        left: log.requests.filter((r) => !r.local && r.outcome === 'refused').map((r) => r.url),
      };
    });
    const record = {
      ...(await stamp(script)),
      status: 'skeleton',
      makesItWork: story,
      measures,
      args: args(),
      engines,
      results: [],
    };
    console.log(`${script}: empty record, written by ${story}`);
    console.log(await writeRecord(script, record));
  } finally {
    server.close();
  }
};

/**
 * The ratio of the ring of the arrow against the pixels just outside and just inside it: the border colour, mixed
 * with its alpha over the pixel beside it. The ring is drawn by a span and not by a control, so `measure` does not
 * read it (US5.1 AC-06).
 */
export const ringRatio = async (page, host = 'scroll-badge') => {
  const ring = await page.evaluate((tag) => {
    const arrow = document.querySelector(tag).shadowRoot.querySelector('.arrow');
    const box = arrow.getBoundingClientRect();
    const style = getComputedStyle(arrow);
    const colour = style.borderTopColor;
    const drawn =
      style.borderTopStyle === 'solid' &&
      parseFloat(style.borderTopWidth) >= 1 &&
      style.opacity === '1' &&
      style.visibility === 'visible';
    return { drawn, x: box.x + box.width / 2, y: box.y + box.height / 2, r: box.width / 2, colour };
  }, host);
  // a ring that is not drawn has no contrast.
  if (!ring.drawn) return { worst: 0, low: 0 };
  const shot = PNG.sync.read(await page.screenshot());
  const dpr = shot.width / page.viewportSize().width;
  // `rgb()` counts to 255 and `color(srgb ...)` to 1.
  const scale = ring.colour.startsWith('color(') ? 255 : 1;
  const numbers = ring.colour.match(/[\d.]+/g).map(Number);
  const [r, g, b] = numbers.slice(0, 3).map((value) => value * scale);
  const alpha = numbers[3] ?? 1;
  const all = [];
  for (let angle = 0; angle < 360; angle += 3) {
    for (const radius of [ring.r + 2, ring.r - 3]) {
      const x = Math.round((ring.x + radius * Math.cos((angle * Math.PI) / 180)) * dpr);
      const y = Math.round((ring.y + radius * Math.sin((angle * Math.PI) / 180)) * dpr);
      const at = (y * shot.width + x) * 4;
      const ground = [shot.data[at], shot.data[at + 1], shot.data[at + 2]];
      const mixed = [r, g, b].map((c, i) => c * alpha + ground[i] * (1 - alpha));
      all.push(ratio(mixed, ground));
    }
  }
  all.sort((a, b) => a - b);
  const round = (value) => Math.round(value * 100) / 100;
  // the lowest, and the 20th percentile, which one light speck of a film grain does not decide.
  return { worst: round(all[0]), low: round(all[Math.floor(all.length * 0.2)]) };
};

/**
 * The largest arc of the ring of words of `scroll-badge` with no glyph on it, in degrees: the band the letters stand in,
 * in a shot with the words and in one without them. Words that fall off their path are drawn in neither shot of the
 * overflow check, so only this sees an empty or a part empty ring (US5.1).
 */
export const emptyArc = async (page) => {
  const box = await page.locator('scroll-badge .badge').boundingBox();
  const hide = (value) =>
    page.evaluate((v) => {
      const root = document.querySelector('scroll-badge').shadowRoot;
      root.querySelector('.turn text:not(.probe)').style.visibility = v;
    }, value);
  const whole = PNG.sync.read(await page.screenshot());
  await hide('hidden');
  const bare = PNG.sync.read(await page.screenshot());
  await hide('');
  const dpr = whole.width / page.viewportSize().width;
  const unit = box.width / 120;
  const inked = [];
  for (let angle = 0; angle < 360; angle += 1) {
    let ink = false;
    for (let radius = 47; radius <= 53 && !ink; radius += 0.5) {
      const x = box.x + box.width / 2 + radius * unit * Math.cos((angle * Math.PI) / 180);
      const y = box.y + box.height / 2 + radius * unit * Math.sin((angle * Math.PI) / 180);
      const at = (Math.round(y * dpr) * whole.width + Math.round(x * dpr)) * 4;
      ink = [0, 1, 2].some((i) => Math.abs(whole.data[at + i] - bare.data[at + i]) > 24);
    }
    inked.push(ink);
  }
  if (!inked.includes(true)) return 360;
  let run = 0;
  let most = 0;
  // twice round, so that an arc over the start is counted whole.
  for (const ink of [...inked, ...inked]) {
    run = ink ? 0 : run + 1;
    most = Math.max(most, run);
  }
  return most;
};
