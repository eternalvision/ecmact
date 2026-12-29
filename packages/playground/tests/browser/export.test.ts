import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Browser, Page, Request } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { editorText, launchEngine, openShell, setCode, slow } from '@play-tests/browser/shell';

const rootVersion = (
  JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../../package.json'), 'utf8')) as {
    version: string;
  }
).version;

let browser: Browser;

beforeAll(async () => {
  browser = await launchEngine();
});

afterAll(() => browser.close());

/** The first visit: no draft, so the default example opens and runs. */
const fresh = null;

/**
 * Makes lines of noise that hardly compress.
 *
 * @param count - How many lines.
 * @returns The lines, each of 70 characters.
 */
const noiseLines = (count: number): string[] => {
  let seed = 7;
  return Array.from({ length: count }, () => {
    let out = '';
    while (out.length < 70) {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      out += seed.toString(36);
    }
    return out.slice(0, 70);
  });
};

/**
 * Stubs the clipboard of a page and keeps what it was given.
 *
 * @param page - The page.
 */
const stubClipboard = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const copied: string[] = [];
    Object.assign(window, { copied });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        // Monaco writes with `write` when it copies a selection
        write: () => Promise.resolve(),
        writeText: (text: string) => {
          copied.push(text);
          return Promise.resolve();
        },
      },
    });
  });

/**
 * Clicks a button of the page and waits for the new page that the export opens, with the requests to
 * stackblitz.com aborted (AC-29).
 *
 * @param page - The page of the playground.
 * @param name - The name of the button.
 * @returns The requests the new page sent to stackblitz.com.
 */
const exportWith = async (page: Page, name: string): Promise<Request[]> => {
  const seen: Request[] = [];
  await page.context().route('https://stackblitz.com/**', (route) => {
    seen.push(route.request());
    return route.abort();
  });
  const popup = page.context().waitForEvent('page', { timeout: slow });
  await page.getByRole('button', { name }).click();
  const opened = await popup;
  await expect.poll(() => seen.length, { timeout: slow }).toBeGreaterThan(0);
  await opened.close();
  return seen;
};

describe('Open in StackBlitz and Copy code (X05, X06, AC-22, AC-29)', () => {
  it('opens a new page by a form, sends the four files, and leaves the playground as it was', async () => {
    const { page, violations, errors } = await openShell(
      browser,
      '/?lang=en&example=estimate',
      fresh,
    );
    await setCode(page, "console.log('exported');");
    const address = page.url();

    const seen = await exportWith(page, 'Open in StackBlitz');

    expect(seen[0]?.method()).toBe('POST');
    expect(seen[0]?.url()).toContain('https://stackblitz.com/run');
    const body = decodeURIComponent((seen[0]?.postData() ?? '').replaceAll('+', ' '));
    for (const file of ['index.html', 'package.json', 'src/main.ts', 'tsconfig.json'])
      expect(body).toContain(`[files][${file}]`);
    expect(body).toContain("console.log('exported');");
    expect(body).toContain('[template]=node');
    // the version of the build is the one of the root package.json (AC-27)
    expect(body).toContain(`"ecmact": "^${rootVersion}"`);
    expect(body).toContain('[title]=Estimate');
    // the playground kept its code and its address, and nothing broke the policy (D194)
    expect(page.url()).toBe(address);
    expect((await editorText(page)).trim()).toBe("console.log('exported');");
    expect(await violations()).toEqual([]);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('copies the code to the clipboard with Copy code, after an export', async () => {
    const { page, errors } = await openShell(browser, '/?lang=en', fresh);
    await setCode(page, "console.log('copy me');");
    await stubClipboard(page);
    // the SDK submits a form and never calls window.open; the request to stackblitz.com is aborted (AC-29)
    await exportWith(page, 'Open in StackBlitz');
    await page.getByRole('button', { name: 'Copy code' }).click();

    await expect
      .poll(() => page.evaluate(() => (window as unknown as { copied: string[] }).copied), {
        timeout: slow,
      })
      .toEqual(["console.log('copy me');"]);
    await expect
      .poll(() => page.locator('.bars .message[data-kind="copy"]').isVisible(), { timeout: slow })
      .toBe(true);
    // WebKit logs Monaco's own cancelled request when a button takes the focus from the editor; nothing of ours
    expect(errors.filter((error) => error !== 'Canceled: Canceled')).toEqual([]);
    await page.close();
  });

  it('offers the export in the refusal of a link that is too long, and it opens the project (AC-22)', async () => {
    const { page } = await openShell(browser, '/?lang=en', fresh);
    const text = noiseLines(160).join('');
    await setCode(page, text);
    await page.getByRole('button', { name: 'Share' }).click();
    const bar = page.locator('.bars .message[data-kind="share-long"]');
    await expect.poll(() => bar.isVisible(), { timeout: slow }).toBe(true);

    const popup = page.context().waitForEvent('page', { timeout: slow });
    await page.context().route('https://stackblitz.com/**', (route) => route.abort());
    await bar.getByRole('button', { name: 'Open in StackBlitz' }).click();
    await (await popup).close();
    await page.close();
  });
});
