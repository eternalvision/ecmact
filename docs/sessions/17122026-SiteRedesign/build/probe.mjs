import fs from 'node:fs';
import http from 'node:http';
import pw from 'playwright';
import { PNG } from 'pngjs';

/*
 * The probes of US0.1 (the open points of section 4 of the plan). Run from the repository root:
 *
 *   OUT=docs/sessions/17122026-SiteRedesign/measure ENGINES=chromium,firefox,webkit node docs/sessions/17122026-SiteRedesign/build/probe.mjs
 *
 * Environment: OUT (folder of the records), ENGINES, PORT (default 4180 for the local page of the probes).
 *
 * What it probes, in each engine:
 * - webgl: whether `webgl2` and `webgl` give a context in the headless engine, which renderer, and whether a
 *   program compiles, links and draws a pixel;
 * - services: from a page of another origin (a local page), whether Coinbase, Bluesky, the picture host that
 *   a Bluesky answer names and the film host answer a request with `credentials: 'omit'` and no referrer, the
 *   shape of the answers, and the size of the film; whether the picture loads as `img crossorigin=anonymous`
 *   and the film plays from a blob address;
 * - player: the `/embed` page of the player in a frame, for each sandbox set from `allow-scripts` up: whether it
 *   loads, what its network does, what it shows when nothing plays, its console errors; and the colour
 *   scheme matrix (the host prefers light or dark, the frame element has no `color-scheme`, `light`, `dark` or
 *   `light dark`): whether the frame is painted opaque.
 * Every request goes out with no cookie, no credential and no referrer, and from a context that holds nothing:
 * the probes do not seed a cookie either. Each step has a time limit and is recorded as a timeout when it has
 * no answer. The local page sets no cookie.
 */
const OUT = process.env.OUT ?? 'docs/sessions/17122026-SiteRedesign/measure';
const PORT = Number(process.env.PORT ?? 4180);
const ENGINES = (process.env.ENGINES ?? 'chromium,firefox,webkit').split(',');
const LIMIT = 15000;

const COINBASE = 'https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=900';
const BLUESKY =
  'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=esa.int&limit=10&filter=posts_with_media';
const FILM = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
const PLAYER = 'https://spotify-widget.eternalvision.cc/embed';
const SANDBOXES = [
  'allow-scripts',
  'allow-scripts allow-popups',
  'allow-scripts allow-same-origin',
  'allow-scripts allow-same-origin allow-popups',
];
const FRAME_SCHEMES = ['(none)', 'light', 'dark', 'light dark'];

/** The local page of the probes: an origin that is not any of the probed ones, with no cookie. */
const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://127.0.0.1:${PORT}`);
  response.setHeader('content-type', 'text/html; charset=utf-8');
  if (url.pathname === '/host') {
    const sandbox = SANDBOXES.find((value) => value === url.searchParams.get('sandbox'));
    const scheme = FRAME_SCHEMES.find((value) => value === url.searchParams.get('scheme'));
    if (sandbox === undefined || scheme === undefined) {
      response.statusCode = 400;
      response.end('unknown probe');
      return;
    }
    const style = scheme && scheme !== '(none)' ? `color-scheme:${scheme};` : '';
    response.end(
      `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#c33">` +
        `<iframe id="f" src="${PLAYER}" sandbox="${sandbox}" referrerpolicy="no-referrer" ` +
        `style="${style}width:400px;height:560px;border:0;display:block" title="Player"></iframe>`,
    );
    return;
  }
  response.end('<!doctype html><meta charset="utf-8"><title>probe</title><body>probe');
});
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));

/** Runs in the page: tries WebGL. */
const webglProbe = () => {
  const result = {};
  for (const kind of ['webgl2', 'webgl']) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 16;
    const gl = canvas.getContext(kind);
    if (!gl) {
      result[kind] = { context: false };
      continue;
    }
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const entry = {
      context: true,
      renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      floatTextures: Boolean(gl.getExtension('OES_texture_float') || kind === 'webgl2'),
    };
    const shader = (type, source) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      return s;
    };
    const program = gl.createProgram();
    const vs = shader(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}');
    const fs = shader(
      gl.FRAGMENT_SHADER,
      'precision mediump float;void main(){gl_FragColor=vec4(1.,0.,0.,1.);}',
    );
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    entry.linked = Boolean(gl.getProgramParameter(program, gl.LINK_STATUS));
    if (entry.linked) {
      gl.useProgram(program);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const at = gl.getAttribLocation(program, 'p');
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const pixel = new Uint8Array(4);
      gl.readPixels(8, 8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      entry.drawsRed = pixel[0] === 255 && pixel[1] === 0;
    }
    result[kind] = entry;
  }
  return result;
};

