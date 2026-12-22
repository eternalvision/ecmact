import { readFile } from 'node:fs/promises';
import {
  args,
  base,
  eachEngine,
  installFixtures,
  serve,
  serveSession,
  serveSite,
  sessionPage,
  stamp,
  writeRecord,
} from './lib.mjs';
import {
  builtSetTags,
  cardWidths,
  hostPages,
  longValues,
  setAttributes,
  textAttributes,
  todayTags,
} from './lists.mjs';
import { findClipped, findOverlaps } from './pageTools.mjs';

/*
 * Clipped text: every text node of every widget against the clipping ancestors of its box, at the widths it is
 * given, with the long values it is given and with raised text spacing (WCAG 1.4.12). A text is reported when a
 * clipping ancestor cuts its box, or an ellipsis or a line clamp cuts it.
 *
 *   node docs/sessions/19122026-WidgetSet/build/clip.mjs [--target session|site|planted|set] [--widths 240,300,360] [--engines chromium]
 *
 * `session` builds the widgets of today from their source, `set` those of the new set (once a story has written
 * them), `planted` reads `fixtures/planted.html`, which holds a text cut by its box (AC-04). The record goes to
 * `measure/clip-<target>.json`.
 */
const options = args();
const target = options.target ?? 'session';
const widths =
  typeof options.widths === 'string' ? options.widths.split(',').map(Number) : cardWidths;
const only = typeof options.engines === 'string' ? options.engines.split(',') : undefined;

/** The raised spacing of WCAG 1.4.12. */
const spacing =
  '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';

/**
 * Finds which text attributes a widget observes.
 *
 * @param {import('playwright').Page} page - A page with the widget defined.
 * @param {string} tag - The tag.
 * @returns {Promise<string[]>} The attributes of the list of text attributes that it observes.
 */
const observed = (page, tag) =>
  page.evaluate(
    ([name, list]) =>
      (window.customElements.get(name)?.observedAttributes ?? []).filter(
        (a) => list.includes(a) || /-(text|label|name)$/.test(a),
      ),
    [tag, textAttributes],
  );

const run = async (origin, paths, tags) => {
  return async (_name, browser) => {
    const out = { cases: {}, left: [] };
    for (const path of paths) {
      for (const width of widths) {
        for (const variant of [
          'plain',
          'long word',
          'long sentence',
          'right to left',
          'raised spacing',
          ...(target === 'set'
            ? ['failed', 'failed raised spacing', 'after retry', 'after retry raised spacing']
            : []),
        ]) {
          const context = await browser.newContext({
            viewport: { width: width + 80, height: 900 },
            reducedMotion: 'reduce',
          });
          // the failed variants answer both services with a 429, so that the retry and its line are drawn (L04, L06).
          const log = await installFixtures(
            context,
            variant.startsWith('failed')
              ? { status: { 'api.github.com': 429, 'api.frankfurter.dev': 429 } }
              : {},
          );
          const page = await context.newPage();
          await page.goto(`${origin}${base}${path}${path.includes('?') ? '&' : '?'}w=${width}`);
          await page.evaluate(() => document.fonts.ready);
          if (tags.length) {
            for (const tag of tags) {
              const attrs = await observed(page, tag);
              const value = {
                'long word': longValues.word,
                'long sentence': longValues.sentence,
                'right to left': longValues.rtl,
              }[variant];
              if (value)
                for (const a of attrs)
                  await page.evaluate(
                    ([t, k, v]) => document.querySelector(t).setAttribute(k, v),
                    [tag, a, value],
                  );
            }
          }
          if (variant === 'right to left')
            await page.evaluate(() => {
              document.documentElement.dir = 'rtl';
            });
          if (variant.endsWith('raised spacing')) {
            await page.addStyleTag({ content: spacing });
            // the shadow of every widget of the set takes the spacing too: a rule of the page does not reach it.
            if (target === 'set')
              await page.evaluate(
                ([css, list]) => {
                  for (const tag of list) {
                    const style = document.createElement('style');
                    style.textContent = css;
                    document.querySelector(tag).shadowRoot.append(style);
                  }
                },
                [spacing, tags],
              );
          }
          await page.waitForTimeout(700);
          if (variant.startsWith('failed')) {
            // bring the two services near the window so that they ask, fail and draw the retry; the run stops if
            // a card has no retry, so a variant that does not reach the failed state cannot pass.
            for (const tag of ['repo-pulse', 'local-price']) {
              await page.evaluate((t) => document.querySelector(t).scrollIntoView(), tag);
              await page.waitForTimeout(500);
              const failed = await page.evaluate(
                (t) => !!document.querySelector(t).shadowRoot.querySelector('.again .c-btn'),
                tag,
              );
              if (!failed)
                throw new Error(`${tag} did not reach the failed state (${variant}, ${width}px)`);
            }
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.waitForTimeout(300);
          }
          if (variant.startsWith('after retry')) {
            // an interaction, not only the card at rest: `uptime-bar` is given an address that is refused, the retry
            // button is pressed (the chart takes the focus), and the card is measured in that state (D222).
            await page.evaluate(() =>
              document
                .querySelector('uptime-bar')
                .setAttribute('src', 'http://status.example/a.json'),
            );
            await page.waitForTimeout(500);
            await page.evaluate(() => document.querySelector('uptime-bar').scrollIntoView());
            await page.waitForTimeout(500);
            const retry = page.locator('uptime-bar .again .c-btn');
            if ((await retry.count()) === 0)
              throw new Error(
                `uptime-bar has no retry after a refused address (${variant}, ${width}px)`,
              );
            await retry.click();
            await page.waitForTimeout(500);
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.waitForTimeout(300);
          }
          // the set page holds a long story that the read meter follows: measured at its start, middle and end.
          for (const place of target === 'set' ? ['start', 'middle', 'end'] : ['start']) {
            if (place !== 'start') {
              await page.evaluate((p) => {
                const room = document.documentElement.scrollHeight - innerHeight;
                window.scrollTo(0, p === 'end' ? room : room / 2);
              }, place);
              await page.waitForTimeout(300);
            }
            out.cases[
              `${paths.length > 1 ? path + ' ' : ''}${width}px ${variant}${place === 'start' ? '' : ' ' + place}`
            ] = [
              ...(await page.evaluate(`(${findClipped.toString()})()`)),
              // every card of the set is checked for overlap, not only those of the last story (US2.3).
              ...(await page.evaluate(`(${findOverlaps.toString()})()`)),
            ];
          }
          out.left = [
            ...new Set([
              ...out.left,
              ...log.requests.filter((r) => !r.local && r.outcome === 'refused').map((r) => r.url),
            ]),
          ];
          await context.close();
        }
      }
    }
    return out;
  };
};

