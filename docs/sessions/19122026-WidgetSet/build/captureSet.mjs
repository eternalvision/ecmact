import { mkdir } from 'node:fs/promises';
import { base, buildSession, eachEngine, serveBuilt, session, sessionPage } from './lib.mjs';
import { buildDeckSet, deckPage } from './deckPage.mjs';
import { builtSetTags, setAttributes } from './lists.mjs';

/*
 * Captures of the widgets of the new set for the owner (V07): each widget at 240, 260 and 360 pixels on a plain page,
 * with the sample, and on the stage at 1440 by 900 in Chromium. They go to `captures/us2.1/`.
 *
 *   node docs/sessions/19122026-WidgetSet/build/captureSet.mjs
 */
const folder = `${session}/captures/us2.1`;
await mkdir(folder, { recursive: true });
const widths = [240, 260, 360];
const built = await buildSession(builtSetTags);
const local = await serveBuilt(
  built,
  widths.map((w) => ({
    path: `/w${w}.html`,
    html: sessionPage(
      builtSetTags.map((tag) => ({ tag })),
      { width: w },
    ),
  })),
);
try {
  await eachEngine(
    async (name, browser) => {
      const context = await browser.newContext({
        viewport: { width: 420, height: 900 },
        deviceScaleFactor: 2,
      });
      const page = await context.newPage();
      for (const w of widths) {
        await page.goto(`${local.origin}${base}/w${w}.html`);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(800);
        for (const tag of builtSetTags)
          await page
            .locator(`.row[data-tag="${tag}"]`)
            .screenshot({ path: `${folder}/${tag}-${w}-${name}.png` });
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
  }),
  [{ path: '/stage.html', html: deckPage() }],
);
try {
  await eachEngine(
    async (name, browser) => {
      const page = await (
        await browser.newContext({ viewport: { width: 1440, height: 900 } })
      ).newPage();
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