/** Runs in the page: the probes of the four origins. */
const servicesProbe = async ({ coinbase, bluesky, film, limit }) => {
  const timed = async (name, run) => {
    const started = performance.now();
    try {
      const value = await run(AbortSignal.timeout(limit));
      return { name, ok: true, ms: Math.round(performance.now() - started), ...value };
    } catch (error) {
      return {
        name,
        ok: false,
        ms: Math.round(performance.now() - started),
        error: `${error.name}: ${error.message}`,
      };
    }
  };
  const options = (signal) => ({
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    mode: 'cors',
    signal,
  });
  const out = {};
  out.coinbase = await timed('coinbase', async (signal) => {
    const response = await fetch(coinbase, options(signal));
    const body = await response.json();
    return {
      status: response.status,
      isArray: Array.isArray(body),
      rows: body.length,
      firstRow: Array.isArray(body[0]) ? body[0].length : null,
      sampleTypes: Array.isArray(body[0]) ? body[0].map((v) => typeof v) : null,
    };
  });
  let thumb = null;
  out.bluesky = await timed('bluesky', async (signal) => {
    const response = await fetch(bluesky, options(signal));
    const body = await response.json();
    const hosts = new Set();
    const kinds = new Set();
    const walk = (value) => {
      if (typeof value === 'string' && /^https:\/\//.test(value)) hosts.add(new URL(value).host);
      else if (value && typeof value === 'object') {
        if (typeof value.$type === 'string' && value.$type.startsWith('app.bsky.embed'))
          kinds.add(value.$type);
        Object.values(value).forEach(walk);
      }
    };
    walk(body);
    thumb =
      body.feed?.flatMap((item) => item.post?.embed?.images ?? []).map((image) => image.thumb)[0] ??
      null;
    return {
      status: response.status,
      topKeys: Object.keys(body),
      posts: body.feed?.length ?? null,
      postKeys: Object.keys(body.feed?.[0]?.post ?? {}),
      urlHosts: [...hosts],
      embedKinds: [...kinds],
      imageHost: thumb ? new URL(thumb).host : null,
    };
  });
  out.pictureFetch = thumb
    ? await timed('picture fetch (cors, omit)', async (signal) => {
        const response = await fetch(thumb, options(signal));
        const blob = await response.blob();
        return { status: response.status, type: blob.type, bytes: blob.size };
      })
    : { name: 'picture fetch', ok: false, error: 'no picture in the answer' };
  out.pictureImg = thumb
    ? await timed(
        'img crossorigin=anonymous',
        () =>
          new Promise((resolve, reject) => {
            const image = new Image();
            image.crossOrigin = 'anonymous';
            image.referrerPolicy = 'no-referrer';
            image.onload = () => resolve({ loaded: true, width: image.naturalWidth });
            image.onerror = () => reject(new Error('img error'));
            image.src = thumb;
            setTimeout(() => reject(new Error('timeout')), limit);
          }),
      )
    : { name: 'img', ok: false, error: 'no picture in the answer' };
  out.pictureImgPlain = thumb
    ? await timed(
        'img without crossorigin',
        () =>
          new Promise((resolve, reject) => {
            const image = new Image();
            image.referrerPolicy = 'no-referrer';
            image.onload = () => resolve({ loaded: true, width: image.naturalWidth });
            image.onerror = () => reject(new Error('img error'));
            image.src = thumb;
            setTimeout(() => reject(new Error('timeout')), limit);
          }),
      )
    : { name: 'img', ok: false, error: 'no picture in the answer' };
  let blobUrl = null;
  out.film = await timed('film fetch (cors, omit)', async (signal) => {
    const response = await fetch(film, options(signal));
    const blob = await response.blob();
    blobUrl = URL.createObjectURL(blob);
    return {
      status: response.status,
      type: blob.type,
      bytes: blob.size,
      contentLength: response.headers.get('content-length'),
    };
  });
  out.filmPlay = blobUrl
    ? await timed(
        'film from a blob address',
        () =>
          new Promise((resolve, reject) => {
            const video = document.createElement('video');
            video.muted = true;
            video.preload = 'metadata';
            video.onloadedmetadata = () =>
              resolve({
                duration: video.duration,
                width: video.videoWidth,
                height: video.videoHeight,
                canPlayMp4: video.canPlayType('video/mp4; codecs="avc1.42E01E"'),
              });
            video.onerror = () =>
              reject(
                new Error(
                  `video error ${video.error?.code}; canPlayType mp4 ${video.canPlayType('video/mp4; codecs="avc1.42E01E"') || '(empty)'}`,
                ),
              );
            video.src = blobUrl;
            setTimeout(() => reject(new Error('timeout')), limit);
          }),
      )
    : { name: 'film play', ok: false, error: 'no film bytes' };
  return out;
};

/** Reads what a frame shows: its text (shadow roots included), its colour scheme and its custom elements. */
const frameProbe = () => {
  const text = [];
  const tags = new Set();
  const walk = (root) => {
    for (const node of root.querySelectorAll('*')) {
      if (node.tagName.includes('-')) tags.add(node.tagName.toLowerCase());
      if (node.shadowRoot) walk(node.shadowRoot);
    }
    const content = (root.body ?? root).innerText ?? root.textContent ?? '';
    if (content.trim()) text.push(content.trim());
  };
  walk(document);
  const meta = document.querySelector('meta[name="color-scheme"]')?.content ?? null;
  return {
    idle: text.some((piece) => piece.startsWith('Not playing')),
    textLength: text.join(' | ').length,
    tags: [...tags],
    colorScheme: getComputedStyle(document.documentElement).colorScheme,
    metaColorScheme: meta,
    prefersDark: matchMedia('(prefers-color-scheme: dark)').matches,
    documentBackground: getComputedStyle(document.body).backgroundColor,
    htmlBackground: getComputedStyle(document.documentElement).backgroundColor,
    origin: String(location.origin),
  };
};

/** One player frame: loads it with a sandbox set and records what happens. */
const playerRun = async (
  browser,
  sandbox,
  { scheme = 'dark', frameScheme = '(none)', shot = null } = {},
) => {
  const context = await browser.newContext({
    viewport: { width: 420, height: 580 },
    colorScheme: scheme,
  });
  const page = await context.newPage();
  const requests = [];
  const consoleLines = [];
  const pageErrors = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()))
      consoleLines.push(`${message.type()}: ${message.text().slice(0, 200)}`);
  });
  page.on('pageerror', (error) => pageErrors.push(String(error).slice(0, 200)));
  page.on('requestfinished', async (request) => {
    if (!request.url().startsWith('http://127.0.0.1')) {
      const response = await request.response();
      const headers = await request.allHeaders();
      const answer = (await response?.allHeaders()) ?? {};
      requests.push({
        url: request.url().split('?')[0],
        type: request.resourceType(),
        status: response?.status() ?? null,
        cookieHeader: 'cookie' in headers,
        referer: headers.referer ?? null,
        answer: Object.fromEntries(
          [
            'x-frame-options',
            'content-security-policy',
            'access-control-allow-origin',
            'content-type',
          ].map((name) => [name, answer[name] ?? null]),
        ),
        setCookie: 'set-cookie' in answer,
      });
    }
  });
  page.on('requestfailed', (request) =>
    requests.push({
      url: request.url().split('?')[0],
      type: request.resourceType(),
      status: null,
      failure: request.failure()?.errorText,
    }),
  );
  let loaded = false;
  try {
    await page.goto(
      `http://127.0.0.1:${PORT}/host?sandbox=${encodeURIComponent(sandbox)}&scheme=${encodeURIComponent(frameScheme)}`,
      { waitUntil: 'load', timeout: LIMIT },
    );
    const handle = await page.$('#f');
    const frame = await handle.contentFrame();
    await frame.waitForLoadState('load', { timeout: LIMIT });
    loaded = true;
    await page.waitForTimeout(4000);
    const state = await frame
      .evaluate(frameProbe)
      .catch((error) => ({ error: String(error).slice(0, 200) }));
    const png = PNG.sync.read(
      await page.screenshot({ clip: { x: 0, y: 0, width: 400, height: 560 } }),
    );
    const at = (x, y) => [
      ...png.data.subarray((y * png.width + x) * 4, (y * png.width + x) * 4 + 3),
    ];
    const corner = at(396, 556);
    const result = {
      sandbox,
      scheme,
      frameScheme,
      loaded,
      state,
      cornerPixel: corner,
      opaque: !(corner[0] === 204 && corner[1] === 51 && corner[2] === 51),
      requests,
      consoleLines,
      pageErrors,
    };
    if (shot && state.idle) fs.writeFileSync(shot, PNG.sync.write(png));
    await context.close();
    return result;
  } catch (error) {
    await context.close();
    return {
      sandbox,
      scheme,
      frameScheme,
      loaded,
      error: String(error.message ?? error).split('\n')[0],
      requests,
      consoleLines,
      pageErrors,
    };
  }
};

