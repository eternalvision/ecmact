import {
  args,
  base,
  buildEntry,
  eachEngine,
  installFixtures,
  serve,
  serveSession,
  serveSite,
  serveBuilt,
  sessionPage,
  stamp,
  writeRecord,
} from './lib.mjs';
import { builtSetTags, hostPages, setAttributes, todayTags } from './lists.mjs';

/*
 * Requests (ported from the request part of `docs/sessions/17122026-SiteRedesign/build/closing.mjs`): lists every
 * request of a page by origin, counts a font address that was asked twice, and says which requests left the local
 * server. Every other origin is answered from a fixture or refused; a request that would leave is a failure in the
 * record (AC-08). With `--refuse` even the fixtures are refused, which is how the scripts are shown to run with no
 * network.
 *
 *   node docs/sessions/19122026-WidgetSet/build/requests.mjs [--target site|session|planted|hostdata|set] [--refuse] [--scroll]
 *
 * `site` reads `/`, the seven host pages and `/widgets` of the built site, `session` a session page of the widgets of
 * today, `planted` a page that asks for another origin (AC-04), `hostdata` a page with an element that reads a
 * fixture list through `hostData.ts`, placed far below the window: it counts the requests of the list before the
 * element is scrolled near and after (US1.3). The record goes to `measure/requests-<target>.json`.
 */
const options = args();
const target = options.target ?? 'site';
const refuse = options.refuse === true;
const only = typeof options.engines === 'string' ? options.engines.split(',') : undefined;

const plantedPage = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>planted</title></head><body>planted request
<script>fetch('https://planted.invalid/leak').catch(function () {});</script></body></html>`;

const hostDataEntry = `
import { defineWidget, tags } from 'ecmact';
import { hostData } from '/src/widgets/hostData.ts';
const { p } = tags;
defineWidget('x-host-list', ({ host }) => {
  const list = hostData(host, () => '', () => 'list.json', (raw) => (Array.isArray(raw) ? raw : undefined));
  return p(() => list.state.value + ' ' + (list.data.value ?? []).join(','));
});
`;

const hostDataPage = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>host data</title></head>
<body><div style="height:3000px"></div><x-host-list></x-host-list>
<script src="${base}/embed/session.js"></script></body></html>`;

const measureHostData = async (origin, browser) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const log = await installFixtures(context, { refuse });
  const page = await context.newPage();
  await page.goto(`${origin}${base}/hostdata.html`);
  await page.waitForTimeout(1500);
  const asked = () => log.requests.filter((r) => r.url.endsWith('/list.json')).length;
  const before = asked();
  await page.locator('x-host-list').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  const after = asked();
  const text = await page.locator('x-host-list p').innerText();
  await context.close();
  return { before, after, text };
};

const measure = async (origin, paths, browser) => {
  const out = {};
  for (const path of paths) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const log = await installFixtures(context, { refuse });
    const page = await context.newPage();
    await page.goto(`${origin}${base}${path}`);
    await page.waitForTimeout(1500);
    const asked = (list) => {
      const byOrigin = {};
      list.forEach((r) => (byOrigin[r.origin] = (byOrigin[r.origin] ?? 0) + 1));
      const fonts = list.filter((r) => /\.woff2?(\?|$)/.test(r.url)).map((r) => r.url);
      const twice = [...new Set(fonts.filter((url, i) => fonts.indexOf(url) !== i))];
      return { total: list.length, byOrigin, fonts: fonts.length, fontsAskedTwice: twice };
    };
    const before = asked(log.requests);
    let after = before;
    if (options.scroll) {
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
          scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 150));
        }
      });
      await page.waitForTimeout(800);
      after = asked(log.requests);
    }
    const left = log.requests.filter((r) => !r.local && r.url.startsWith('http'));
    out[path] = {
      before,
      after,
      left: left.map((r) => ({ url: r.url, outcome: r.outcome })),
      failures: left.filter((r) => r.outcome === 'refused').map((r) => r.url),
    };
    await context.close();
  }
  return out;
};

if (target === 'hostdata') {
  const server = await serveBuilt(await buildEntry(hostDataEntry), [
    { path: '/hostdata.html', html: hostDataPage },
    { path: '/list.json', html: '["one","two"]' },
  ]);
  try {
    const engines = await eachEngine(
      (name, browser) => measureHostData(server.origin, browser),
      only,
    );
    console.log(
      await writeRecord('requests-hostdata', { ...(await stamp('requests')), target, engines }),
    );
    for (const [name, r] of Object.entries(engines)) {
      console.log(name, JSON.stringify(r));
      if (r.before !== 0 || r.after !== 1 || r.text !== 'live one,two') process.exitCode = 1;
    }
  } finally {
    server.close();
  }
  process.exit();
}

let server;
let paths;
if (target === 'planted') {
  server = await serve({ memory: { [`${base}/planted.html`]: plantedPage }, folders: [] });
  paths = ['/planted.html'];
} else if (target === 'session') {
  server = await serveSession(todayTags, [
    { path: '/session.html', html: sessionPage(todayTags.map((tag) => ({ tag }))) },
  ]);
  paths = ['/session.html'];
} else if (target === 'set') {
  /** The fixture of `uptime-bar`: ninety days that end today, one of them degraded. */
  const status = JSON.stringify({
    days: Array.from({ length: 90 }, (_, index) => ({
      date: new Date(Date.now() - (89 - index) * 86_400_000).toISOString().slice(0, 10),
      state: index === 60 ? 'degraded' : 'ok',
    })),
  });
  server = await serveSession(builtSetTags, [
    {
      path: '/session.html',
      html: sessionPage(builtSetTags.map((tag) => ({ tag, attributes: setAttributes[tag] }))),
    },
    { path: '/fixtures/status.json', html: status },
  ]);
  paths = ['/session.html'];
} else {
  server = await serveSite();
  paths = ['/', '/widgets', ...hostPages.map((id) => `/hosts/${id}.html`)];
}
try {
  const engines = await eachEngine((name, browser) => measure(server.origin, paths, browser), only);
  const record = {
    ...(await stamp('requests')),
    target,
    refuse,
    scroll: options.scroll === true,
    engines,
  };
  console.log(await writeRecord(`requests-${target}${refuse ? '-refused' : ''}`, record));
  for (const [name, byPath] of Object.entries(engines))
    for (const [path, r] of Object.entries(byPath))
      console.log(
        name,
        path,
        `${r.after.total} requests`,
        JSON.stringify(r.after.byOrigin),
        r.after.fontsAskedTwice.length ? `FONT TWICE ${r.after.fontsAskedTwice}` : '',
        r.failures.length ? `LEFT: ${r.failures}` : '',
      );
} finally {
  server.close();
}
