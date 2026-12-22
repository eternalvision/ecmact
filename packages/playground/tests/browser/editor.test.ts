import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { launchEngine, openPage, playOrigin, starter } from '@play-tests/browser/shell';

/** How long the first answer of the TypeScript worker may take on a cold CI runner, in milliseconds. */
const slow = 25_000;

let browser: Browser;

beforeAll(async () => {
  browser = await launchEngine();
});

afterAll(() => browser.close());

/**
 * Opens the shell and waits until Monaco has drawn its editor.
 *
 * @param path - The path and query of the address.
 * @returns The page and its reports.
 */
const openShell = async (path = '/?lang=en') => {
  const opened = await openPage(browser, `${playOrigin}${path}`, starter);
  await opened.page.waitForSelector('.monaco-editor .view-lines');
  return opened;
};

/**
 * The key that moves Monaco to the end of the code. Monaco picks its keymap from the user agent of the page, and
 * Playwright's WebKit says it is a Mac on Linux too, so the platform of the test runner says nothing.
 *
 * @param page - The page.
 * @returns The key of the keymap the page is in.
 */
const endKey = async (page: Page): Promise<string> =>
  (await page.evaluate(() => navigator.userAgent)).includes('Macintosh')
    ? 'Meta+ArrowDown'
    : 'Control+End';

/**
 * Puts the cursor at the end of the code and types, as a person does. A click, not `focus()`, because Monaco takes
 * the first keys after a programmatic focus for nothing, and a pause between keys, because it types each key later.
 *
 * @param page - The page.
 * @param text - What to type.
 */
const typeAtEnd = async (page: Page, text: string): Promise<void> => {
  await page.locator('.view-lines').click();
  await page.keyboard.press(await endKey(page));
  await page.keyboard.type(text, { delay: 30 });
};

describe('the editor (E01 to E03)', () => {
  it('offers value and peek after signal(1). and shows the JSDoc of mount on hover (AC-07)', async () => {
    const { page, violations } = await openShell();

    await typeAtEnd(page, 'signal(1).');
    const widget = page.locator('.suggest-widget');
    await widget.waitFor();
    await expect.poll(() => widget.innerText(), { timeout: slow }).toMatch(/value/);
    expect(await widget.innerText()).toMatch(/peek/);
    await page.keyboard.press('Escape');

    // Shift+Home, as in AC-08, is the same in every keymap; Control+A is "start of the line" in the keymap of a Mac, which WebKit on Linux is in
    await page.keyboard.press('Shift+Home');
    await page.keyboard.type("import { mount } from 'ecmact';", { delay: 30 });
    await page.keyboard.press('Enter');
    await page.keyboard.type('mount', { delay: 30 });
    await page.keyboard.press('Escape');
    await page
      .locator('.view-lines .mtk1, .view-lines span')
      .filter({ hasText: /^mount$/ })
      .last()
      .hover();
    await expect
      .poll(
        () =>
          page
            .locator('.monaco-hover')
            .allInnerTexts()
            .then((texts) => texts.join(' ')),
        { timeout: slow },
      )
      .toMatch(/Appends children to a container/);
    expect(await violations()).toEqual([]);
    await page.close();
  });

  it('counts one error for a wrong argument and none once it is fixed (AC-08)', async () => {
    const { page, violations } = await openShell();
    const status = page.locator('.status');

    await expect.poll(() => status.innerText(), { timeout: slow }).toBe('0 errors');
    await typeAtEnd(page, "signal<number>('a');");
    await expect.poll(() => status.innerText(), { timeout: slow }).toBe('1 error');
    await expect
      .poll(() => page.locator('.squiggly-error').count(), { timeout: slow })
      .toBeGreaterThan(0);
    // the squiggle is an image of a `data:` address, which the policy of the shell allows
    expect(await violations()).toEqual([]);

    await page.keyboard.press('Shift+Home');
    await page.keyboard.type('signal<number>(1);', { delay: 30 });
    await expect.poll(() => status.innerText(), { timeout: slow }).toBe('0 errors');
    await page.close();
  });

  it('shows the version and the commit of the build (Q4)', async () => {
    const { page } = await openShell();

    expect(await page.locator('.build').innerText()).toMatch(/^ecmact \d+\.\d+\.\d+\S* · \S+$/);
    expect(await page.locator('a', { hasText: 'Docs' }).getAttribute('href')).toMatch(
      /^https:\/\//,
    );
    await page.close();
  });
});

