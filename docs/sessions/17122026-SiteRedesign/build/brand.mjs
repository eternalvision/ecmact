import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

/*
 * The captures of US5.1 (W12, R01 to R05). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/brand.mjs
 *
 * It draws the sheet of W12 from the rendered images (the three lockups, the README head on the light and the dark
 * page of GitHub and on npm, the favicon at 16 and 32 px on a light and a dark tab, the social image), then takes
 * the header of the built site in both themes at 1280 px. It also asks every public image address after the build.
 */
const out = 'docs/sessions/17122026-SiteRedesign/captures/us5.1';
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
    const body = await readFile(join('packages/site/dist', path));
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
}).listen(0);
const base = `http://localhost:${server.address().port}/ecmact`;
await mkdir(out, { recursive: true });

const url = async (file) => `data:image/png;base64,${(await readFile(file)).toString('base64')}`;
const [mono, light, dark, mark, social, favicon] = await Promise.all(
  [
    'public/ecmact-logo.png',
    'public/ecmact-logo-light.png',
    'public/ecmact-logo-dark.png',
    'public/ecmact-mark.png',
    'public/ecmact.png',
    'packages/site/public/favicon.png',
  ].map(url),
);
const svg = (await readFile('packages/site/public/favicon.svg')).toString();
const svgUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const head = `<picture><source media="(prefers-color-scheme: dark)" srcset="${dark}"><source media="(prefers-color-scheme: light)" srcset="${light}"><img src="${mono}" width="360" alt="ECMact"></picture>`;
const tab = (bg, fg) =>
  `<div style="background:${bg};color:${fg};padding:8px 12px;border-radius:8px 8px 0 0;display:inline-flex;gap:8px;align-items:center;font:12px sans-serif"><img src="${favicon}" width="16" height="16"><img src="${favicon}" width="32" height="32"> tab</div>`;
const html = `<body style="margin:0;font:13px sans-serif;background:#888"><style>section{padding:20px;margin:0}.row{display:flex;gap:20px;align-items:center}</style>
<section style="background:#fff;color:#000"><b>One-colour lockup (old address) on white / npm</b><div class="row"><img src="${mono}" width="360"><img src="${mark}" width="64"></div></section>
<section style="background:#0d1117;color:#fff"><b>One-colour lockup on the dark page of GitHub</b><div class="row"><img src="${mono}" width="360"><img src="${mark}" width="64"></div></section>
<section style="background:#fff;color:#000"><b>Light lockup</b><div class="row"><img src="${light}" width="360"></div></section>
<section style="background:#0d1117;color:#fff"><b>Dark lockup</b><div class="row"><img src="${dark}" width="360"></div></section>
<section style="background:#fff;color:#000"><b>Favicon: png and svg at 16 and 32 px on a light tab</b><div class="row">${tab('#dee1e6', '#000')}<img src="${svgUrl}" width="16"><img src="${svgUrl}" width="32"></div></section>
<section style="background:#0d1117;color:#fff"><b>Favicon on a dark tab</b><div class="row">${tab('#35363a', '#fff')}</div></section>
<section style="background:#fff;color:#000"><b>Social image</b><div><img src="${social}" width="256"></div></section></body>`;
const browser = await chromium.launch();
const sheet = await browser.newPage({ viewport: { width: 760, height: 1100 } });
await sheet.setContent(html);
await sheet.screenshot({ path: `${out}/w12-sheet.png`, fullPage: true });
await sheet.close();
for (const [scheme, bg, fg] of [
  ['light', '#dee1e6', '#1f2328'],
  ['dark', '#35363a', '#e8eaed'],
]) {
  // the svg favicon in the scheme of its tab, at 16 and 32 px (R05, W12)
  const page = await browser.newPage({ colorScheme: scheme, viewport: { width: 260, height: 60 } });
  await page.setContent(
    `<body style="margin:0;background:${bg};color:${fg};font:12px sans-serif;display:flex;gap:16px;align-items:center;padding:12px"><img src="${svgUrl}" width="16"><img src="${svgUrl}" width="32"><span>ECMact</span></body>`,
  );
  await page.screenshot({ path: `${out}/favicon-svg-${scheme}-tab.png` });
  await page.close();
}
for (const [scheme, bg] of [
  ['light', '#ffffff'],
  ['dark', '#0d1117'],
]) {
  const page = await browser.newPage({
    colorScheme: scheme,
    viewport: { width: 560, height: 140 },
  });
  await page.setContent(
    `<body style="margin:0;background:${bg};display:grid;place-items:center;height:140px">${head}</body>`,
  );
  await page.screenshot({ path: `${out}/readme-head-${scheme}.png` });
  await page.close();
}
for (const theme of ['light', 'dark']) {
  const page = await browser.newPage({
    colorScheme: theme,
    viewport: { width: 1280, height: 200 },
  });
  await page.goto(`${base}/`);
  await page.waitForSelector('.logo-art');
  await page.screenshot({
    path: `${out}/header-${theme}-1280.png`,
    clip: { x: 0, y: 0, width: 1280, height: 90 },
  });
  await page.close();
}
const addresses = ['ecmact-logo.png', 'favicon.png', 'favicon.svg'];
for (const name of addresses) {
  const response = await fetch(`${base}/${name}`);
  console.log(name, response.status, response.headers.get('content-type'));
  if (response.status !== 200 || !/^image\//.test(response.headers.get('content-type') ?? ''))
    process.exitCode = 1;
}
await browser.close();
server.close();