// CLIP_ATTRIBUTES='{"poll-card":{"voted":"0"}}' opens a state that the lists do not: the result of a poll.
const overrides = JSON.parse(process.env.CLIP_ATTRIBUTES ?? '{}');
let server;
let path;
let tags = [];
if (target === 'planted') {
  const html = await readFile(new URL('./fixtures/planted.html', import.meta.url), 'utf8');
  server = await serve({ memory: { [`${base}/planted.html`]: html }, folders: [] });
  path = ['/planted.html'];
} else if (target === 'site') {
  server = await serveSite();
  path = ['/widgets', ...hostPages.map((id) => `/hosts/${id}.html`)];
} else {
  tags = target === 'set' ? builtSetTags : todayTags;
  server = await serveSession(tags, [
    {
      path: '/session.html',
      html: sessionPage(
        tags.map((tag) => ({ tag, attributes: { ...setAttributes[tag], ...overrides[tag] } })),
        { width: 0 },
      )
        .replace('width:0px', 'width:var(--w,360px)')
        .replace(
          '<script src',
          `<div id="story" style="min-height:3000px;padding:24px">${'The story that the read meter follows. '.repeat(300)}</div><script src`,
        )
        .replace('</style>', '.row[data-tag="read-meter"]{position:sticky;top:0;z-index:1}</style>')
        .replace(
          '<body>',
          '<body><script>document.documentElement.style.setProperty("--w", new URLSearchParams(location.search).get("w") + "px")</script>',
        ),
    },
  ]);
  path = ['/session.html'];
}
try {
  const engines = await eachEngine(await run(server.origin, path, tags), only);
  const record = {
    ...(await stamp('clip')),
    target,
    widths,
    variants: [
      'plain',
      'long word',
      'long sentence',
      'right to left',
      'raised spacing',
      'failed',
      'failed raised spacing',
      'after retry',
      'after retry raised spacing',
    ],
    engines,
  };
  console.log(await writeRecord(`clip-${target}`, record));
  for (const [name, byCase] of Object.entries(engines)) {
    const total = Object.values(byCase.cases).reduce((n, list) => n + list.length, 0);
    console.log(
      name,
      `${total} cut texts in ${Object.keys(byCase.cases).length} cases`,
      byCase.left.length ? `LEFT: ${byCase.left}` : '',
    );
  }
} finally {
  server.close();
}