describe('the colour scheme and the keys (E04, E05)', () => {
  it('is dark in a dark system and Ctrl + S shares and opens no save dialog (AC-09)', async () => {
    const context = await browser.newContext({ colorScheme: 'dark' });
    await context.addInitScript(() => {
      const keys: { key: string; prevented: boolean }[] = [];
      Object.assign(window, { keys });
      // a capture listener on the window sees the key first; the verdict is read after the page's own listeners
      window.addEventListener(
        'keydown',
        (event) => {
          setTimeout(() => keys.push({ key: event.key, prevented: event.defaultPrevented }), 0);
        },
        true,
      );
    });
    const page = await context.newPage();
    await page.goto(`${playOrigin}/?lang=en`);
    await page.waitForSelector('.monaco-editor .view-lines');

    expect(await page.locator('.monaco-editor').first().getAttribute('class')).toContain('vs-dark');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe(
      'rgb(255, 255, 255)',
    );
    await page.locator('.view-lines').click();
    await page.keyboard.press('Control+S');
    await page.keyboard.press('Control+Enter');
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { keys: unknown[] }).keys), {
        timeout: slow,
      })
      .toEqual([
        { key: 'Control', prevented: false },
        { key: 'S', prevented: true },
        { key: 'Control', prevented: false },
        { key: 'Enter', prevented: true },
      ]);
    await context.close();
  });

  it('is light in a light system', async () => {
    const context = await browser.newContext({ colorScheme: 'light' });
    const page = await context.newPage();
    await page.goto(`${playOrigin}/?lang=en`);
    await page.waitForSelector('.monaco-editor .view-lines');

    expect(await page.locator('.monaco-editor').first().getAttribute('class')).not.toContain(
      'vs-dark',
    );
    await context.close();
  });
});

describe('the edge cases (AC-10, E06)', () => {
  it('opens and says completion is off when types.json answers 404', async () => {
    const opened = await openPage(browser, 'about:blank');
    const { page } = opened;
    await page.route('**/types.json', (route) => route.fulfill({ status: 404, body: '' }));
    await page.goto(`${playOrigin}/?lang=en`);
    await page.waitForSelector('.monaco-editor .view-lines');

    await expect
      .poll(() => page.locator('.message[data-kind="types"]').innerText())
      .toContain('completion is off');
    await typeAtEnd(page, 'xyz');
    await expect
      .poll(() => page.locator('.view-lines').innerText(), { timeout: slow })
      .toContain('xyz');
    await page.close();
  });

  it('opens without the types and says so when types.json never answers', async () => {
    const { page } = await openPage(browser, 'about:blank');
    await page.route('**/types.json', () => undefined);
    await page.goto(`${playOrigin}/?lang=en`);

    await page.waitForSelector('.monaco-editor .view-lines', { timeout: 20_000 });
    await expect
      .poll(() => page.locator('.message[data-kind="types"]').count(), { timeout: 5000 })
      .toBe(1);
    await page.close();
  });

  it('shows the bar of the worker when its script never answers, and does not count errors', async () => {
    const { page } = await openPage(browser, 'about:blank');
    await page.route('**/ts.worker-*.js', () => undefined);
    await page.goto(`${playOrigin}/?lang=en`);

    await expect
      .poll(() => page.locator('.message[data-kind="worker"]').count(), { timeout: 25_000 })
      .toBe(1);
    expect(await page.locator('.status').innerText()).toBe('Errors are not checked');
    await page.close();
  });

  it('shows the bar of the worker when its script answers 404, with no unhandled error', async () => {
    const opened = await openPage(browser, 'about:blank');
    const { page } = opened;
    const unhandled: string[] = [];
    page.on('pageerror', (error) => unhandled.push(error.message));
    await page.route('**/ts.worker-*.js', (route) => route.fulfill({ status: 404, body: '' }));
    await page.goto(`${playOrigin}/?lang=en`);

    await expect
      .poll(() => page.locator('.message[data-kind="worker"]').innerText(), { timeout: 15_000 })
      .toContain('run and completion are off');
    expect(await page.locator('.message[data-kind="worker"] button').first().innerText()).toBe(
      'Reload',
    );
    expect(unhandled).toEqual([]);
    await page.close();
  });
});

