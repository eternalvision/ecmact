import { chromium, firefox, webkit, type Browser, type Page } from 'playwright';
import { inject } from 'vitest';
import type { Engine } from '@tests/knownFailures';

/** The origin the tests build the playground for and serve it from (PG4). */
export const playOrigin = 'http://localhost:4317';

/** Another origin, for the pages that try to use the playground. */
export const otherOrigin = 'http://127.0.0.1:4318';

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
 * @param browser - The browser.
 * @param url - The address.
 * @returns The page and its reports.
 */
export const openPage = async (browser: Browser, url: string): Promise<OpenedPage> => {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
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
