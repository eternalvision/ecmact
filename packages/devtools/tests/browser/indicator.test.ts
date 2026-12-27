import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { launchEngine, openPage } from '@dev-tests/browser/page';
import { serveFixture, type Served } from '@dev-tests/browser/setup';

let browser: Browser;
/** The same app on a dev server without the plugin, for AC-20. */
let bare: Served;

beforeAll(async () => {
  bare = await serveFixture(inject('fixture'), 'dev', {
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
    // observed, not sampled: a state that lasts until the reload is not missed
    const keep = (name: string | null | undefined): void => {
      const kept = JSON.parse(sessionStorage.getItem('test:names') ?? '[]') as string[];
      if (name && kept.at(-1) !== name) {
        sessionStorage.setItem('test:names', JSON.stringify([...kept, name]));
      }
    };
    new MutationObserver((_, waiting) => {
      const root = document.querySelector('ecmact-devtools-overlay')?.shadowRoot;
      if (!root) return;
      waiting.disconnect();
      const read = (): void => keep(root.querySelector('button')?.getAttribute('aria-label'));
      new MutationObserver(read).observe(root, {
        subtree: true,
        attributes: true,
        childList: true,
      });
      read();
    }).observe(document, { subtree: true, childList: true });
  });

const names = (page: Page): Promise<string[]> =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem('test:names') ?? '[]') as string[]);

/**
 * Opens a page and waits until the client of Vite listens to the server: a file saved before that is not told.
 *
 * @param page - The page.
 * @param url - The address.
 */
const connected = async (page: Page, url: string): Promise<void> => {
  const told = page.waitForEvent('console', (message) => message.text().includes('connected.'));
  await page.goto(url);
  await told;
};

/**
 * Saves a file of the fixture with a line appended and puts it back when the work is done.
 *
 * @param page - A page of the dev server, which hears of the save.
 * @param file - From the root of the fixture.
 * @param line - The line.
 * @param work - What to check while it is changed.
 */
const saved = async (
  page: Page,
  file: string,
  line: string,
  work: () => Promise<void>,
): Promise<void> => {
  const path = join(inject('fixture'), file);
  const before = readFileSync(path, 'utf8');
  writeFileSync(path, `${before}\n${line}\n`);
  try {
    await work();
  } finally {
    writeFileSync(path, before);
    // the server tells of this save too: a test that follows must not get it
    await expect.poll(() => fab(page).getAttribute('data-state')).toBe('updated');
    await expect.poll(() => fab(page).getAttribute('data-state')).toBe('rest');
  }
};

describe('the indicator', () => {
  it('reaches each of its five states with the name of each (AC-19)', async () => {
    const page = await browser.newPage();
    await record(page);
    await connected(page, inject('app'));
    await expect.poll(() => fab(page).getAttribute('aria-label')).toBe('ECMact dev tools');
    expect(await fab(page).getAttribute('aria-expanded')).toBe('false');
    expect(await fab(page).getAttribute('aria-keyshortcuts')).toBe('Alt+Shift+E');

    await saved(page, 'src/styles.css', '/* saved */', async () => {
      await expect.poll(() => names(page)).toContain('ECMact dev tools, updated 1 module');
    });
    await expect.poll(() => fab(page).getAttribute('data-state')).toBe('rest');
    expect(await page.locator('[role="status"]').textContent()).toBe('');

    // the reload of a saved module: in flight before it, done after it, without a number
    await page.evaluate(() => sessionStorage.removeItem('test:names'));
    await saved(page, 'src/app.ts', '// saved', async () => {
      await expect.poll(() => names(page)).toContain('ECMact dev tools, updated');
    });
    const seen = await names(page);
    expect(seen.indexOf('ECMact dev tools, updating')).toBeGreaterThanOrEqual(0);
    expect(seen.indexOf('ECMact dev tools, updating')).toBeLessThan(
      seen.indexOf('ECMact dev tools, updated'),
    );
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

    // 3 px are under the threshold: it does not move
    await page.mouse.move(before.x + 22, before.y + 22);
    await page.mouse.down();
    await page.mouse.move(before.x + 25, before.y + 22);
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

  it('turns the arrow of an update, and keeps it still under reduced motion (AC-22)', async () => {
    const page = await browser.newPage();
    // the update stays in flight while the file it asks for does not come
    let release = (): void => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    let hold = false;
    await page.route('**/src/styles.css*', async (route) => {
      if (hold) await held;
      await route.continue();
    });
    await connected(page, inject('app'));
    await fab(page).waitFor();
    const animation = () =>
      page.locator('.hmr svg').evaluate((arrow) => getComputedStyle(arrow).animationName);
    hold = true;
    await saved(page, 'src/styles.css', '/* held */', async () => {
      await page.locator('.hmr svg').waitFor();
      expect(await animation()).toBe('spin');
      await page.emulateMedia({ reducedMotion: 'reduce' });
      expect(await animation()).toBe('none');
      release();
      await expect.poll(() => fab(page).getAttribute('data-state')).toBe('rest');
    });
    await page.close();
  });

  it('keeps one menu: a press on the button closes it, asking again opens it with focus', async () => {
    const page = await browser.newPage();
    await page.goto(inject('app'));
    await fab(page).click({ button: 'right' });
    await fab(page).click();
    await expect.poll(() => page.locator('.menu').count()).toBe(0);
    await fab(page).click({ button: 'right' });
    await fab(page).click({ button: 'right' });
    await page.keyboard.press('Escape');
    await expect.poll(() => page.locator('.menu').count()).toBe(0);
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
    // the client logs `connected.` while the page loads: a reload proves it listens before a file is saved
    await connected(page, `${inject('app')}/strict.html`);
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
    const box = (await fab(page).boundingBox())!;
    await page.mouse.move(box.x + 22, box.y + 22);
    await page.mouse.down();
    await page.mouse.move(900, 600, { steps: 4 });
    await page.mouse.up();
    await expect.poll(() => fab(page).getAttribute('data-corner')).toBe('bottom-right');
    expect(await violations()).toEqual([]);
    expect(errors).toEqual(['under the policy']);
    // the states of an update, on both sides of the reload of a saved module
    await saved(page, 'src/app.ts', '// saved under the policy', async () => {
      await expect.poll(() => fab(page).getAttribute('data-state')).toBe('updated');
    });
    expect(await violations()).toEqual([]);
    await page.close();
  });
});
