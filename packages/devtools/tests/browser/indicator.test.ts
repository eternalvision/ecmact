import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { launchEngine, openPage } from '@dev-tests/browser/page';
import { fixture, serveFixture, type Served } from '@dev-tests/browser/setup';

let browser: Browser;
/** The same app on a dev server without the plugin, for AC-20. */
let bare: Served;

beforeAll(async () => {
  bare = await serveFixture('dev', {
    env: { FIXTURE_PLUGIN: 'off', FIXTURE_CACHE: 'node_modules/.vite-off' },
  });
  browser = await launchEngine();
});
afterAll(async () => {
  await browser?.close();
  await bare?.stop();
});

/** The button of the indicator; Playwright looks into the open shadow root. */
const fab = (page: Page) => page.locator('button.fab');

/**
 * Keeps every accessible name the button had, also those of a page before a reload.
 *
 * @param page - The page, before it is loaded.
 */
const record = (page: Page) =>
  page.addInitScript(() => {
    setInterval(() => {
      const name = document
        .querySelector('ecmact-devtools-overlay')
        ?.shadowRoot?.querySelector('button')
        ?.getAttribute('aria-label');
      const kept = JSON.parse(sessionStorage.getItem('test:names') ?? '[]') as string[];
      if (name && kept.at(-1) !== name) {
        sessionStorage.setItem('test:names', JSON.stringify([...kept, name]));
      }
    }, 10);
  });

const names = (page: Page): Promise<string[]> =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem('test:names') ?? '[]') as string[]);

/**
 * Saves a file of the fixture with a line appended and puts it back when the work is done.
 *
 * @param file - From the root of the fixture.
 * @param line - The line.
 * @param work - What to check while it is changed.
 */
const saved = async (file: string, line: string, work: () => Promise<void>): Promise<void> => {
  const path = join(fixture, file);
  const before = readFileSync(path, 'utf8');
  writeFileSync(path, `${before}\n${line}\n`);
  try {
    await work();
  } finally {
    writeFileSync(path, before);
  }
};

