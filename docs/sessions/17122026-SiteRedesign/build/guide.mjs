import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

/*
 * The browser check of US2.1 (G01 to G05, G09). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/guide.mjs
 *
 * It serves `packages/site/dist` under `/ecmact/`. In Chromium it takes the captures of W04 at 1280, 1000 and 360 px
 * in both themes. In the three engines it measures the columns, the mark of the topic and of the section in view
 * (with reduced motion, as G03 asks), the disclosures, and sideways overflow of all nineteen guides in both languages
 * at 360 px. The numbers go to `guide.json`.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us2.1';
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

await mkdir(out, { recursive: true });
const report = {};
let failed = false;
const check = (name, ok, detail = '') => {
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`);
};

const sizes = {
  1280: { width: 1280, height: 900 },
  1000: { width: 1000, height: 900 },
  360: { width: 360, height: 760 },
};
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

const open = async (browser, theme, viewport, path) => {
  const context = await browser.newContext({
    viewport,
    colorScheme: theme,
    reducedMotion: 'reduce',
  });
  await context.addInitScript((mode) => {
    window.localStorage.setItem(
      'ecmact-site-theme',
      JSON.stringify({ state: { mode }, version: 0 }),
    );
  }, theme);
  const page = await context.newPage();
  await page.goto(`${base}${path}`);
  await page.waitForSelector('.docs article h1');
  await page.evaluate(() => document.fonts.ready);
  return { page, context };
};

for (const [name, engine] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  const browser = await engine.launch();
  for (const theme of ['dark', 'light']) {
    for (const [width, viewport] of Object.entries(sizes)) {
      const tag = `${name} ${theme}-${width}`;
      const { page, context } = await open(browser, theme, viewport, '/docs/routing');
      if (name === 'chromium') {
        await page.screenshot({ path: join(out, `guide-${theme}-${width}.png`) });
        await page.screenshot({
          path: join(out, `guide-${theme}-${width}-full.png`),
          fullPage: true,
        });
      }
      const m = await page.evaluate(() => {
        const cs = (selector) => getComputedStyle(document.querySelector(selector));
        const box = (selector) => document.querySelector(selector).getBoundingClientRect();
        return {
          columns: cs('.docs').gridTemplateColumns,
          gap: cs('.docs').columnGap,
          h1: cs('.prose > h1').fontSize,
          lead: cs('.prose .lead').fontSize,
          h2: cs('.prose > h2').fontSize,
          text: cs('.prose').fontSize,
          topic: document.querySelector('.sidebar a[aria-current="page"]')?.textContent,
          tocOpen: document.querySelector('.toc-box').open,
          topicsOpen: document.querySelector('.sidebar-topics').open,
          tocSummary: box('.toc-box > summary').height,
          tocLeft: box('.toc').left,
          articleLeft: box('.docs > article').left,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      report[tag] = m;
      check(`${tag} no sideways overflow`, m.overflow <= 0, String(m.overflow));
      check(`${tag} the current topic is marked`, m.topic === 'Routing', m.topic);
      if (width === '1280') {
        const [left, middle, right] = m.columns.split(' ').map(parseFloat);
        check(
          `${tag} three columns 240 / up to 688 / 208, gap 40`,
          left === 240 && middle <= 688 && middle >= 600 && right === 208 && m.gap === '40px',
          `${m.columns} ${m.gap}`,
        );
        const near = (value, expected) => Math.abs(parseFloat(value) - expected) < 0.01;
        check(
          `${tag} type sizes of G04`,
          near(m.h1, 38.4) && near(m.lead, 18.4) && near(m.h2, 21.6) && m.text === '16px',
          `${m.h1} ${m.lead} ${m.h2} ${m.text}`,
        );
        check(
          `${tag} the sections are open beside the article`,
          m.tocOpen && m.tocLeft > m.articleLeft,
        );
        const bar = await page.evaluate(
          () =>
            getComputedStyle(document.querySelector('.sidebar a[aria-current="page"]')).boxShadow,
        );
        check(`${tag} the topic has the 2px bronze bar`, /inset/.test(bar) && /2px/.test(bar), bar);
        // G03: the mark follows the scroll, with reduced motion
        const first = await page.evaluate(
          () =>
            document.querySelector('.toc a[aria-current="location"]')?.getAttribute('href') ?? null,
        );
        const last = await page.evaluate(async () => {
          const links = [...document.querySelectorAll('.toc a')];
          const target = document.getElementById(links.at(-1).getAttribute('href').slice(1));
          target.scrollIntoView({ behavior: 'instant' });
          await new Promise((resolve) => setTimeout(resolve, 300));
          return (
            document.querySelector('.toc a[aria-current="location"]')?.getAttribute('href') ?? null
          );
        });
        const expectedLast = await page.evaluate(() =>
          [...document.querySelectorAll('.toc a')].at(-1).getAttribute('href'),
        );
        check(
          `${tag} the section mark moves on scroll (reduced motion)`,
          last === expectedLast && first !== last,
          `${first} -> ${last}`,
        );
        const callouts = await page.evaluate(() =>
          [...document.querySelectorAll('.callout')].map((el) => ({
            kind: el.className,
            border: getComputedStyle(el).borderTopColor,
            label: getComputedStyle(el.querySelector('strong')).color,
          })),
        );
        report[`${tag} callouts`] = callouts;
      }
      if (width === '1000') {
        check(
          `${tag} the sections are a closed disclosure under the title`,
          !m.tocOpen && m.tocSummary > 20 && m.topicsOpen,
        );
        const toggled = await page.evaluate(() => {
          const box = document.querySelector('.toc-box');
          box.querySelector('summary').click();
          return box.open;
        });
        check(`${tag} the disclosure opens`, toggled);
      }
      if (width === '360') {
        check(`${tag} the topics fold into a closed details`, !m.topicsOpen && !m.tocOpen);
        const focused = await page.evaluate(() => {
          document.getElementById('docs-toc').focus();
          return document.activeElement?.id;
        });
        check(
          `${tag} the target of the sections skip link takes the focus while closed`,
          focused === 'docs-toc',
          focused,
        );
      }
      await context.close();
    }
  }
  // G03 on every guide at 1280: top, bottom, and up again
  {
    const { page, context } = await open(browser, 'dark', sizes[1280], '/docs/signals');
    const bad = [];
    for (const slug of slugs) {
      await page.goto(`${base}/docs/${slug}`);
      await page.waitForSelector('.docs article h1');
      const links = await page.evaluate(() =>
        [...document.querySelectorAll('.toc a')].map((a) => a.getAttribute('href')),
      );
      if (links.length < 2) continue;
      const mark = () =>
        page.evaluate(async () => {
          await new Promise((resolve) => setTimeout(resolve, 250));
          return (
            document.querySelector('.toc a[aria-current="location"]')?.getAttribute('href') ?? null
          );
        });
      if ((await mark()) !== links[0]) bad.push(`${slug}:top`);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      if ((await mark()) !== links.at(-1)) bad.push(`${slug}:bottom`);
      await page.evaluate(
        (id) => document.getElementById(id).scrollIntoView({ behavior: 'instant' }),
        links[1].slice(1),
      );
      const middle = await mark();
      if (middle !== links[1] && middle !== links[2]) bad.push(`${slug}:up(${middle})`);
      await page.evaluate(() => window.scrollTo(0, 0));
      if ((await mark()) !== links[0]) bad.push(`${slug}:top-again`);
    }
    check(
      `${name} 1280 the section mark is right on every guide (top, bottom, up)`,
      bad.length === 0,
      bad.join(' '),
    );
    await page.goto(`${base}/docs/signals`);
    await page.waitForSelector('.docs article h1');
    await page.click('.toc-box > summary');
    check(
      `${name} 1280 a click on the sections title keeps the list open`,
      await page.evaluate(() => document.querySelector('.toc-box').open),
    );
    await context.close();
  }
  // G05: skip link, then Tab, at 1000
  {
    const { page, context } = await open(browser, 'dark', sizes[1000], '/docs/signals');
    await page.focus('.skip-link[href="#docs-toc"]');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => !!document.activeElement?.closest('.toc'));
    check(`${name} 1000 skip link then Tab reaches a link of the sections`, inside);
    const order = await page.evaluate(() => {
      const toc = document.querySelector('.toc').getBoundingClientRect().top;
      const article = document.querySelector('.docs > article').getBoundingClientRect().top;
      return { toc, article };
    });
    check(
      `${name} 1000 the sections follow the article in the layout as in the page`,
      order.toc > order.article,
      JSON.stringify(order),
    );
    await context.close();
  }
  // both languages, all guides, 360 px
  const { page, context } = await open(browser, 'light', sizes[360], '/docs/signals');
  for (const lang of ['en', 'ru']) {
    const bad = [];
    for (const slug of slugs) {
      await page.goto(`${base}/docs/${slug}?lang=${lang}`);
      await page.waitForSelector('.docs article h1');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (overflow > 0) bad.push(`${slug}:${overflow}`);
    }
    check(`${name} 360 ${lang} no guide scrolls sideways`, bad.length === 0, bad.join(' '));
  }
  await context.close();
  await browser.close();
}
await writeFile(join(out, 'guide.json'), JSON.stringify(report, null, 2));
server.close();
process.exit(failed ? 1 : 0);
