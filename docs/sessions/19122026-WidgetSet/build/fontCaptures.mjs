import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { playwright, repo, serve, dist, base, session } from './lib.mjs';

/*
 * The three captures of US0.3 (AC-02), taken in Chromium from mock pages of this session. Each page links the built
 * stylesheet of the site and declares the fetched faces from `packages/site/widget-public/fonts/`, which the local
 * server answers at `<base>/embed/fonts/`. The header and the footer are the ones the built site renders, in the dark
 * theme. Run after `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/19122026-WidgetSet/build/fontCaptures.mjs
 *
 * The pictures go to `captures/us0.3/`: `q5-paper-stage-dark.png`, `q6-russian-headline.png`, `q12-editorial-russian.png`.
 */
const out = `${session}/captures/us0.3`;
await mkdir(out, { recursive: true });
const fonts = `${repo}/packages/site/widget-public/fonts`;
const record = JSON.parse(await readFile(`${session}/measure/fonts.json`, 'utf8'));
const names = {
  'instrument-serif': 'Instrument Serif',
  'playfair-display': 'Playfair Display',
  'inter-tight': 'Inter Tight',
  'jetbrains-mono': 'JetBrains Mono',
  italiana: 'Italiana',
  forum: 'Forum',
  syne: 'Syne',
  unbounded: 'Unbounded',
};
const faces = Object.entries(names)
  .flatMap(([key, family]) =>
    record.families[key].files.map(
      (file) =>
        `@font-face{font-family:'${family}';src:url('${base}/embed/fonts/${file.file}') format('woff2');font-weight:${file.weight};font-style:${file.style};unicode-range:${file.range};font-display:block}`,
    ),
  )
  .join('\n');
const css = (await readdir(`${dist}/assets`)).find((name) => name.endsWith('.css'));

const server = await serve({
  folders: [
    { prefix: `${base}/embed/fonts/`, root: fonts },
    { prefix: `${base}/`, root: dist },
  ],
});
const browser = await playwright.chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await context.addInitScript(() =>
  globalThis.localStorage.setItem(
    'ecmact-site-theme',
    JSON.stringify({ state: { mode: 'dark' }, version: 0 }),
  ),
);
const home = await context.newPage();
await home.goto(`${server.origin}${base}/`, { waitUntil: 'networkidle' });
const frame = await home.evaluate(() => ({
  header: document.querySelector('header')?.outerHTML ?? '',
  footer: document.querySelector('footer')?.outerHTML ?? '',
}));
if (!frame.header || !frame.footer)
  throw new Error('the built site has no header or footer element');

const shell = (
  stage,
) => `<!doctype html><html lang="en" data-theme="dark"><head><meta charset="utf-8">
<link rel="stylesheet" href="${base}/assets/${css}"><style>${faces}
.stage{background:#F1F0EC;color:#18140F;font-family:'Inter Tight',sans-serif;padding:56px 0 96px;box-sizing:border-box}
.mono{font:500 13px/1 'JetBrains Mono',monospace;color:#6B6358}
.lead{margin:0;max-width:640px;font-size:18px;line-height:1.5;color:#5A5248}
.card{width:260px;height:360px;flex:none;margin:0 -24px;border-radius:34px;padding:26px;box-sizing:border-box;box-shadow:0 30px 50px -24px #18140F66}
.fan{display:flex;justify-content:center;padding:44px 40px 0}
</style></head><body>${frame.header}<div style="height:104px"></div>${stage}${frame.footer}</body></html>`;

const hero = (
  h1,
  lead,
) => `<main class="stage"><div style="max-width:1360px;margin:0 auto;padding:0 40px;display:flex;flex-direction:column;gap:24px">
<span class="mono">ecmact / widgets</span>${h1}<p class="lead">${lead}</p></div>
<div class="fan"><div class="card" style="background:#18140F;transform:rotate(-6deg)"></div><div class="card" style="background:#FFE500"></div><div class="card" style="background:#3D5AFE;transform:rotate(6deg)"></div></div></main>`;
const h1 = (text) =>
  `<h1 style="margin:0;font:400 clamp(52px,7.5vw,112px)/.95 'Instrument Serif',serif;letter-spacing:-.02em">${text}</h1>`;

