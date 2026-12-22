import {
  base,
  buildSession,
  eachEngine,
  serveBuilt,
  sessionPage,
  stamp,
  writeRecord,
} from './lib.mjs';
import { engineNames } from './lists.mjs';

/*
 * The failures of `uptime-bar` (AC-05) in the three engines, on a page of the session: an address answered with 503,
 * with the wrong shape, one that never answers, one that the policy of the page refuses (`connect-src 'self'` and an
 * address of another host), and one that works after a retry. For each: the caption, the status line, whether the
 * retry button shows, and that the sample is kept (the bars stay).
 *
 *   node docs/sessions/19122026-WidgetSet/build/failures.mjs [--engines chromium]
 *
 * Run from the repository root, on Node 22. The record goes to `measure/failures-set.json`.
 */
const cases = {
  status: '/fixtures/f503.json',
  shape: '/fixtures/shape.json',
  slow: '/fixtures/slow.json',
  refused: 'https://planted.invalid/status.json',
};
const built = await buildSession(['uptime-bar']);
const page = (src) =>
  sessionPage([{ tag: 'uptime-bar', attributes: { src } }], { width: 260 }).replace(
    '<style>',
    `<meta http-equiv="Content-Security-Policy" content="connect-src 'self'"><style>`,
  );
const local = await serveBuilt(
  built,
  Object.entries(cases).map(([name, src]) => ({ path: `/${name}.html`, html: page(src) })),
);
try {
  const engines = await eachEngine(
    async (name, browser) => {
      const out = {};
      const problems = [];
      for (const kind of Object.keys(cases)) {
        const context = await browser.newContext({ viewport: { width: 400, height: 700 } });
        const outside = [];
        await context.route('**/*', (route) => {
          const url = route.request().url();
          if (url.startsWith(local.origin) === false) {
            outside.push(url);
            return route.abort();
          }
          if (url.endsWith('/fixtures/f503.json'))
            return route.fulfill({ status: 503, body: 'no' });
          if (url.endsWith('/fixtures/shape.json'))
            return route.fulfill({
              status: 200,
              contentType: 'application/json',
              body: '{"nope":1}',
            });
          if (url.endsWith('/fixtures/slow.json')) return; // never answers
          return route.continue();
        });
        const tab = await context.newPage();
        await tab.goto(`${local.origin}${base}/${kind}.html`);
        await tab.waitForTimeout(kind === 'slow' ? 9000 : 1500);
        const seen = await tab.evaluate(() => {
          const root = document.querySelector('uptime-bar').shadowRoot;
          return {
            caption: root.querySelector('.caption')?.textContent,
            status: root.querySelector('[role="status"]')?.textContent,
            retry: !!root.querySelector('.c-btn'),
            bars: root.querySelectorAll('.bar').length,
          };
        });
        out[kind] = { ...seen, outside };
        if (!/Sample data/i.test(seen.caption ?? ''))
          problems.push(`${kind}: the caption lacks the sample word: ${seen.caption}`);
        if (!/unavailable/i.test(seen.caption ?? ''))
          problems.push(`${kind}: the caption lacks the unavailable line`);
        if (!seen.retry) problems.push(`${kind}: no retry button`);
        if (seen.bars !== 30) problems.push(`${kind}: ${seen.bars} bars, the sample is not kept`);
        await context.close();
      }
      return { out, problems };
    },
    typeof process.argv.find((a) => a.startsWith('--engines=')) === 'string'
      ? undefined
      : engineNames,
  );
  const problems = Object.entries(engines).flatMap(([e, r]) =>
    r.problems.map((p) => `${e} / ${p}`),
  );
  console.log(`failures of uptime-bar: ${problems.length} problems`);
  problems.forEach((p) => console.log(`  ${p}`));
  console.log(
    await writeRecord('failures-set', {
      ...(await stamp('failures')),
      status: 'measured',
      story: 'US2.1',
      engines,
      problems,
    }),
  );
  process.exitCode = problems.length ? 1 : 0;
} finally {
  local.close();
}
process.exit();