/** Reads the headers of the answers from Node, with an Origin header and nothing else (no cookie, no credential). */
const headersProbe = async () => {
  const names = [
    'access-control-allow-origin',
    'access-control-expose-headers',
    'x-frame-options',
    'content-security-policy',
    'set-cookie',
    'accept-ranges',
    'content-length',
    'content-type',
  ];
  const ask = async (url) => {
    try {
      const response = await fetch(url, {
        headers: { origin: `http://127.0.0.1:${PORT}`, 'user-agent': 'ecmact-probe' },
        signal: AbortSignal.timeout(LIMIT),
      });
      return {
        status: response.status,
        headers: Object.fromEntries(
          names.map((name) => [
            name,
            name === 'set-cookie'
              ? response.headers.has(name)
              : (response.headers.get(name) ?? null),
          ]),
        ),
        response,
      };
    } catch (error) {
      return { error: String(error.name ?? error) };
    }
  };
  const out = {};
  for (const [key, url] of Object.entries({
    coinbase: COINBASE,
    bluesky: BLUESKY,
    film: FILM,
    player: PLAYER,
    playerApi: PLAYER.replace('/embed', '/api/now-playing'),
    playerScript: PLAYER.replace('/embed', '/widget.js'),
  })) {
    const { response, ...rest } = await ask(url);
    out[key] = rest;
    if (key === 'bluesky' && response) {
      const body = await response.json();
      const counts = {};
      const walk = (value) => {
        if (typeof value === 'string' && /^https:\/\//.test(value))
          counts[new URL(value).host] = (counts[new URL(value).host] ?? 0) + 1;
        else if (value && typeof value === 'object') Object.values(value).forEach(walk);
      };
      walk(body);
      out.blueskyUrlCounts = counts;
      const thumb = body.feed
        ?.flatMap((item) => item.post?.embed?.images ?? [])
        .map((image) => image.thumb)[0];
      if (thumb) {
        const picture = await ask(thumb);
        await picture.response?.arrayBuffer().catch(() => null);
        delete picture.response;
        out.picture = picture;
      }
    } else if (key === 'playerApi' && response) {
      const body = await response.json();
      out.playerApiKeys = Object.keys(body);
    } else if (key === 'playerScript' && response) {
      const text = await response.text();
      out.playerScriptMentions = {
        localStorage: text.includes('localStorage'),
        locationOrigin: text.includes('location.origin'),
        cookie: text.includes('document.cookie'),
        windowOpen: text.includes('window.open'),
      };
    } else if (response) await response.arrayBuffer().catch(() => null);
  }
  return out;
};

const record = { probedAt: new Date().toISOString(), engines: {} };
fs.mkdirSync(OUT, { recursive: true });
try {
  for (const name of ENGINES) {
    const browser = await pw[name].launch();
    const entry = { version: browser.version() };
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${PORT}/`);
    entry.webgl = await page.evaluate(webglProbe);
    entry.services = await page.evaluate(servicesProbe, {
      coinbase: COINBASE,
      bluesky: BLUESKY,
      film: FILM,
      limit: LIMIT,
    });
    await context.close();
    entry.player = [];
    for (const sandbox of SANDBOXES) entry.player.push(await playerRun(browser, sandbox));
    entry.scheme = [];
    for (const sandbox of [SANDBOXES[0], SANDBOXES[2]]) {
      for (const scheme of ['light', 'dark']) {
        for (const frameScheme of FRAME_SCHEMES) {
          const shot =
            name === 'chromium' &&
            sandbox === SANDBOXES[2] &&
            scheme === 'dark' &&
            ['dark', 'light'].includes(frameScheme)
              ? `${OUT}/player-idle-${frameScheme === 'light' ? 'matched' : 'mismatched'}.png`
              : null;
          entry.scheme.push(await playerRun(browser, sandbox, { scheme, frameScheme, shot }));
        }
      }
    }
    entry.headers = await headersProbe();
    record.engines[name] = entry;
    await browser.close();
    console.log(name, 'done');
  }
} finally {
  server.close();
}
fs.writeFileSync(`${OUT}/probe.json`, `${JSON.stringify(record, null, 2)}\n`);
console.log(`written ${OUT}/probe.json`);
