import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { draftKey } from '@play/draft';
import { encode, maxLinkLength } from '@play/share';
import {
  answer,
  consoleLines,
  editorText,
  launchEngine,
  openShell,
  playOrigin,
  press,
  setCode,
  slow,
  waitCount,
} from '@play-tests/browser/shell';

let browser: Browser;

beforeAll(async () => {
  browser = await launchEngine();
});

afterAll(() => browser.close());

/** The first visit: no draft, so the default example opens and runs. */
const fresh = null;

/**
 * Makes lines of noise that hardly compress, as the code of a link that is as long as the code.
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
 * Reads the path, query and fragment of an address of the playground.
 *
 * @param url - The address.
 * @returns What `openShell` takes as its path.
 */
const pathOf = (url: string): string => {
  const parsed = new URL(url);
  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
};

/**
 * Waits until the address of the page carries a share link and returns it.
 *
 * @param page - The page.
 * @returns The address.
 */
const sharedUrl = async (page: Page): Promise<string> => {
  await expect.poll(() => page.url(), { timeout: slow }).toContain('#code=v1.');
  return page.url();
};

/**
 * Waits until an element of the shell is shown.
 *
 * @param page - The page.
 * @param selector - The selector.
 */
const waitShown = (page: Page, selector: string): Promise<void> =>
  expect.poll(() => page.locator(selector).isVisible(), { timeout: slow }).toBe(true);

describe('Share and the link that opens (S01, S02, AC-09, AC-20)', () => {
  it('writes the link with Ctrl/⌘ + S, and a fresh profile shows the code and runs it only on the click (Q10)', async () => {
    const first = await openShell(browser, '/?lang=en', fresh);
    await setCode(first.page, "console.log('from a link');");
    await first.page.keyboard.press('Control+S');
    const link = await sharedUrl(first.page);
    // the save dialog of the browser is the thing that must not open, and the message tells what happened
    await waitShown(first.page, '.bars .message[data-kind^="share"]');
    await first.page.close();

    const second = await openShell(browser, pathOf(link), fresh);
    await expect.poll(() => editorText(second.page), { timeout: slow }).toContain('from a link');
    await waitShown(second.page, '.link-prompt');
    await second.page.waitForTimeout(1500);
    expect(await second.page.locator('.preview iframe').count()).toBe(0);
    expect(await second.page.locator('[data-slot="examples"] select').inputValue()).toBe('');

    await second.page.getByRole('button', { name: 'Run the code of this link' }).click();
    await expect.poll(() => consoleLines(second.page), { timeout: slow }).toEqual(['from a link']);
    expect(await second.page.locator('.link-prompt').isVisible()).toBe(false);
    expect(await second.violations()).toEqual([]);
    expect(second.errors).toEqual([]);
    await second.page.close();
  });

  it('makes the link with the button, from the code and not from the example it started as', async () => {
    const { page } = await openShell(browser, '/?lang=en&example=estimate', fresh);
    await setCode(page, 'let changed = 1;');

    await page.getByRole('button', { name: 'Share' }).click();
    const link = await sharedUrl(page);

    // the address kept the language and lost the example it no longer shows
    expect(link).toContain('?lang=en#code=');
    expect(link).not.toContain('example=');
    await page.close();
  });
});

