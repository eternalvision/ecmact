import {
  chromium,
  firefox,
  webkit,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from 'playwright';
import { expect, inject } from 'vitest';
import { draftKey } from '@play/draft';
import type { Engine } from '@tests/knownFailures';

/** The origin the tests build the playground for and serve it from (PG4), on a free port of this run. */
export const playOrigin = inject('playOrigin');

/** Another origin, for the pages that try to use the playground. */
export const otherOrigin = inject('otherOrigin');

/**
 * How each engine is started. Chromium is the full browser and not the headless shell, which an endless loop in the
 * preview frame freezes (US0.1, item 6).
 */
const launchers: Record<Engine, () => Promise<Browser>> = {
  chromium: () => chromium.launch({ channel: 'chromium' }),
  firefox: () => firefox.launch(),
  webkit: () => webkit.launch(),
};

/**
 * Starts the engine of this run, `ENGINE` of the script.
 *
 * @returns The browser.
 * @throws When the run names an engine there is no launcher for.
 */
export const launchEngine = (): Promise<Browser> => {
  const engine = inject('engine');
  const launch = engine && launchers[engine];
  if (!launch) throw new Error(`unknown engine "${engine}"`);
  return launch();
};

/**
 * The code the editor held before US2.2 opened the default example: a test that is about the editor or the run, not
 * about what opens, starts from it as a draft, so that nothing runs by itself. (`editor.ts` imports Monaco, so a
 * browser case writes the text again.)
 */
export const starter =
  "import { signal } from 'ecmact';\n\nconst count = signal(0);\nconsole.log(count.value);\n";

/** A page with what it reported while it was open. */
export interface OpenedPage {
  /** The page. */
  page: Page;
  /** The violations of its policy, `directive address` each. */
  violations: () => Promise<string[]>;
  /** The uncaught errors and the console errors of the page. */
  errors: string[];
}

/**
 * Opens an address and collects the violations of the policy and the errors of the page from its first script on.
 *
 * @param browser - The browser, or a context of it when the page must share a profile with another.
 * @param url - The address.
 * @param draft - A draft to put in the storage of the shell before its first script, when it has none yet.
 * @returns The page and its reports.
 */
export const openPage = async (
  browser: Browser | BrowserContext,
  url: string,
  draft?: string,
): Promise<OpenedPage> => {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  if (draft !== undefined) {
    await page.addInitScript(
      ([key, code]) => {
        // the frame of a run has no storage, and this script runs there too
        if (window !== window.top) return;
        if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, code);
      },
      [draftKey, draft] as const,
    );
  }
  await page.addInitScript(() => {
    const found: string[] = [];
    Object.assign(window, { violations: found });
    document.addEventListener('securitypolicyviolation', (event) =>
      found.push(`${event.violatedDirective} ${event.blockedURI}`),
    );
  });
  await page.goto(url);
  return {
    page,
    errors,
    violations: () =>
      page.evaluate(() => (window as unknown as { violations: string[] }).violations),
  };
};

/** How long the first answer of the TypeScript worker may take on a cold CI runner, in milliseconds. */
export const slow = 25_000;

/**
 * Opens the shell and waits until the editor is drawn and the worker has said that it checks the code, so that a
 * first run does not meet a worker that is still starting.
 *
 * @param browser - The browser, or a context of it.
 * @param path - The path and query of the address.
 * @param draft - The draft the page starts with, `starter` unless a test wants a first visit and gives `null`.
 * @param lang - The language of the page, whose status line the wait reads.
 * @returns The page and its reports.
 */
export const openShell = async (
  browser: Browser | BrowserContext,
  path = '/?lang=en',
  draft: string | null = starter,
  lang: 'en' | 'ru' = 'en',
) => {
  const opened = await openPage(browser, `${playOrigin}${path}`, draft ?? undefined);
  await opened.page.waitForSelector('.monaco-editor .view-lines');
  await expect
    .poll(() => opened.page.locator('.status').innerText(), { timeout: slow })
    .toBe(lang === 'en' ? '0 errors' : '0 ошибок');
  return opened;
};

/**
 * Tells whether the page is in the keymap of a Mac. Monaco picks its keymap from the user agent, and Playwright's
 * WebKit says it is a Mac on Linux too, so the platform of the test runner says nothing.
 *
 * @param page - The page.
 * @returns Whether the user agent is a Mac's.
 */
export const isMac = async (page: Page): Promise<boolean> =>
  (await page.evaluate(() => navigator.userAgent)).includes('Macintosh');

/**
 * Replaces the whole code of the editor. Each line goes in as one insertion, as a paste does, so Monaco closes no
 * bracket; the lines are told apart by Enter, because Firefox puts a multi-line insertion in twice. A line is never
 * indented here, so Enter adds nothing.
 *
 * @param page - The page.
 * @param code - The new code.
 */
export const setCode = async (page: Page, code: string): Promise<void> => {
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
export const press = async (page: Page): Promise<void> => {
  await page.keyboard.press('Control+Enter');
};

/**
 * Reads the lines of the console of the shell.
 *
 * @param page - The page.
 * @returns The text of each line.
 */
export const consoleLines = (page: Page): Promise<string[]> =>
  page.locator('.console .lines li').allInnerTexts();

/**
 * Reads the code as the editor draws it; Monaco draws a space as a no-break space.
 *
 * @param page - The page.
 * @returns The text of the visible lines.
 */
export const editorText = async (page: Page): Promise<string> =>
  (await page.locator('.view-lines').innerText()).replaceAll('\u00a0', ' ');

/**
 * Waits until an element of a frame or of the shell has the text.
 *
 * @param locator - The element.
 * @param text - The whole text, or a part of it when `part` is set.
 * @param part - Whether a part of the text is enough.
 */
export const waitText = (locator: Locator, text: string, part = false): Promise<void> =>
  expect
    .poll(async () => (await locator.innerText()).trim(), { timeout: slow })
    .toSatisfy((now: string) => (part ? now.includes(text) : now === text));

/**
 * Waits until a selector matches the number of elements.
 *
 * @param locator - The elements.
 * @param count - How many.
 */
export const waitCount = (locator: Locator, count: number): Promise<void> =>
  expect.poll(() => locator.count(), { timeout: slow }).toBe(count);

/**
 * Answers a question of the shell (Reset or the replacement of an example): presses one of the buttons of its bar.
 *
 * @param page - The page.
 * @param kind - `reset` or `replace`.
 * @param label - The label of the button.
 */
export const answer = (page: Page, kind: 'reset' | 'replace', label: string): Promise<void> =>
  page
    .locator(`.bars .message[data-kind="${kind}"]`)
    .getByRole('button', { name: label, exact: true })
    .click();
