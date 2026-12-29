import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { launchEngine, openPage } from '@dev-tests/browser/page';

/** The version of the library of this commit, which the development copy names (PC-02). */
const { version } = JSON.parse(
  readFileSync(new URL('../../../../package.json', import.meta.url), 'utf8'),
) as { version: string };

let browser: Browser;

beforeAll(async () => {
  browser = await launchEngine();
});
afterAll(async () => {
  await browser?.close();
});

const fab = (page: Page) => page.locator('button.fab');
const panel = (page: Page) => page.getByRole('region', { name: 'ECMact dev tools' });
const tab = (page: Page, name: RegExp | string) => page.getByRole('tab', { name });

/**
 * What has focus, inside every shadow root: the tag, the text and the value.
 *
 * @param page - The page.
 * @returns Such as `button:Components`.
 */
const focused = (page: Page): Promise<string> =>
  page.evaluate(() => {
    let element = document.activeElement;
    while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
    if (element === document.body || !element) return 'body';
    return `${element.localName}:${element.id || element.textContent}`;
  });

/**
 * Opens the app with a text field of its own, which has focus.
 *
 * @param path - The page of the fixture.
 * @returns The page and its errors.
 */
const withField = async (path = '/') => {
  const opened = await openPage(browser, `${inject('app')}${path}`);
  await fab(opened.page).waitFor();
  await opened.page.evaluate(() => {
    const field = document.body.appendChild(document.createElement('input'));
    field.id = 'field';
    field.value = 'text';
    field.focus();
  });
  return opened;
};

/**
 * Sends the key event a layout or a system would, to what has focus.
 *
 * @param page - The page.
 * @param init - The key, its code and its modifiers.
 * @returns Whether the event was cancelled.
 */
const send = (
  page: Page,
  init: { key: string; code: string; altKey: boolean; shiftKey: boolean; ctrlKey?: boolean },
): Promise<boolean> =>
  page.evaluate(
    (options) =>
      !document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', {
          bubbles: true,
          composed: true,
          cancelable: true,
          ...options,
        }),
      ),
    init,
  );

