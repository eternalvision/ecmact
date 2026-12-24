import { chromium, firefox, webkit, type Browser, type BrowserType, type Page } from 'playwright';
import { inject } from 'vitest';

/** The engines, by the name the scripts use. */
const engines: Record<string, BrowserType> = { chromium, firefox, webkit };

/**
 * Starts the engine of this run.
 *
 * @returns The browser.
 * @throws When the run names no engine.
 */
export const launchEngine = (): Promise<Browser> => {
  const engine = engines[inject('engine') ?? ''];
  if (!engine) throw new Error(`unknown engine "${inject('engine')}"`);
  return engine.launch();
};

/** A page with what it reported while it was open. */
export interface OpenedPage {
  /** The page. */
  page: Page;
  /** The uncaught errors and the console errors of the page. */
  errors: string[];
  /** The violations of its policy, `directive address` each. */
  violations: () => Promise<string[]>;
}

/**
 * Opens an address and collects the errors of the page and the violations of its policy from its first script on.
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
    Object.assign(window, { fixtureViolations: found });
    document.addEventListener('securitypolicyviolation', (event) =>
      found.push(`${event.violatedDirective} ${event.blockedURI}`),
    );
  });
  await page.goto(url);

  return {
    page,
    errors,
    violations: () =>
      page.evaluate(() => (window as unknown as { fixtureViolations: string[] }).fixtureViolations),
  };
};