const pages = {
  'q5-paper-stage-dark': shell(
    hero(
      h1('Widgets your site<br><i>actually needs.</i>'),
      'Status, pricing, booking, checkout, consent, install. Twenty-eight custom elements, each in its own style.',
    ),
  ),
  'q6-russian-headline':
    shell(`<main class="stage"><div style="max-width:1360px;margin:0 auto;padding:0 40px;display:grid;grid-template-columns:1fr 1fr;gap:56px">
<div style="display:flex;flex-direction:column;gap:20px"><span class="mono">en · Instrument Serif</span>${h1('Widgets your site<br><i>actually needs.</i>')}
<p class="lead">Status, pricing, booking, checkout, consent, install.</p></div>
<div style="display:flex;flex-direction:column;gap:20px"><span class="mono">ru · Playfair Display</span>
<h1 style="margin:0;font:400 clamp(44px,6.2vw,92px)/1 'Playfair Display','Instrument Serif',serif;letter-spacing:-.02em">Виджеты, которые<br><i>нужны вашему сайту.</i></h1>
<p class="lead">Статус, цены, запись, оплата, согласие, установка.</p></div></div></main>`),
  'q12-editorial-russian':
    shell(`<main class="stage"><div style="width:min(1080px,100%);margin:0 auto;border-radius:40px;background:#0C0B0A;color:#EDE6DA;padding:64px 56px 72px;box-sizing:border-box;display:flex;flex-direction:column;gap:56px">
<style>.disp{font-family:Italiana,Forum,serif;font-weight:400;letter-spacing:.02em;text-transform:uppercase;line-height:1;margin:0;text-align:center;font-size:clamp(34px,4.4vw,54px)}
.disp b{font-family:Syne,Unbounded,sans-serif;font-weight:800;letter-spacing:.01em}
.ghost{display:inline-flex;align-items:center;min-height:44px;padding:0 20px;border:1px solid #EDE6DA88;color:#EDE6DA;font:500 12px/1 Syne,Unbounded,sans-serif;letter-spacing:.24em;text-transform:uppercase}
.tag{font:500 12px/1 'JetBrains Mono',monospace;color:#8C857A;text-align:center}</style>
<span class="tag">en · Italiana + Syne</span><p class="disp" style="max-width:15ch;margin-inline:auto">We make <b>small</b> tools for people who <b>build</b> on the web</p>
<span class="tag">ru · Forum behind Italiana, Unbounded behind Syne</span><p class="disp" style="max-width:17ch;margin-inline:auto">Мы делаем <b>маленькие</b> инструменты для тех, кто <b>строит</b> в вебе</p>
<div style="display:flex;justify-content:center;gap:16px"><span class="ghost">See the route</span><span class="ghost">Смотреть маршрут</span></div></div></main>`),
};

const record2 = {};
for (const [name, html] of Object.entries(pages)) {
  const page = await context.newPage();
  await page.route(`${server.origin}${base}/mock/${name}.html`, (route) =>
    route.fulfill({ contentType: 'text/html', body: html }),
  );
  const requests = [];
  page.on('request', (request) => {
    if (!request.url().startsWith(server.origin)) requests.push(request.url());
  });
  await page.goto(`${server.origin}${base}/mock/${name}.html`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const used = await page.evaluate(() =>
    [...document.fonts]
      .filter((face) => face.status === 'loaded')
      .map((face) => `${face.family} ${face.weight} ${face.style}`),
  );
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  record2[name] = { loaded: used, outside: requests };
  await page.close();
}
await writeFile(`${out}/index.json`, `${JSON.stringify(record2, null, 2)}\n`);
console.log(JSON.stringify(record2, null, 2));
await browser.close();
server.close();