describe('addresses that cannot be read (S05, AC-21)', () => {
  it.each([
    ['an unknown version', '#code=v2.abc'],
    ['characters of no alphabet', '#code=v1.@@@'],
    ['an empty value', '#code='],
  ])('opens the default example with a bar for %s, and keeps the address', async (_name, hash) => {
    const { page, errors } = await openShell(browser, `/?lang=en${hash}`, fresh);

    await waitShown(page, '.bars .message[data-kind="unreadable"]');
    expect(await page.locator('.bars .message[data-kind="unreadable"]').innerText()).toContain(
      'This link could not be read.',
    );
    expect(await page.locator('[data-slot="examples"] select').inputValue()).toBe('estimate');
    await expect
      .poll(() => page.frameLocator('.preview iframe').locator('#app > *').count(), {
        timeout: slow,
      })
      .toBeGreaterThan(0);
    expect(page.url()).toContain(hash);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('opens the default example for a link cut in half', async () => {
    const whole = await encode(noiseLines(40).join('\n'));
    const cut = whole.slice(0, Math.floor(whole.length / 2));
    const { page, errors } = await openShell(browser, `/?lang=en#code=${cut}`, fresh);

    await waitShown(page, '.bars .message[data-kind="unreadable"]');
    expect(await page.locator('[data-slot="examples"] select').inputValue()).toBe('estimate');
    expect(errors).toEqual([]);
    await page.close();
  });

  it('refuses a link that inflates past 1 MiB, with the same bar (AC-06)', async () => {
    const { deflateRawSync } = await import('node:zlib');
    const value = `v1.${deflateRawSync(Buffer.alloc(2 * 1024 * 1024, 97)).toString('base64url')}`;
    const { page, errors } = await openShell(browser, `/?lang=en#code=${value}`, fresh);

    await waitShown(page, '.bars .message[data-kind="unreadable"]');
    expect(await page.locator('[data-slot="examples"] select').inputValue()).toBe('estimate');
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('a link that cannot be read, pasted into the open page (S05)', () => {
  it('says that the code stays, and leaves the editor alone', async () => {
    const { page, errors } = await openShell(browser, '/?lang=en&example=estimate', fresh);
    await page.evaluate(() => {
      window.location.hash = 'code=v2.abc';
    });

    await waitShown(page, '.bars .message[data-kind="unreadable"]');
    const text = await page.locator('.bars .message[data-kind="unreadable"]').innerText();
    expect(text).toContain('The code in the editor is unchanged.');
    expect(text).not.toContain('default example');
    // the example stays chosen and no link waits for a click
    expect(await page.locator('[data-slot="examples"] select').inputValue()).toBe('estimate');
    expect(await page.locator('.link-prompt').isVisible()).toBe(false);
    expect(errors).toEqual([]);
    await page.close();
  });
});

describe('a refused clipboard and a link that is too long (S01, S03, AC-22)', () => {
  it('shows the link in a field to copy by hand when the clipboard refuses', async () => {
    const { page } = await openShell(browser, '/?lang=en', fresh);
    await page.evaluate(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error('refused')) },
      });
    });
    await setCode(page, "console.log('by hand');");

    await page.getByRole('button', { name: 'Share' }).click();

    const field = page.locator('.bars .message[data-kind="share-field"] input');
    await waitShown(page, '.bars .message[data-kind="share-field"]');
    expect(await field.inputValue()).toBe(await sharedUrl(page));
    expect(await field.evaluate((input: HTMLInputElement) => input.readOnly)).toBe(true);
    await page.close();
  });

  it('copies the link and says so when the clipboard accepts', async () => {
    const { page } = await openShell(browser, '/?lang=en', fresh);
    await page.evaluate(() => {
      const copied: string[] = [];
      Object.assign(window, { copied });
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: (text: string) => {
            copied.push(text);
            return Promise.resolve();
          },
        },
      });
    });
    await setCode(page, "console.log('copied');");

    await page.getByRole('button', { name: 'Share' }).click();

    await waitShown(page, '.bars .message[data-kind="share"]');
    const link = await sharedUrl(page);
    expect(await page.evaluate(() => (window as unknown as { copied: string[] }).copied)).toEqual([
      link,
    ]);
    await page.close();
  });

  it('refuses code whose link is over the limit, and changes nothing in the address', async () => {
    const { page } = await openShell(browser, '/?lang=en', fresh);
    // one long line: setCode types a line with one insertion
    await setCode(page, noiseLines(160).join(''));
    const address = page.url();

    await page.getByRole('button', { name: 'Share' }).click();

    await waitShown(page, '.bars .message[data-kind="share-long"]');
    expect(await page.locator('.bars .message[data-kind="share-long"]').innerText()).toContain(
      'The code is too long for a link.',
    );
    expect(page.url()).toBe(address);
    await page.close();
  });
});

