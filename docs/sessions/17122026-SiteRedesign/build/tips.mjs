/**
 * Captures the tooltip of a name in code (D128) in headless Chromium: the hero card in the dark theme in English, a
 * name right under the header on the signals guide in the light theme in Russian (the tooltip flips below), a name
 * nearest the right edge of a 700 px window (the tooltip is clamped and its arrow stays on the name) and a window 400 px
 * wide. The contexts are desktop-like (a fine pointer, no touch), because the tooltip says nothing on a touch screen.
 * It prints what it measured for each capture.
 *
 *   BASE=http://localhost:5299/ecmact OUT=docs/sessions/17122026-SiteRedesign/captures/d128 \
 *     node docs/sessions/17122026-SiteRedesign/build/tips.mjs
 */
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const base = (process.env.BASE ?? 'http://localhost:5299/ecmact').replace(/\/$/, '');
const out = process.env.OUT ?? 'docs/sessions/17122026-SiteRedesign/captures/d128';
await mkdir(out, { recursive: true });

const browser = await chromium.launch();

/**
 * Opens a page in a desktop-like context.
 *
 * @param {'dark' | 'light'} theme - The theme.
 * @param {{ width: number, height: number }} viewport - The window.
 * @param {string} path - The path under the base.
 * @returns {Promise<import('playwright').Page>} The page, once the fonts are in.
 */
const open = async (theme, viewport, path) => {
  const context = await browser.newContext({
    viewport,
    colorScheme: theme,
    reducedMotion: 'reduce',
    hasTouch: false,
    isMobile: false,
  });
  await context.addInitScript((mode) => {
    window.localStorage.setItem(
      'ecmact-site-theme',
      JSON.stringify({ state: { mode }, version: 0 }),
    );
  }, theme);
  const page = await context.newPage();
  await page.goto(`${base}${path}`);
  await page.waitForSelector('a.code-link', { state: 'attached' });
  await page.evaluate(() => document.fonts.ready);
  return page;
};

/**
 * Hovers the middle of a name, waits for the tooltip and reports where it is.
 *
 * @param {import('playwright').Page} page - The page.
 * @param {import('playwright').Locator} link - The name.
 * @returns {Promise<object>} The rectangles and the side.
 */
const hover = async (page, link) => {
  const box = await link.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForSelector('#code-tip:popover-open', { timeout: 3000 });
  return page.evaluate(
    (name) => {
      const tip = document.getElementById('code-tip');
      const rect = tip.getBoundingClientRect();
      return {
        name: tip.querySelector('.tip-name').textContent,
        side: tip.dataset.side,
        tip: [rect.left, rect.top, rect.right, rect.bottom].map(Math.round),
        arrow: tip.style.getPropertyValue('--tip-arrow'),
        maxHeight: tip.style.maxHeight || null,
        window: [document.documentElement.clientWidth, document.documentElement.clientHeight],
        asked: name,
      };
    },
    await link.textContent(),
  );
};

/**
 * Takes a capture and prints its measurements.
 *
 * @param {import('playwright').Page} page - The page.
 * @param {string} file - The file name.
 * @param {object} info - What `hover` measured.
 */
const shoot = async (page, file, info) => {
  await page.screenshot({ path: join(out, file) });
  console.log(file, JSON.stringify(info));
};

// 1. The hero card, dark, English: the tooltip above `signal`.
{
  const page = await open('dark', { width: 1280, height: 800 }, '/');
  const link = page.locator('.cast a.code-link', { hasText: /^signal$/ }).first();
  await link.scrollIntoViewIfNeeded();
  await shoot(page, 'hero-dark-en-signal.png', await hover(page, link));
  await page.context().close();
}

// 2. The signals guide, light, Russian: the first name in code, put 12 px under the header, so the tooltip flips below.
{
  const page = await open('light', { width: 1280, height: 800 }, '/docs/signals?lang=ru');
  const link = page.locator('.docs article pre a.code-link:visible').first();
  await link.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const target = [...document.querySelectorAll('.docs article pre a.code-link')].find(
      (link) => link.getClientRects().length > 0,
    );
    const header = Number.parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--header'),
    );
    window.scrollBy(0, target.getBoundingClientRect().top - header - 12);
  });
  await page.waitForTimeout(150);
  await shoot(page, 'guide-light-ru-below.png', await hover(page, link));
  await page.context().close();
}

// 3. A narrow window in which a name sits within 120 px of the right edge, so the tooltip is clamped and the arrow
// stays on the name. The width is found by trying 700 px down to 360 px; the first that has such a name is used.
{
  const page = await open('dark', { width: 700, height: 800 }, '/docs/signals');
  let found;
  for (let width = 700; width >= 360 && !found; width -= 10) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(100);
    found = await page.evaluate(() => {
      const edge = document.documentElement.clientWidth;
      const links = [...document.querySelectorAll('.docs article pre a.code-link')];
      const at = links.findIndex((link) => {
        const box = link.getBoundingClientRect();
        return link.getClientRects().length > 0 && box.right <= edge - 4 && box.right > edge - 120;
      });
      return at < 0 ? undefined : { at, edge };
    });
  }
  if (!found) throw new Error('no name near the right edge at any width');
  const link = page.locator('.docs article pre a.code-link').nth(found.at);
  await link.scrollIntoViewIfNeeded();
  await page.evaluate((at) => {
    const target = document.querySelectorAll('.docs article pre a.code-link')[at];
    window.scrollBy(0, target.getBoundingClientRect().top - 400);
  }, found.at);
  await page.waitForTimeout(150);
  await shoot(page, `guide-dark-en-right-edge-${found.edge}.png`, await hover(page, link));
  await page.context().close();
}

// 4. A window 400 px wide.
{
  const page = await open('dark', { width: 400, height: 800 }, '/docs/signals');
  const link = page.locator('.docs article pre a.code-link:visible').first();
  await link.scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const target = [...document.querySelectorAll('.docs article pre a.code-link')].find(
      (link) => link.getClientRects().length > 0,
    );
    window.scrollBy(0, target.getBoundingClientRect().top - 400);
  });
  await page.waitForTimeout(150);
  await shoot(page, 'guide-dark-en-400.png', await hover(page, link));
  await page.context().close();
}

await browser.close();
