import type { Browser, Locator, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { launchEngine, openPage, playOrigin } from '@play-tests/browser/shell';

/** How long the first answer of the TypeScript worker may take on a cold CI runner, in milliseconds. */
const slow = 25_000;

/** The key of the switch in the `localStorage` of the shell; the module of the shell cannot be imported here, it needs Monaco. */
const runAsITypeKey = 'ecmact-play:run-as-i-type';

let browser: Browser;

beforeAll(async () => {
  browser = await launchEngine();
});

afterAll(() => browser.close());

/**
 * Opens the shell and waits until the editor is drawn and the worker has said that it checks the code, so that a
 * first run does not meet a worker that is still starting.
 *
 * @param path - The path and query of the address.
 * @returns The page and its reports.
 */
const openShell = async (path = '/?lang=en') => {
  const opened = await openPage(browser, `${playOrigin}${path}`);
  await opened.page.waitForSelector('.monaco-editor .view-lines');
  await expect
    .poll(() => opened.page.locator('.status').innerText(), { timeout: slow })
    .toBe('0 errors');
  return opened;
};

/**
 * Tells whether the page is in the keymap of a Mac. Monaco picks its keymap from the user agent, and Playwright's
 * WebKit says it is a Mac on Linux too, so the platform of the test runner says nothing.
 *
 * @param page - The page.
 * @returns Whether the user agent is a Mac's.
 */
const isMac = async (page: Page): Promise<boolean> =>
  (await page.evaluate(() => navigator.userAgent)).includes('Macintosh');

/**
 * Replaces the whole code of the editor. Each line goes in as one insertion, as a paste does, so Monaco closes no
 * bracket; the lines are told apart by Enter, because Firefox puts a multi-line insertion in twice. A line is never
 * indented here, so Enter adds nothing.
 *
 * @param page - The page.
 * @param code - The new code.
 */
const setCode = async (page: Page, code: string): Promise<void> => {
  await page.locator('.view-lines').click();
  await page.keyboard.press((await isMac(page)) ? 'Meta+A' : 'Control+A');
  await page.keyboard.press('Delete');
  const lines = code.split('\n');
  for (const [index, line] of lines.entries()) {
    if (index > 0) await page.keyboard.press('Enter');
    if (line) await page.keyboard.insertText(line);
  }
};

/**
 * Runs the code with the key of the shell.
 *
 * @param page - The page.
 */
const press = async (page: Page): Promise<void> => {
  await page.keyboard.press('Control+Enter');
};

/**
 * Reads the lines of the console of the shell.
 *
 * @param page - The page.
 * @returns The text of each line.
 */
const consoleLines = (page: Page): Promise<string[]> =>
  page.locator('.console .lines li').allInnerTexts();

/**
 * Reads the code as the editor draws it; Monaco draws a space as a no-break space.
 *
 * @param page - The page.
 * @returns The text of the visible lines.
 */
const editorText = async (page: Page): Promise<string> =>
  (await page.locator('.view-lines').innerText()).replaceAll('\u00a0', ' ');

/**
 * Waits until an element of a frame or of the shell has the text.
 *
 * @param locator - The element.
 * @param text - The whole text, or a part of it when `part` is set.
 * @param part - Whether a part of the text is enough.
 */
const waitText = (locator: Locator, text: string, part = false): Promise<void> =>
  expect
    .poll(async () => (await locator.innerText()).trim(), { timeout: slow })
    .toSatisfy((now: string) => (part ? now.includes(text) : now === text));

/**
 * Waits until a selector matches the number of elements.
 *
 * @param locator - The elements.
 * @param count - How many.
 */
const waitCount = (locator: Locator, count: number): Promise<void> =>
  expect.poll(() => locator.count(), { timeout: slow }).toBe(count);

describe('the run and its console (P01 to P05, AC-11 to AC-13)', () => {
  it('runs a typed module that sets a text, and runs the changed text on the key (AC-11, AC-12)', async () => {
    const { page, violations, errors } = await openShell();
    const frame = page.frameLocator('.preview iframe');

    await setCode(
      page,
      "const app = document.getElementById('app');\nif (app) app.textContent = 'Usher';",
    );
    await press(page);
    await waitText(frame.locator('#app'), 'Usher');
    expect(await page.locator('.preview iframe').getAttribute('sandbox')).toBe(
      'allow-scripts allow-forms',
    );
    expect(await page.locator('.preview iframe').getAttribute('title')).toBe('Preview of the code');

    await setCode(
      page,
      "const app = document.getElementById('app');\nif (app) app.textContent = 'Ushers';",
    );
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await waitText(frame.locator('#app'), 'Ushers');
    await waitCount(page.locator('.preview iframe'), 1);
    expect(await violations()).toEqual([]);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('shows an object as JSON and keeps the shell responsive through 1 000 messages (AC-13)', async () => {
    const { page } = await openShell();

    await setCode(page, 'console.log({ a: 1 });');
    await press(page);
    await expect.poll(() => consoleLines(page), { timeout: slow }).toEqual(['{"a":1}']);

    await setCode(page, 'for (let i = 0; i < 1000; i += 1) console.log(i);');
    await press(page);
    await expect
      .poll(() => page.locator('.console .count').innerText(), { timeout: slow })
      .toBe('1000 messages');
    expect(await page.locator('.console .lines li.line').count()).toBe(500);
    expect(await page.locator('.console .lines li.more').innerText()).toBe('and 500 more');
    // the shell answers: Clear works at once
    await page.getByRole('button', { name: 'Clear' }).click();
    expect(await consoleLines(page)).toEqual([]);
    await page.close();
  });

  it('keeps the old preview dimmed on a syntax error and runs a type error (AC-14)', async () => {
    const { page } = await openShell();
    const frame = page.frameLocator('.preview iframe');

    await setCode(
      page,
      "const app = document.getElementById('app');\nif (app) app.textContent = 'before';",
    );
    await press(page);
    await waitText(frame.locator('#app'), 'before');

    await setCode(page, 'const x = ;');
    await press(page);
    await waitText(page.locator('.run-error'), 'line 1', true);
    expect(await page.locator('.run-error').isVisible()).toBe(true);
    expect(await page.locator('.preview').getAttribute('data-stale')).toBe('true');
    await waitText(frame.locator('#app'), 'before');
    expect(
      await page.locator('.preview iframe').evaluate((node) => getComputedStyle(node).opacity),
    ).toBe('0.4');

    await setCode(page, "const n: number = 'a'; console.log(n)");
    await press(page);
    await expect.poll(() => consoleLines(page), { timeout: slow }).toEqual(['a']);
    expect(await page.locator('.run-error').isHidden()).toBe(true);
    expect(await page.locator('.preview').getAttribute('data-stale')).toBe('false');
    await page.close();
  });

  it('names the line of a thrown error, and hears no message of another run (AC-15)', async () => {
    const { page } = await openShell();

    await setCode(
      page,
      "const a = 1;\ninterface A { b: string }\nthrow new Error('x' + a);\nexport type { A };",
    );
    await press(page);
    await expect.poll(() => consoleLines(page), { timeout: slow }).toEqual(['Error: x1 (line 3)']);

    // a message that the shell's own page posts is not the frame's, and an old run's id is not the current one
    await page.evaluate(() => {
      window.postMessage({ type: 'console', run: '0', level: 'log', text: 'old run' }, '*');
      window.postMessage(
        { type: 'console', run: '1', level: 'log', text: 'not from the frame' },
        '*',
      );
    });
    await page.waitForTimeout(300);
    expect(await consoleLines(page)).toEqual(['Error: x1 (line 3)']);
    await page.close();
  });

  it('says that the runtime is missing, once, and shows no module error (AC-17)', async () => {
    const { page } = await openShell();
    await page.route('**/runtime/*/index.js', (route) =>
      route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } }),
    );

    await setCode(page, "console.log('ran');");
    await press(page);

    await waitText(
      page.locator('.message[data-kind="runtime"]'),
      'The playground was updated or is offline. Reload to run.',
      true,
    );
    expect(await consoleLines(page)).toEqual([]);
    await page.close();
  });

  it('gives the browser error for storage and keeps the memory of a demo (AC-18)', async () => {
    const { page } = await openShell();

    await setCode(
      page,
      "const tally = new Map<string, number>();\ntally.set('a', 1);\nconsole.log(tally.get('a'));\nlocalStorage.setItem('a', '1');",
    );
    await press(page);

    await expect.poll(() => consoleLines(page), { timeout: slow }).toHaveLength(2);
    const [first, second] = await consoleLines(page);
    expect(first).toBe('1');
    expect(second).toMatch(/^SecurityError/);
    await page.close();
  });
});