describe('the draft and the first edit (S04, S06, AC-23)', () => {
  it('keeps the edits of a link across a reload, drops #code from the address, and does not run the draft', async () => {
    const context = await browser.newContext();
    const origin = await openShell(browser, '/?lang=en', fresh);
    await setCode(origin.page, "console.log('link code');");
    await origin.page.getByRole('button', { name: 'Share' }).click();
    const link = await sharedUrl(origin.page);
    await origin.page.close();

    const { page } = await openShell(context, pathOf(link), fresh);
    await expect.poll(() => editorText(page), { timeout: slow }).toContain('link code');
    await setCode(page, "console.log('edited');");
    expect(page.url()).not.toContain('code=');
    await page.waitForTimeout(800);
    await page.reload();
    await page.waitForSelector('.monaco-editor .view-lines');

    await expect
      .poll(() => editorText(page), { timeout: slow })
      .toContain("console.log('edited');");
    expect(page.url()).not.toContain('code=');
    await waitShown(page, '.link-prompt');
    expect(await page.locator('.link-prompt p').innerText()).toBe(
      'Your draft is open and has not run yet.',
    );
    await page.waitForTimeout(1500);
    expect(await page.locator('.preview iframe').count()).toBe(0);
    await page.close();
    await context.close();
  });

  it('keeps the code of a run that was never finished, and shows it without running it', async () => {
    const context = await browser.newContext();
    const frozen = inject('engine') === 'chromium';
    const code = frozen ? 'while (true) {}' : "console.log('ran before close');";
    const { page } = await openShell(context, '/?lang=en', fresh);
    await setCode(page, code);
    await press(page);
    if (frozen) {
      await waitCount(page.locator('.preview iframe'), 1);
      await page.waitForTimeout(500);
    } else {
      await expect.poll(() => consoleLines(page), { timeout: slow }).toEqual(['ran before close']);
    }
    await page.close();

    const again = await openShell(context, '/?lang=en', fresh);
    await expect.poll(() => editorText(again.page), { timeout: slow }).toContain(code);
    await waitShown(again.page, '.link-prompt');
    await again.page.waitForTimeout(1500);
    expect(await again.page.locator('.preview iframe').count()).toBe(0);
    await again.page.close();
    await context.close();
  });

  it('asks before Reset clears the draft, and puts the default example back on yes without running it', async () => {
    const context = await browser.newContext();
    const { page } = await openShell(context, '/?lang=en', fresh);
    await setCode(page, 'let mine = 1;');
    await page.waitForTimeout(800);
    const stored = (): Promise<string | null> =>
      page.evaluate((key) => localStorage.getItem(key), draftKey);
    expect(await stored()).toBe('let mine = 1;');

    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await waitShown(page, '.bars .message[data-kind="reset"]');
    expect(await stored()).toBe('let mine = 1;');
    await answer(page, 'reset', 'Keep my code');
    expect(await editorText(page)).toContain('let mine = 1;');
    expect(await stored()).toBe('let mine = 1;');

    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await answer(page, 'reset', 'Reset');
    await expect.poll(stored).toBeNull();
    expect(await page.locator('[data-slot="examples"] select').inputValue()).toBe('estimate');
    await expect.poll(() => editorText(page)).not.toContain('let mine = 1;');
    await page.waitForTimeout(1000);
    expect(await page.locator('.preview iframe').count()).toBe(0);
    await page.close();
    await context.close();
  });
});

describe('the length of a link (S03, PG13)', () => {
  it('opens a link of the longest length Share makes, from an <a> of another page, with every line of the code', async () => {
    const prefix = `${playOrigin}/?lang=en#code=`;
    let lines = 1;
    let value = await encode(`console.log('${noiseLines(1)[0]}');`);
    for (;;) {
      const more = noiseLines(lines + 1).map((line) => `console.log('${line}');`);
      const next = await encode(more.join('\n'));
      if (prefix.length + next.length > maxLinkLength) break;
      lines += 1;
      value = next;
    }
    const link = `${prefix}${value}`;
    expect(link.length).toBeLessThanOrEqual(maxLinkLength);
    expect(link.length).toBeGreaterThan(maxLinkLength - 200);

    const page = await browser.newPage();
    await page.setContent(`<a id="go" href="${link}">open</a>`);
    await page.locator('#go').click();
    await page.waitForSelector('.monaco-editor .view-lines');
    await waitShown(page, '.link-prompt');
    await page.getByRole('button', { name: 'Run the code of this link' }).click();

    await expect.poll(async () => (await consoleLines(page)).length, { timeout: slow }).toBe(lines);
    const expected = noiseLines(lines);
    expect((await consoleLines(page)).at(-1)).toBe(expected.at(-1));
    // the number is the evidence the record of the story keeps
    console.log(`link of ${link.length} characters opened with ${lines} lines`);
    await page.close();
  });
});