describe('the panel', () => {
  it('opens by the shortcut with focus on the selected tab, and Esc gives it back (AC-34)', async () => {
    const { page, errors } = await withField();
    const requested: string[] = [];
    page.on('request', (request) => requested.push(new URL(request.url()).pathname));
    expect(await panel(page).count()).toBe(0);
    expect(await page.locator('ecmact-devtools-panel').count()).toBe(0);
    expect(requested).not.toContain('/__ecmact-devtools/panel.js');

    await page.keyboard.press('Alt+Shift+E');
    await panel(page).waitFor();
    await expect.poll(() => focused(page)).toBe('button:tab-components');
    expect(requested).toContain('/__ecmact-devtools/panel.js');
    expect(await fab(page).getAttribute('aria-expanded')).toBe('true');
    await page.keyboard.press('Escape');
    await expect.poll(() => panel(page).count()).toBe(0);
    expect(await focused(page)).toBe('input:field');
    // the shortcut typed nothing into the field
    expect(await page.locator('#field').inputValue()).toBe('text');

    for (const key of ['У', '´', 'Dead']) {
      const init = { key, code: 'KeyE', altKey: true, shiftKey: true };
      expect(await send(page, init)).toBe(true);
      await expect.poll(() => focused(page)).toBe('button:tab-components');
      await page.keyboard.press('Escape');
      expect(await focused(page)).toBe('input:field');
    }
    const altGr = { key: 'E', code: 'KeyE', altKey: true, shiftKey: true, ctrlKey: true };
    expect(await send(page, altGr)).toBe(false);
    expect(await panel(page).count()).toBe(0);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('keeps Esc after a click on a button or on an empty part of the panel', async () => {
    const { page } = await withField();
    for (const target of [
      () => panel(page).getByRole('button', { name: 'Dark' }).click(),
      () => panel(page).getByText('ecmact / dev tools').click(),
    ]) {
      await page.keyboard.press('Alt+Shift+E');
      await expect.poll(() => focused(page)).toBe('button:tab-components');
      await target();
      await page.keyboard.press('Escape');
      await expect.poll(() => panel(page).count()).toBe(0);
    }
    await page.close();
  });

  it('moves between its tabs by the arrows, Home and End (AC-34)', async () => {
    const { page } = await withField();
    await page.keyboard.press('Alt+Shift+E');
    await panel(page).waitFor();
    for (const [key, id] of [
      ['ArrowRight', 'signals'],
      ['ArrowRight', 'errors'],
      ['ArrowRight', 'components'],
      ['ArrowLeft', 'errors'],
      ['Home', 'components'],
      ['End', 'errors'],
    ] as const) {
      await expect.poll(() => focused(page)).toContain('button:tab-');
      await page.keyboard.press(key);
      await expect.poll(() => focused(page)).toBe(`button:tab-${id}`);
      expect(await page.locator(`#tab-${id}`).getAttribute('aria-selected')).toBe('true');
    }
    await page.close();
  });

  it('shows the empty states of the board and names the copy in its footer', async () => {
    const { page } = await withField();
    await fab(page).click();
    await expect.poll(() => panel(page).textContent()).toContain('Nothing mounted yet');
    await tab(page, 'Signals').click();
    await panel(page).getByText('A signal shows here once it is created.').waitFor();
    await tab(page, 'Errors').click();
    await panel(page).getByText('No errors').waitFor();
    await panel(page).getByText(`ecmact ${version}`, { exact: true }).waitFor();
    expect(await panel(page).getByRole('link').allTextContents()).toEqual(['Docs', 'Playground ↗']);
    await page.evaluate(() =>
      setTimeout(() => {
        throw new Error('counted on the tab');
      }),
    );
    await expect.poll(() => tab(page, /Errors/).textContent()).toBe('Errors1');
    await panel(page).getByRole('button', { name: 'Close dev tools (Esc)' }).click();
    await expect.poll(() => panel(page).count()).toBe(0);
    await page.close();
  });

  it('comes back after the reload of a saved module, and takes no focus (AC-36)', async () => {
    const page = await browser.newPage();
    const told = page.waitForEvent('console', (message) => message.text().includes('connected.'));
    await page.goto(inject('app'));
    await told;
    await fab(page).click();
    await tab(page, 'Signals').click();
    await page.evaluate(() => Object.assign(window, { before: true }));
    const path = join(inject('fixture'), 'src/app.ts');
    const source = readFileSync(path, 'utf8');
    writeFileSync(path, `${source}\n// saved for the panel\n`);
    try {
      await page.waitForFunction(() => !('before' in window));
      await panel(page).waitFor();
      expect(await tab(page, 'Signals').getAttribute('aria-selected')).toBe('true');
      expect(await focused(page)).toBe('body');
    } finally {
      writeFileSync(path, source);
      // the server tells of this save too: a test that follows must not get it
      await expect.poll(() => fab(page).getAttribute('data-state')).toBe('updated');
      await expect.poll(() => fab(page).getAttribute('data-state')).toBe('rest');
      await page.close();
    }
  });

  it('opens on a drag of 3 px, which is a click (AC-21)', async () => {
    const { page } = await openPage(browser, inject('app'));
    const box = (await fab(page).boundingBox())!;
    await page.mouse.move(box.x + 22, box.y + 22);
    await page.mouse.down();
    await page.mouse.move(box.x + 25, box.y + 22);
    await page.mouse.up();
    await panel(page).waitFor();
    expect(await fab(page).boundingBox()).toEqual(box);
    await page.close();
  });

  it('opens when storage throws (AC-22)', async () => {
    const page = await browser.newPage();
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
    await fab(page).click();
    await panel(page).waitFor();
    expect(errors).toEqual([]);
    await page.close();
  });

  it('opens by the shortcut while the indicator is hidden (AC-23)', async () => {
    const { page } = await withField();
    await fab(page).click();
    await panel(page).waitFor();
    await fab(page).click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Hide until restart' }).click();
    await expect.poll(() => fab(page).count()).toBe(0);
    // hidden: nothing is drawn, the panel neither, also after a reload (I07)
    expect(await panel(page).count()).toBe(0);
    await page.reload();
    await page.getByRole('button', { name: 'count is 0' }).waitFor();
    expect(await panel(page).count()).toBe(0);
    await page.evaluate(() => {
      const field = document.body.appendChild(document.createElement('input'));
      field.id = 'field';
      field.focus();
    });
    await page.keyboard.press('Alt+Shift+E');
    await panel(page).waitFor();
    await page.keyboard.press('Escape');
    expect(await focused(page)).toBe('input:field');
    await page.close();
  });

  it('says on Components and Signals that they need ECMact 3.3 (AC-70)', async () => {
    const { page, errors } = await openPage(browser, `${inject('app')}/old.html`);
    await fab(page).click();
    const sentence = 'This tab needs the development build of ECMact 3.3 or newer.';
    await panel(page).getByText(sentence).waitFor();
    await tab(page, 'Signals').click();
    await panel(page).getByText(sentence).waitFor();
    await tab(page, 'Errors').click();
    await panel(page).getByText('No errors').waitFor();
    expect(
      await panel(page)
        .getByText(/^ecmact \d/)
        .count(),
    ).toBe(0);
    expect(errors).toEqual([]);
    await page.close();
  });
});

/** The rectangle of an element, after the entrance of the panel has run. */
const box = async (selector: ReturnType<typeof panel>) => {
  await selector.waitFor();
  await selector.evaluate((element) =>
    Promise.all(element.getAnimations().map((animation) => animation.finished)),
  );
  return (await selector.boundingBox())!;
};

/**
 * Opens the app at a size of the viewport, with its panel open.
 *
 * @param width - Of the viewport.
 * @param height - Of the viewport.
 * @returns The page and its errors.
 */
const atSize = async (width: number, height: number) => {
  const opened = await openPage(browser, inject('app'));
  await opened.page.setViewportSize({ width, height });
  await fab(opened.page).click();
  await panel(opened.page).waitFor();
  return opened;
};

describe('the size of the panel', () => {
  it('leaves the page as it was and usable beside it (AC-35)', async () => {
    const { page, errors } = await openPage(browser, inject('app'));
    // the app of the fixture stands at the top left: the panel goes to the other side, so the button stays outside it
    await fab(page).click({ button: 'right' });
    await page.getByRole('menuitemradio', { name: 'Bottom right' }).click();
    const app = page.locator('#app');
    const before = await app.boundingBox();
    await fab(page).click();
    expect(await box(panel(page))).toEqual({ x: 804, y: 40, width: 452, height: 596 });
    expect(await app.boundingBox()).toEqual(before);
    await page.getByRole('button', { name: 'count is 0' }).click();
    await page.getByRole('button', { name: 'count is 1' }).waitFor();
    expect(errors).toEqual([]);
    await page.close();
  });

  it('fits a small viewport beside its button (AC-35)', async () => {
    const { page } = await atSize(700, 400);
    expect(await box(panel(page))).toEqual({ x: 24, y: 24, width: 452, height: 292 });
    await page.close();
  });

  it('follows the corner of the button', async () => {
    const { page } = await atSize(1000, 800);
    await fab(page).click({ button: 'right' });
    await page.getByRole('menuitemradio', { name: 'Top right' }).click();
    expect(await box(panel(page))).toEqual({ x: 524, y: 84, width: 452, height: 596 });
    await page.close();
  });

  it('is a sheet below 600 px, 240 px high at 500 by 400 (AC-35)', async () => {
    const { page } = await atSize(500, 400);
    expect(await box(panel(page))).toEqual({ x: 0, y: 160, width: 500, height: 240 });
    // as the board draws it: no header, no switch and no Docs, the grip instead of the cross
    expect(await panel(page).getByRole('link').allTextContents()).toContain('Playground ↗');
    expect(await panel(page).getByRole('link').count()).toBe(1);
    expect(await panel(page).getByRole('group', { name: 'Panel theme' }).count()).toBe(0);
    expect(await panel(page).getByText('ecmact / dev tools').isVisible()).toBe(false);
    // the button lies under the sheet, where it could take focus unseen
    expect(await fab(page).isVisible()).toBe(false);
    await page.close();
  });

  it('leaves a button in a top corner beside the sheet', async () => {
    const { page } = await atSize(500, 640);
    await panel(page).getByRole('button', { name: 'Close dev tools' }).click();
    await fab(page).click({ button: 'right' });
    await page.getByRole('menuitemradio', { name: 'Top right' }).click();
    await fab(page).click();
    await panel(page).waitFor();
    expect(await fab(page).isVisible()).toBe(true);
    await page.close();
  });

  it('closes by a tap on the grip and by a drag down, and its tabs scroll (AC-37)', async () => {
    const context = await browser.newContext({
      viewport: { width: 360, height: 640 },
      hasTouch: true,
    });
    const page = await context.newPage();
    await page.goto(inject('app'));
    const grip = panel(page).getByRole('button', { name: 'Close dev tools' });

    await fab(page).tap();
    expect(await box(panel(page))).toEqual({ x: 0, y: 260, width: 360, height: 380 });
    expect((await grip.boundingBox())!.height).toBeGreaterThanOrEqual(24);
    await grip.tap();
    await expect.poll(() => panel(page).count()).toBe(0);
    await expect.poll(() => focused(page)).toContain('button:');
    expect(await fab(page).isVisible()).toBe(true);

    await fab(page).tap();
    const at = await box(panel(page));
    await page.mouse.move(180, at.y + 12);
    await page.mouse.down();
    await page.mouse.move(180, at.y + 112, { steps: 4 });
    await page.mouse.up();
    await expect.poll(() => panel(page).count()).toBe(0);

    await fab(page).tap();
    await panel(page).waitFor();
    await page.setViewportSize({ width: 200, height: 640 });
    const list = panel(page).getByRole('tablist');
    // a script scrolls a hidden overflow too; a finger needs `auto`. 200 px stands in: three tabs fit into 360
    expect(await list.evaluate((element) => getComputedStyle(element).overflowX)).toBe('auto');
    const scrolled = await list.evaluate((element) => {
      element.scrollLeft = 1000;
      return [element.scrollWidth > element.clientWidth, element.scrollLeft > 0];
    });
    expect(scrolled).toEqual([true, true]);
    await context.close();
  });
});

describe('the look of the panel', () => {
  /** The palette of the panel as it shows: the ground of the box. */
  const ground = (page: Page) =>
    panel(page).evaluate((element) => getComputedStyle(element).backgroundColor);

  it('keeps a chosen palette over the one of the system, also after a reload (AC-39)', async () => {
    const page = await browser.newPage({ colorScheme: 'dark' });
    await page.goto(inject('app'));
    await fab(page).click();
    await panel(page).waitFor();
    expect(await ground(page)).toBe('rgb(24, 20, 15)');
    await panel(page).getByRole('button', { name: 'Light' }).click();
    await expect.poll(() => ground(page)).toBe('rgb(255, 255, 255)');
    await page.reload();
    await expect.poll(() => ground(page)).toBe('rgb(255, 255, 255)');
    await panel(page).getByRole('button', { name: 'Auto' }).click();
    await expect.poll(() => ground(page)).toBe('rgb(24, 20, 15)');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(() => ground(page)).toBe('rgb(255, 255, 255)');
    await page.close();
  });

  it('appears without its entrance under reduced motion (P09)', async () => {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await page.goto(inject('app'));
    await fab(page).click();
    await panel(page).waitFor();
    expect(await panel(page).evaluate((element) => getComputedStyle(element).animationName)).toBe(
      'none',
    );
    await page.close();
  });

  it('takes the fonts of the board from the dev server when it first opens (DO11)', async () => {
    const { page, errors } = await openPage(browser, inject('app'));
    const loaded = () =>
      page.evaluate(() =>
        [...document.fonts]
          .filter((face) => face.family.includes('ecmact-devtools') && face.status === 'loaded')
          .map((face) => face.family.replaceAll('"', ''))
          .sort(),
      );
    expect(await loaded()).toEqual([]);
    await fab(page).click();
    await expect.poll(loaded).toEqual(['ecmact-devtools-mono', 'ecmact-devtools-sans']);
    for (const [selector, family] of [
      ['section.panel', 'ecmact-devtools-sans'],
      ['.title', 'ecmact-devtools-mono'],
    ] as const) {
      const used = await page
        .locator(selector)
        .evaluate((element) => getComputedStyle(element).fontFamily);
      expect(used.replaceAll('"', '')).toMatch(new RegExp(`^${family},`));
    }
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('the fonts of the panel', () => {
  it('give way to the fonts of the system when they are refused', async () => {
    const page = await browser.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/*.woff2', (route) => route.abort());
    await page.goto(inject('app'));
    await fab(page).click();
    await panel(page).waitFor();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            [...document.fonts].filter(
              (face) => face.family.includes('ecmact-devtools') && face.status === 'error',
            ).length,
        ),
      )
      .toBe(2);
    await panel(page).getByText('Nothing mounted yet').waitFor();
    expect(errors).toEqual([]);
    await page.close();
  });
});
