import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { launchEngine, openShell, starter } from '@play-tests/browser/shell';

/** The source of axe, injected with `evaluate` because the policy of the shell refuses a script tag (PG14). */
const axeSource = readFileSync(
  createRequire(import.meta.url).resolve('axe-core/axe.min.js'),
  'utf8',
);

/** What axe leaves out of the run of the shell: Monaco's own DOM and the preview frame (PG14). */
const outside = ['.editor', '.preview iframe'];

/** The part of a finding of axe that a failure shows. */
interface Finding {
  id: string;
  impact: string | null;
  nodes: string[];
}

/**
 * The key that moves the focus to the next control. Safari, and so WebKit on a Mac, skips buttons and checkboxes with
 * plain Tab and takes Option + Tab for every control; WebKit on Linux and the other engines take Tab.
 */
const nextKey = inject('engine') === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';

let browser: Browser;

beforeAll(async () => {
  browser = await launchEngine();
});

afterAll(() => browser.close());

/**
 * Runs axe on the shell.
 *
 * @param page - The page.
 * @param include - A part to run on, the whole page when empty.
 * @param exclude - The parts to leave out.
 * @returns The violations.
 */
const audit = async (
  page: Page,
  include?: string,
  exclude: string[] = outside,
): Promise<Finding[]> => {
  await page.evaluate(axeSource);
  return page.evaluate(
    async ([only, skip]) => {
      const axe = (
        window as unknown as {
          axe: {
            run: (context: object) => Promise<{
              violations: { id: string; impact: string | null; nodes: { target: unknown[] }[] }[];
            }>;
          };
        }
      ).axe;
      const context: { include?: string[][]; exclude: string[][] } = {
        exclude: (skip as string[]).map((selector) => [selector]),
      };
      if (only) context.include = [[only as string]];
      const { violations } = await axe.run(context);
      return violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => node.target.join(' ')),
      }));
    },
    [include ?? '', exclude] as const,
  );
};

/**
 * Walks the page with Tab and lists which controls of the toolbar it reached, in order. WebKit does not stop at
 * links by default, so a link is not a stop to expect.
 *
 * @param page - The page.
 * @returns The labels of the toolbar controls the focus visited, each once.
 */
const walk = async (page: Page): Promise<string[]> => {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const seen: string[] = [];
  for (let steps = 0; steps < 60; steps += 1) {
    await page.keyboard.press(nextKey);
    const name = await page.evaluate(
      (skipLinks) => {
        const active = document.activeElement as HTMLElement | null;
        if (!active?.closest('#tools')) return '';
        // WebKit with Option + Tab stops at links, which it leaves out with plain Tab: not a stop to expect there
        if (active.tagName === 'A' && skipLinks) return '';
        return active.getAttribute('aria-label') || active.textContent?.trim() || active.tagName;
      },
      inject('engine') === 'webkit',
    );
    if (name && !seen.includes(name)) seen.push(name);
  }
  return seen;
};

/**
 * Lists, in the order of the page, the controls of the toolbar that a person can reach: visible and not disabled.
 * A link is a stop of Tab everywhere but in WebKit, which leaves links out by default.
 *
 * @param page - The page.
 * @returns Their labels.
 */
const stops = `#tools button, #tools select, #tools input${inject('engine') === 'webkit' ? '' : ', #tools a'}`;

const expected = (page: Page): Promise<string[]> =>
  page.evaluate(
    (selector) =>
      [...document.querySelectorAll<HTMLElement>(selector)]
        .filter((element) => element.getClientRects().length > 0)
        .filter((element) => !(element as HTMLButtonElement).disabled)
        .map(
          (element) =>
            element.getAttribute('aria-label') || element.textContent?.trim() || element.tagName,
        ),
    stops,
  );

describe('accessibility of the shell (AC-35, N03)', () => {
  it.each([
    ['en', 'light'],
    ['en', 'dark'],
    ['ru', 'light'],
    ['ru', 'dark'],
  ] as const)(
    'has no axe violation outside Monaco and the preview in %s, %s',
    async (lang, scheme) => {
      const context = await browser.newContext({ colorScheme: scheme });
      const { page } = await openShell(context, `/?lang=${lang}`, starter, lang);
      const findings = await audit(page);
      expect(findings, JSON.stringify(findings)).toEqual([]);
      await context.close();
    },
  );

  it('has no axe violation in the folded toolbar of the narrow layout', async () => {
    const context = await browser.newContext({ viewport: { width: 375, height: 700 } });
    const { page } = await openShell(context);
    await page.locator('.menu').click();
    const findings = await audit(page);
    expect(findings, JSON.stringify(findings)).toEqual([]);
    await context.close();
  });

  it('draws no strip for a message that is hidden (found by the captures of US4.1)', async () => {
    const { page } = await openShell(browser, '/?lang=en&example=estimate', null);
    expect(await page.locator('.bars .message').count()).toBeGreaterThan(0);
    expect(await page.locator('.bars .message:visible').count()).toBe(0);
    expect((await page.locator('.bars').boundingBox())?.height).toBe(0);
    await page.close();
  });

  it('has no axe violation with a notice, a question and a share message shown, in the dark', async () => {
    const context = await browser.newContext({ colorScheme: 'dark' });
    const notice = await openShell(context, '/?lang=en&example=nope');
    expect(await notice.page.locator('.notice').isVisible()).toBe(true);
    const found = await audit(notice.page);
    expect(found, JSON.stringify(found)).toEqual([]);

    await notice.page.locator('#tools').getByRole('button', { name: 'Reset', exact: true }).click();
    await notice.page.waitForSelector('.bars .message[data-kind="reset"]');
    const asking = await audit(notice.page);
    expect(asking, JSON.stringify(asking)).toEqual([]);

    await notice.page.locator('#tools').getByRole('button', { name: 'Share', exact: true }).click();
    await notice.page.waitForSelector('.bars .message[data-kind^="share"]');
    const shared = await audit(notice.page);
    expect(shared, JSON.stringify(shared)).toEqual([]);
    await context.close();
  });

  it('names the preview frame', async () => {
    const { page } = await openShell(browser);
    expect(await page.locator('.preview iframe').count()).toBe(0);
    await page.locator('#tools').getByRole('button', { name: 'Run', exact: true }).click();
    await page.waitForSelector('.preview iframe');
    expect(await page.locator('.preview iframe').getAttribute('title')).toBeTruthy();
    await page.close();
  });

  it('reaches every control of the toolbar with Tab', async () => {
    const { page } = await openShell(browser);
    const controls = await expected(page);
    expect(controls.length).toBeGreaterThanOrEqual(5);
    const visited = await walk(page);
    // every control, once, in the order of the page
    expect(visited).toEqual(controls);
    await page.close();
  });

  it('fails the walk when a control is removed from the Tab order (edge of US4.1)', async () => {
    const { page } = await openShell(browser);
    const controls = await expected(page);
    await page.evaluate(() => document.querySelector('#tools button')?.setAttribute('inert', ''));
    const visited = await walk(page);
    expect(visited).not.toEqual(controls);
    await page.close();
  });

  it('lists what axe finds in Monaco, without failing on it', async () => {
    const { page } = await openShell(browser);
    const findings = await audit(page, '.editor', []);
    process.stdout.write(
      `monaco: ${JSON.stringify(findings.map(({ id, impact, nodes }) => [id, impact, nodes.length]))}`,
    );
    expect(Array.isArray(findings)).toBe(true);
    await page.close();
  });
});
