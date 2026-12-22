import { mkdir } from 'node:fs/promises';
import {
  base,
  buildSession,
  eachEngine,
  installFixtures,
  serveBuilt,
  session,
  sessionPage,
} from './lib.mjs';
import { buildDeckSet, deckPage } from './deckPage.mjs';
import { builtSetTags, setAttributes } from './lists.mjs';

/*
 * Captures of the widgets of the new set for the owner (V07): each widget at 240, 260 and 360 pixels on a plain page,
 * with the sample, and on the stage at 1440 by 900 in Chromium. They go to `captures/us2.2/`.
 *
 *   node docs/sessions/19122026-WidgetSet/build/captureSet.mjs
 */
const folder = `${session}/captures/us2.4`;
await mkdir(folder, { recursive: true });
const widths = [240, 260, 360];
// only the widgets of the story at hand are captured again; the pictures of the earlier stories stay where they are.
const captured = builtSetTags.filter((tag) =>
  ['slot-picker', 'waitlist-card', 'poll-card', 'consent-card'].includes(tag),
);
const built = await buildSession(builtSetTags);
const local = await serveBuilt(
  built,
  widths.map((w) => ({
    path: `/w${w}.html`,
    html: sessionPage(
      builtSetTags.map((tag) => ({
        tag,
        attributes: tag === 'read-meter' ? { target: '#story' } : {},
      })),
      { width: w },
    )
      .replace(
        '<script src',
        `<div id="story" style="min-height:3000px">${'The story that the read meter follows. '.repeat(300)}</div><script src`,
      )
      .replace('</style>', '.row[data-tag="read-meter"]{position:sticky;top:0}</style>'),
  })),
);
try {
  await eachEngine(
    async (name, browser) => {
      const context = await browser.newContext({
        viewport: { width: 420, height: 900 },
        deviceScaleFactor: 2,
      });
      await installFixtures(context);
      const page = await context.newPage();
      for (const w of widths) {
        await page.goto(`${local.origin}${base}/w${w}.html`);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(800);
        for (const place of ['start', 'middle', 'end']) {
          for (const tag of captured) {
            await page.evaluate((p) => {
              const room = document.documentElement.scrollHeight - innerHeight;
              window.scrollTo(0, p === 'start' ? 0 : p === 'end' ? room : room / 2);
            }, place);
            await page.waitForTimeout(400);
            await page
              .locator(`.row[data-tag="${tag}"]`)
              .screenshot({ path: `${folder}/${tag}-${w}-${place}-${name}.png` });
          }
        }
      }
      await context.close();
    },
    ['chromium'],
  );
} finally {
  local.close();
}
const stage = await serveBuilt(
  await buildDeckSet(builtSetTags, setAttributes, {
    'uptime-bar': '#05080A',
    'read-meter': '#DDE5CF',
    'repo-pulse': '#FFFFFF',
    'local-price': '#C73E28',
    'team-clock': '#16205A',
    'price-toggle': '#F2EFE6',
    'slot-picker': '#1C1C1C',
    'waitlist-card': '#FFE600',
    'poll-card': '#DDE5CF',
    'consent-card': '#D9B98B',
  }),
  [{ path: '/stage.html', html: deckPage() }],
);
try {
  await eachEngine(
    async (name, browser) => {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      await installFixtures(context);
      const page = await context.newPage();
      await page.route('**/fixtures/status.json', (r) => r.fulfill({ status: 503, body: 'no' }));
      await page.goto(`${stage.origin}${base}/stage.html`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(3600);
      await page.screenshot({ path: `${folder}/stage-${name}.png` });
    },
    ['chromium'],
  );
} finally {
  stage.close();
}
process.exit();