describe('the shell (N03, N04, W1, W2)', () => {
  it('has a split that the keyboard and the pointer move', async () => {
    const { page } = await openShell();
    const split = page.locator('.split');
    const width = (): Promise<number> =>
      page.locator('#code').evaluate((pane) => pane.getBoundingClientRect().width);
    const before = await width();

    await split.focus();
    await page.keyboard.press('ArrowRight');
    expect(await split.getAttribute('aria-valuenow')).toBe('55');
    expect(await width()).toBeGreaterThan(before);
    const box = (await split.boundingBox()) as { x: number; y: number; height: number };
    await page.mouse.move(box.x + 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(200, box.y + box.height / 2);
    await page.mouse.up();
    expect(Number(await split.getAttribute('aria-valuenow'))).toBeLessThan(30);
    await page.close();
  });

  it('keeps the split with the pointer over a running preview (US4.1)', async () => {
    const { page } = await openShell();
    await page.locator('#tools').getByRole('button', { name: 'Run', exact: true }).click();
    await page.waitForSelector('.preview iframe');
    const split = page.locator('.split');
    const box = (await split.boundingBox()) as { x: number; y: number; height: number };
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + 2, y);
    await page.mouse.down();
    // a person takes longer than a frame to move after the press, and the frame lets the pointer through by then
    await page.waitForTimeout(100);
    await page.mouse.move(box.x + 200, y);
    await page.mouse.move(box.x + 500, y);
    await page.mouse.up();
    const after = await split.getAttribute('aria-valuenow');
    // a move with no button down must not drag the split any more
    await page.mouse.move(box.x + 300, y);
    await page.mouse.move(box.x + 100, y);
    expect(await split.getAttribute('aria-valuenow')).toBe(after);
    expect(Number(after)).toBeGreaterThan(55);
    await page.close();
  });

  it('reads the language from the address and switches it without losing the fragment', async () => {
    const { page } = await openShell('/?lang=ru#code=v1.abc');

    expect(await page.title()).toBe('Песочница ECMact');
    await page.locator('.tools > select').selectOption('en');
    expect(await page.title()).toBe('ECMact playground');
    expect(new URL(page.url()).search).toBe('?lang=en');
    expect(new URL(page.url()).hash).toBe('#code=v1.abc');
    await page.close();
  });

  it('gives a narrow screen tabs and a folded toolbar, reachable with the keyboard', async () => {
    const context = await browser.newContext({ viewport: { width: 500, height: 800 } });
    const page = await context.newPage();
    await page.goto(`${playOrigin}/?lang=en`);
    await page.waitForSelector('.monaco-editor .view-lines');

    expect(await page.locator('.tabs').isVisible()).toBe(true);
    expect(await page.locator('#tools').isVisible()).toBe(false);
    await page.locator('.menu').focus();
    await page.keyboard.press('Enter');
    expect(await page.locator('#tools').isVisible()).toBe(true);
    // Tab reaches the language switch (WebKit does not stop at links by default, so the walk is not by tag)
    for (let steps = 0; steps < 6; steps += 1) {
      if ((await page.evaluate(() => document.activeElement?.tagName)) === 'SELECT') break;
      await page.keyboard.press('Tab');
    }
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('SELECT');
    await page.getByRole('tab', { name: 'Code' }).focus();
    await page.keyboard.press('ArrowRight');
    expect(await page.locator('#result').isVisible()).toBe(true);
    expect(await page.locator('#code').isVisible()).toBe(false);
    await page.keyboard.press('ArrowLeft');
    expect(await page.locator('#code').isVisible()).toBe(true);
    await context.close();
  });
});