describe('the indicator', () => {
  it('reaches each of its five states with the name of each (AC-19)', async () => {
    const page = await browser.newPage();
    await record(page);
    await page.goto(inject('app'));
    await expect.poll(() => fab(page).getAttribute('aria-label')).toBe('ECMact dev tools');
    expect(await fab(page).getAttribute('aria-expanded')).toBe('false');
    expect(await fab(page).getAttribute('aria-keyshortcuts')).toBe('Alt+Shift+E');

    await saved('src/styles.css', '/* saved */', async () => {
      await expect.poll(() => names(page)).toContain('ECMact dev tools, updated 1 module');
    });
    await expect.poll(() => fab(page).getAttribute('data-state')).toBe('rest');
    expect(await page.locator('[role="status"]').textContent()).toBe('');

    // the reload of a saved module: in flight before it, done after it, without a number
    await saved('src/app.ts', '// saved', async () => {
      await expect.poll(() => names(page)).toContain('ECMact dev tools, updated');
    });
    expect(await names(page)).toContain('ECMact dev tools, updating');
    await expect.poll(() => fab(page).getAttribute('data-state')).toBe('rest');

    await page.evaluate(() =>
      setTimeout(() => {
        throw new Error('thrown for the indicator');
      }),
    );
    await expect.poll(() => fab(page).getAttribute('aria-label')).toBe('ECMact dev tools, 1 error');
    await expect.poll(() => page.locator('.badge').textContent()).toBe('1');

    await fab(page).click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Hide until restart' }).click();
    await expect.poll(() => fab(page).count()).toBe(0);
    expect(await page.locator('[role="status"]').count()).toBe(0);
    await page.reload();
    await page.getByRole('button', { name: 'count is 0' }).waitFor();
    expect(await fab(page).count()).toBe(0);
    await page.close();
  });

  it.each([1440, 360])('adds nothing to the layout of the page at %i px (AC-20)', async (width) => {
    const measure = async (origin: string) => {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      await page.goto(origin);
      await page.getByRole('button', { name: 'count is 0' }).waitFor();
      if (origin === inject('app')) await fab(page).waitFor();
      const size = await page.evaluate(() => {
        const {
          x,
          y,
          width: wide,
          height,
        } = document.querySelector('#app')!.getBoundingClientRect();
        const { scrollWidth, scrollHeight } = document.documentElement;
        return { scrollWidth, scrollHeight, x, y, wide, height };
      });
      await page.close();
      return size;
    };
    expect(await measure(inject('app'))).toEqual(await measure(bare.origin));
  });

  it('snaps to the nearest corner of a drag and keeps it over a reload (AC-21)', async () => {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    await page.goto(inject('app'));
    await fab(page).waitFor();
    const before = (await fab(page).boundingBox())!;
    expect(before).toMatchObject({ x: 24, y: 700 - 24 - 44 });

    // under 4 px it does not move
    await page.mouse.move(before.x + 22, before.y + 22);
    await page.mouse.down();
    await page.mouse.move(before.x + 24, before.y + 23);
    await page.mouse.up();
    expect(await fab(page).boundingBox()).toEqual(before);

    await page.mouse.move(before.x + 22, before.y + 22);
    await page.mouse.down();
    await page.mouse.move(800, 100, { steps: 8 });
    await page.mouse.up();
    const moved = { x: 1000 - 24 - 44, y: 24, width: 44, height: 44 };
    await expect.poll(() => fab(page).boundingBox()).toEqual(moved);
    await page.reload();
    await fab(page).waitFor();
    expect(await fab(page).boundingBox()).toEqual(moved);
    await page.close();
  });

  it('shows in the default corner and works when storage throws (AC-22)', async () => {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      for (const name of ['localStorage', 'sessionStorage']) {
        Object.defineProperty(window, name, {
          get() {
            throw new DOMException('refused', 'SecurityError');
          },
        });
      }
    });
    await page.goto(inject('app'));
    await fab(page).waitFor();
    expect(await fab(page).boundingBox()).toMatchObject({ x: 24, y: 632 });
    await fab(page).click({ button: 'right' });
    await page.getByRole('menuitemradio', { name: 'Top right' }).click();
    await expect.poll(() => fab(page).boundingBox()).toMatchObject({ x: 932, y: 24 });
    expect(errors).toEqual([]);
    await page.close();
  });

  it('keeps the arrow of an update still under reduced motion (AC-22)', async () => {
    const page = await browser.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(inject('app'));
    await fab(page).waitFor();
    const animation = await page.evaluate(() => {
      const root = document.querySelector('ecmact-devtools-overlay')!.shadowRoot!;
      const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      arrow.setAttribute('class', 'spin');
      root.append(arrow);
      const name = getComputedStyle(arrow).animationName;
      arrow.remove();
      return name;
    });
    expect(animation).toBe('none');
    await page.close();
  });

  it('moves and hides with the keyboard alone (AC-23)', async () => {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    await page.goto(inject('app'));
    await fab(page).waitFor();
    await fab(page).focus();
    await page.keyboard.press('Shift+F10');
    const item = (name: string) => page.getByRole('menuitemradio', { name });
    await expect
      .poll(() =>
        item('Bottom left').evaluate((el) =>
          el === el.getRootNode() ? false : (el.getRootNode() as ShadowRoot).activeElement === el,
        ),
      )
      .toBe(true);
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect.poll(() => fab(page).boundingBox()).toMatchObject({ x: 932, y: 24 });
    // focus is back on the button, so the menu opens again without a pointer
    await page.keyboard.press('ContextMenu');
    await page.keyboard.press('Escape');
    await page.keyboard.press('ContextMenu');
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect.poll(() => fab(page).count()).toBe(0);
    await page.close();
  });

  it('works under a strict policy, its menu and states included', async () => {
    const { page, errors, violations } = await openPage(browser, `${inject('app')}/strict.html`);
    await fab(page).waitFor();
    await page.evaluate(() =>
      setTimeout(() => {
        throw new Error('under the policy');
      }),
    );
    await expect.poll(() => fab(page).getAttribute('aria-label')).toBe('ECMact dev tools, 1 error');
    await fab(page).click({ button: 'right' });
    await page.getByRole('menuitemradio', { name: 'Top left' }).click();
    await expect.poll(() => fab(page).boundingBox()).toMatchObject({ x: 24, y: 24 });
    expect(await violations()).toEqual([]);
    expect(errors).toEqual(['under the policy']);
    await page.close();
  });
});