describe('Reset (P09, AC-16)', () => {
  it('removes the frame and the console at once and keeps the code', async () => {
    const { page } = await openShell();

    await setCode(page, "console.log('hello');");
    await press(page);
    await expect.poll(() => consoleLines(page), { timeout: slow }).toEqual(['hello']);
    await page.getByRole('button', { name: 'Reset' }).click();

    await waitCount(page.locator('.preview iframe'), 0);
    expect(await consoleLines(page)).toEqual([]);
    expect(await page.locator('.preview .empty').isVisible()).toBe(true);
    expect(await editorText(page)).toContain("console.log('hello');");
    await page.close();
  });

  // The loop freezes the shell where the frame shares its process (D194), so only the full Chromium is asked.
  it.runIf(inject('engine') === 'chromium')(
    'ends an endless loop of the frame and lets the editor take typing within 5 s (AC-16)',
    async () => {
      const { page } = await openShell();

      await setCode(page, 'while (true) {}');
      await press(page);
      await waitCount(page.locator('.preview iframe'), 1);
      await page.waitForTimeout(500);
      await page.getByRole('button', { name: 'Reset' }).click();

      await waitCount(page.locator('.preview iframe'), 0);
      expect(await page.locator('.preview .empty').isVisible()).toBe(true);
      await page.locator('.view-lines').click();
      await page.keyboard.press((await isMac(page)) ? 'Meta+ArrowDown' : 'Control+End');
      await page.keyboard.type(' // typed', { delay: 30 });
      await expect.poll(() => editorText(page), { timeout: 5000 }).toContain('// typed');
      await page.close();
    },
  );
});

describe('"Run as I type" (Q3)', () => {
  it('is off by default, does not run a half-typed loop, and runs after a pause once it is on and remembered', async () => {
    const { page } = await openShell();
    const toggle = page.getByRole('switch', { name: 'Run as I type' });

    expect(await toggle.isChecked()).toBe(false);
    await setCode(page, 'let i = 0;\nwhile (i < 10) {');
    await page.waitForTimeout(1500);
    await waitCount(page.locator('.preview iframe'), 0);

    await toggle.check();
    expect(await page.evaluate((key) => localStorage.getItem(key), runAsITypeKey)).toBe('1');
    await setCode(page, "console.log('typed');");
    await expect.poll(() => consoleLines(page), { timeout: slow }).toEqual(['typed']);

    await page.reload();
    await page.waitForSelector('.monaco-editor .view-lines');
    expect(await page.getByRole('switch', { name: 'Run as I type' }).isChecked()).toBe(true);
    await page.close();
  });
});
