import { readFile } from 'node:fs/promises';
import {
  args,
  base,
  buildEntry,
  buildSession,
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
 *   node docs/sessions/19122026-WidgetSet/build/requests.mjs [--target site|session|planted|hostdata|set|services|dock] [--refuse] [--scroll]
 *
 * `site` reads `/`, the seven host pages and `/widgets` of the built site, `session` a session page of the widgets of
 * today, `planted` a page that asks for another origin (AC-04), `hostdata` a page with an element that reads a
 * fixture list through `hostData.ts`, placed far below the window: it counts the requests of the list before the
 * element is scrolled near and after (US1.3). `set` reads a session page of the widgets of the new set, with the two
 * service widgets far below the window, so that with the page loaded and not scrolled nothing leaves (US2.2, AC-08);
 * `services` loads `repo-pulse` and `local-price` in the window under five conditions (the fixtures, every origin
 * refused, the 202 of GitHub, a 429 of both, a policy of the page that allows only itself) and records what each
 * widget shows and whether the page raised an error. The record goes to `measure/requests-<target>.json`.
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
    const early = log.requests.filter((r) => !r.local && r.url.startsWith('http'));
    if (target === 'set') {
      // AC-08: nothing leaves before a service widget is near; the spacer must be there, and no outside request yet.
      const far = await page.evaluate(
        () => document.querySelector('[data-tag="repo-pulse"]').getBoundingClientRect().top > 2000,
      );
      if (!far || early.length) {
        console.log(`AC-08 broken: spacer ${far}, early requests ${early.map((r) => r.url)}`);
        process.exitCode = 1;
      }
    }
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
    if (target === 'set' && options.scroll) {
      // D223, after the scroll has brought it near: the second `uptime-bar` reads the Statuspage fixture (a minor
      // incident, then a critical one over two days): two incidents, asked once (with `--refuse` it keeps its sample).
      const captions = await page.evaluate(() =>
        [...document.querySelectorAll('uptime-bar')].map(
          (el) => el.shadowRoot.querySelector('.caption')?.textContent,
        ),
      );
      const asked = log.requests.filter((r) => r.url.endsWith('/fixtures/incidents.json')).length;
      if (refuse ? asked > 1 : captions[1] !== '2 INCIDENTS' || asked !== 1) {
        console.log(`D223 broken: captions ${captions}, asked ${asked}`);
        process.exitCode = 1;
      }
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

/**
 * `--target dock` (US4.2): `ask-dock` with `src` at the fixture index, far below the window. The index is asked once,
 * only when the widget comes near; typing, a chip, a scope and `Enter` on a result that the page takes over ask for
 * nothing; no other origin is contacted.
 */
if (target === 'dock') {
  const index = await readFile(new URL('./fixtures/ask-index.json', import.meta.url), 'utf8');
  const local = await serveBuilt(await buildSession(['ask-dock']), [
    { path: '/fixtures/ask-index.json', html: index },
    ...Object.entries({ ask: { ask: '' }, plain: {} }).map(([name, extra]) => ({
      path: `/dock-${name}.html`,
      html: sessionPage(
        [
          {
            tag: 'ask-dock',
            attributes: {
              src: `${base}/fixtures/ask-index.json`,
              suggestions: '[{"label":"Signals","query":"signal"}]',
              ...extra,
            },
          },
        ],
        { width: 320 },
      ).replace('<body>', '<body><div style="height:3000px"></div>'),
    })),
  ]);
  try {
    const engines = await eachEngine(async (name, browser) => {
      const out = {};
      for (const variant of ['ask', 'plain']) {
        const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const log = await installFixtures(context);
        const page = await context.newPage();
        await page.goto(`${local.origin}${base}/dock-${variant}.html`);
        await page.waitForTimeout(1500);
        const asked = () =>
          log.requests.filter((r) => r.url.endsWith('/fixtures/ask-index.json')).length;
        const far = asked();
        await page.locator('ask-dock').scrollIntoViewIfNeeded();
        await page.waitForTimeout(1500);
        const near = asked();
        const before = log.requests.length;
        await page.evaluate(() =>
          document.querySelector('ask-dock').addEventListener('pick', (e) => e.preventDefault()),
        );
        await page.locator('ask-dock .c-combo input').fill('sig');
        const results = await page.locator('ask-dock .results [role=option]').count();
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await page.locator('ask-dock .chips .gbtn', { hasText: 'Signals' }).click();
        await page.locator('ask-dock .c-pick > button').click();
        await page.locator('ask-dock .c-pick [role=option]', { hasText: 'Widgets' }).click();
        await page.locator('ask-dock .c-combo input').fill('zzzz');
        await page.keyboard.press('Enter');
        await page.waitForTimeout(500);
        out[variant] = {
          askedFarFromTheWindow: far,
          askedNear: near,
          askedAfterUse: asked(),
          requestsWhileUsed: log.requests.slice(before).map((r) => r.url.replace(local.origin, '')),
          results,
          left: log.requests.filter((r) => !r.local && r.url.startsWith('http')).map((r) => r.url),
        };
        await context.close();
      }
      return out;
    }, only);
    console.log(
      await writeRecord('requests-dock', { ...(await stamp('requests')), target, engines }),
    );
    for (const [name, byVariant] of Object.entries(engines)) {
      for (const [variant, r] of Object.entries(byVariant)) {
        console.log(name, variant, JSON.stringify(r));
        // while the widget is used it may only load its fonts; anything else, its own origin included, fails.
        const other = r.requestsWhileUsed.filter(
          (url) => !/\/embed\/fonts\/[^/?]+\.woff2$/.test(url),
        );
        if (r.askedFarFromTheWindow !== 0 || r.askedNear !== 1 || r.askedAfterUse !== 1)
          process.exitCode = 1;
        if (other.length || r.left.length || !r.results) process.exitCode = 1;
      }
    }
  } finally {
    local.close();
  }
  process.exit();
}

if (target === 'services') {
  const built = await buildSession(['repo-pulse', 'local-price']);
  const pageHtml = (policy) =>
    sessionPage(
      [
        { tag: 'repo-pulse', attributes: { repo: 'eternalvision/ecmact' } },
        { tag: 'local-price', attributes: {} },
      ],
      { width: 260 },
    ).replace(
      '<style>',
      `${policy ? `<meta http-equiv="Content-Security-Policy" content="connect-src 'self'">` : ''}<style>`,
    );
  const local = await serveBuilt(built, [
    { path: '/open.html', html: pageHtml(false) },
    { path: '/policy.html', html: pageHtml(true) },
  ]);
  const conditions = {
    fixtures: { page: 'open', options: {} },
    refused: { page: 'open', options: { refuse: true } },
    pending: { page: 'open', options: { pending: true } },
    limited: {
      page: 'open',
      options: { status: { 'api.github.com': 429, 'api.frankfurter.dev': 429 } },
    },
    policy: { page: 'policy', options: {} },
  };
  const read = () => {
    const repo = document.querySelector('repo-pulse').shadowRoot;
    const price = document.querySelector('local-price').shadowRoot;
    const text = (root, selector) =>
      root.querySelector(selector)?.textContent?.replace(/\s/g, ' ') ?? null;
    return {
      repo: {
        label: text(repo, '.label'),
        stars: text(repo, '.stars'),
        caption: text(repo, '.caption'),
        status: text(repo, '[role="status"]'),
        retry: !!repo.querySelector('.again .c-btn'),
        cells: repo.querySelectorAll('.cell').length,
        chart: repo.querySelector('.grid')?.getAttribute('aria-label') ?? null,
      },
      price: {
        label: text(price, '.label'),
        price: text(price, '.price'),
        caption: text(price, '.local'),
        status: text(price, '[role="status"]'),
        retry: !!price.querySelector('.again .c-btn'),
      },
    };
  };
  try {
    const engines = await eachEngine(async (name, browser) => {
      const out = {};
      const problems = [];
      for (const [kind, { page: html, options: fixtureOptions }] of Object.entries(conditions)) {
        const context = await browser.newContext({
          viewport: { width: 400, height: 900 },
          locale: 'cs-CZ',
        });
        const log = await installFixtures(context, fixtureOptions);
        const tab = await context.newPage();
        const errors = [];
        tab.on('pageerror', (error) => errors.push(error.message));
        await tab.goto(`${local.origin}${base}/${html}.html`);
        await tab.evaluate(() => document.fonts.ready);
        await tab.waitForTimeout(1500);
        const seen = await tab.evaluate(read);
        const outside = log.requests.filter((r) => !r.local).map((r) => `${r.url} ${r.outcome}`);
        out[kind] = { ...seen, outside, errors };
        if (errors.length) problems.push(`${kind}: page error ${errors[0]}`);
        const live = (r) =>
          !/SAMPLE/.test(r.caption ?? '') && !/unavailable/i.test(r.caption ?? '');
        const repoLive = seen.repo.caption === 'eternalvision/ecmact' && seen.repo.cells === 98;
        const priceLive = /≈/.test(seen.price.caption ?? '');
        const failed = (r) => r.retry && /unavailable/i.test(r.status ?? '');
        if (kind === 'fixtures') {
          if (!repoLive || !seen.repo.stars?.includes('123,456'))
            problems.push(`${kind}: repo-pulse is not live: ${JSON.stringify(seen.repo)}`);
          if (!priceLive || !/Kč/.test(seen.price.caption))
            problems.push(`${kind}: local-price shows no line: ${JSON.stringify(seen.price)}`);
        } else if (kind === 'pending') {
          if (live(seen.repo) || !failed(seen.repo))
            problems.push(`${kind}: repo-pulse should keep the sample with a retry`);
          if (!priceLive)
            problems.push(`${kind}: local-price should be live (only GitHub is pending)`);
        } else {
          if (live(seen.repo) || !failed(seen.repo))
            problems.push(`${kind}: repo-pulse should keep the sample with a retry`);
          if (priceLive || !failed(seen.price) || !seen.price.price?.includes('49'))
            problems.push(`${kind}: local-price should keep the price with a retry`);
        }
        await context.close();
      }
      return { out, problems };
    }, only);
    const problems = Object.entries(engines).flatMap(([e, r]) =>
      r.problems.map((p) => `${e} / ${p}`),
    );
    console.log(`requests of the two services: ${problems.length} problems`);
    problems.forEach((p) => console.log(`  ${p}`));
    console.log(
      await writeRecord('requests-services', {
        ...(await stamp('requests')),
        target,
        status: 'measured',
        story: 'US2.2',
        engines,
        problems,
      }),
    );
    process.exitCode = problems.length ? 1 : 0;
  } finally {
    local.close();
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
  /**
   * The fixture of `uptime-bar` in the Statuspage format (D223), the shape of `/api/v2/incidents.json` as read on
   * 2026-12-22: a minor incident ten days ago, a critical one that spans two days, three days ago. Not fetched live.
   */
  const day = (ago, hour) =>
    new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 11) + hour;
  const incident = (id, impact, from, to) => ({
    id,
    name: `Planted incident ${id}`,
    status: 'resolved',
    impact,
    created_at: `${day(from, '10:00:00.000Z')}`,
    resolved_at: `${day(to, '09:00:00.000Z')}`,
  });
  const incidents = JSON.stringify({
    page: { id: 'planted', name: 'Planted status' },
    incidents: [incident('a', 'minor', 10, 10), incident('b', 'critical', 4, 3)],
  });
  server = await serveSession(builtSetTags, [
    {
      path: '/session.html',
      html: sessionPage([
        ...builtSetTags.map((tag) => ({
          tag,
          // the updates of `whats-new` come from an address here, with a key, which `clip.mjs` gives as text.
          attributes:
            tag === 'whats-new'
              ? { src: '/ecmact/fixtures/updates.json', 'storage-key': 'session' }
              : setAttributes[tag],
        })),
        // the second `uptime-bar` reads the Statuspage fixture, so the request of that format is counted too.
        { tag: 'uptime-bar', attributes: { src: '/ecmact/fixtures/incidents.json' } },
      ]).replace(
        '<div class="row" data-tag="repo-pulse">',
        '<div style="height:2400px"></div><div class="row" data-tag="repo-pulse">',
      ),
    },
    { path: '/fixtures/status.json', html: status },
    {
      path: '/fixtures/updates.json',
      html: JSON.stringify([
        { id: 'b', title: 'Dark theme for the docs' },
        { id: 'a', title: 'Faster first paint' },
      ]),
    },
    { path: '/fixtures/incidents.json', html: incidents },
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
  console.log(
    await writeRecord(
      `requests-${target}${refuse ? '-refused' : ''}${options.scroll === true ? '-scrolled' : ''}`,
      record,
    ),
  );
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
