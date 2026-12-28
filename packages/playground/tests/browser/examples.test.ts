import type { Browser, Locator } from 'playwright';
import { encode } from '@play/share';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  answer,
  consoleLines,
  editorText,
  isMac,
  launchEngine,
  openPage,
  playOrigin,
  openShell,
  press,
  setCode,
  slow,
  waitText,
} from '@play-tests/browser/shell';

let browser: Browser;

/**
 * Waits until a locator matches at least one element.
 *
 * @param locator - The elements.
 */
const waitSome = (locator: Locator): Promise<void> =>
  expect.poll(() => locator.count(), { timeout: slow }).toBeGreaterThan(0);

beforeAll(async () => {
  browser = await launchEngine();
});

afterAll(() => browser.close());

describe('the example of the site (X01 to X04, AC-11, AC-12, AC-24, AC-25, AC-26)', () => {
  it('shows ?example=estimate as a running demo, and runs the changed code on the key (AC-11, AC-12)', async () => {
    const { page, errors, violations } = await openShell(browser, '/?lang=en&example=estimate');
    const frame = page.frameLocator('.preview iframe');

    await waitSome(frame.getByRole('button', { name: 'Add an hour', exact: true }));
    expect(await page.locator('[data-slot="examples"] select').inputValue()).toBe('estimate');
    // Monaco's find widget selects the match wherever it is, even below the visible lines
    await page.locator('.view-lines').click();
    await page.keyboard.press((await isMac(page)) ? 'Meta+F' : 'Control+F');
    await page.keyboard.insertText('Add an hour');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.insertText('s');
    await press(page);
    await waitSome(frame.getByRole('button', { name: 'Add an hours', exact: true }));
    expect(await violations()).toEqual([]);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('runs in a real frame: a node in #app and no error (AC-24)', async () => {
    // a first visit: no draft, so no code of the person's is in the way of the example
    const { page, errors } = await openShell(browser, '/?lang=en', null);
    const frame = page.frameLocator('.preview iframe');

    await waitSome(frame.locator('#app > *'));
    await page.waitForTimeout(300);
    expect(await page.locator('.console .lines li[data-level="error"]').count()).toBe(0);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('gives the browser error for storage in the preview (AC-18)', async () => {
    const { page } = await openShell(browser, '/?lang=en&example=estimate');
    const frame = page.frameLocator('.preview iframe');

    await waitSome(frame.locator('#app > *'));
    await page.locator('.view-lines').click();
    await page.keyboard.press((await isMac(page)) ? 'Meta+ArrowDown' : 'Control+End');
    await page.keyboard.press('Enter');
    await page.keyboard.insertText("localStorage.setItem('a', '1');");
    await press(page);

    await expect
      .poll(async () => (await consoleLines(page)).some((line) => /^SecurityError/.test(line)), {
        timeout: slow,
      })
      .toBe(true);
    await page.close();
  });

  it('titles the menu in the language of the shell: one entry in its group (AC-25)', async () => {
    const english = await openShell(browser, '/?lang=en');
    const select = english.page.locator('[data-slot="examples"] select');

    expect(
      await select
        .locator('optgroup')
        .evaluateAll((all) => all.map((g) => (g as HTMLOptGroupElement).label)),
    ).toEqual(['Start']);
    expect(await select.locator('optgroup option').count()).toBe(1);
    expect(await select.locator('option[value="estimate"]').innerText()).toBe('Estimate');
    await english.page.close();

    const russian = await openPage(browser, `${playOrigin}/?lang=ru`);
    await russian.page.waitForSelector('[data-slot="examples"] select');
    const menu = russian.page.locator('[data-slot="examples"] select');
    expect(await menu.locator('optgroup').first().getAttribute('label')).toBe('Начало');
    expect(await menu.locator('option[value="estimate"]').innerText()).toBe('Оценка');
    expect(await menu.locator('optgroup option').count()).toBe(1);
    await russian.page.close();
  });

  it('tells the id of a removed example, an unknown one and a hostile one as text (AC-26, AC-05)', async () => {
    const old = await openShell(browser, '/?lang=en&example=counter');
    await waitText(old.page.locator('.notice'), 'There is no example counter');
    await old.page.close();

    const unknown = await openShell(browser, '/?lang=en&example=nope');
    await waitText(unknown.page.locator('.notice'), 'There is no example nope');
    // no example, so the draft opens, and a draft waits for its click (PG13)
    expect(await unknown.page.locator('.preview iframe').count()).toBe(0);
    await unknown.page.close();

    const hostile = await openShell(
      browser,
      '/?lang=en&example=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E',
    );
    await waitText(
      hostile.page.locator('.notice'),
      'There is no example <img src=x onerror=alert(1)>',
    );
    expect(await hostile.page.locator('.notice img').count()).toBe(0);
    expect(await hostile.violations()).toEqual([]);
    expect(hostile.errors).toEqual([]);
    await hostile.page.close();
  });
});

describe('the notice on a narrow screen (X03)', () => {
  it('stays visible when the toolbar is folded', async () => {
    const { page } = await openShell(browser, '/?lang=en&example=nope');
    await page.setViewportSize({ width: 375, height: 700 });
    expect(await page.locator('[data-slot="examples"] select').isVisible()).toBe(false);
    expect(await page.locator('.notice').isVisible()).toBe(true);
    await page.close();
  });
});

describe('the narrow layout: Run switches to the Result tab (US2.1, owner item)', () => {
  it('moves to the Result tab on the key, on Run and on an example', async () => {
    const { page } = await openShell(browser);
    await page.setViewportSize({ width: 600, height: 800 });
    const code = page.locator('#code-tab');
    const result = page.locator('#result-tab');
    expect(await code.getAttribute('aria-selected')).toBe('true');

    await setCode(page, "console.log('shown');");
    await press(page);
    await expect.poll(() => result.getAttribute('aria-selected')).toBe('true');
    expect(await page.locator('#result').isVisible()).toBe(true);
    await expect.poll(() => consoleLines(page), { timeout: slow }).toEqual(['shown']);

    await code.click();
    expect(await page.locator('#result').isVisible()).toBe(false);
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await expect.poll(() => result.getAttribute('aria-selected')).toBe('true');

    // the typed code is the person's, so the choice asks first (D213) and the tab stays until the answer
    await code.click();
    await page.locator('[data-slot="examples"] select').selectOption('estimate');
    await page
      .locator('.bars .message[data-kind="replace"]')
      .getByRole('button', { name: 'Replace' })
      .click();
    await expect.poll(() => result.getAttribute('aria-selected')).toBe('true');
    await waitSome(page.frameLocator('.preview iframe').locator('#app > *'));
    await page.close();
  });
});

describe('code that opening an example would lose (D213)', () => {
  it('asks before it replaces the code of the person, keeps it on no, replaces it on yes', async () => {
    // the draft opens, and the menu shows no example
    const { page } = await openShell(browser);
    const select = page.locator('[data-slot="examples"] select');
    await setCode(page, "console.log('mine');");

    await select.selectOption('estimate');
    await expect
      .poll(() => page.locator('.bars .message[data-kind="replace"]').isVisible())
      .toBe(true);
    await expect.poll(() => editorText(page)).toContain("console.log('mine');");
    await answer(page, 'replace', 'Keep my code');
    await expect.poll(() => editorText(page)).toContain("console.log('mine');");
    expect(await select.inputValue()).toBe('');

    await select.selectOption('estimate');
    await answer(page, 'replace', 'Replace');
    await expect.poll(() => select.inputValue()).toBe('estimate');
    await expect.poll(() => editorText(page)).not.toContain("console.log('mine');");
    await waitSome(page.frameLocator('.preview iframe').locator('#app > *'));
    await page.close();
  });

  it('puts the example back with Reset, which is the way to choose the same example again', async () => {
    const { page } = await openShell(browser, '/?lang=en&example=estimate');
    const select = page.locator('[data-slot="examples"] select');
    await waitSome(page.frameLocator('.preview iframe').locator('#app > *'));
    const original = await editorText(page);
    await setCode(page, "console.log('mine');");

    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await answer(page, 'reset', 'Reset');

    await expect.poll(() => editorText(page)).not.toContain("console.log('mine');");
    expect(await select.inputValue()).toBe('estimate');
    expect((await editorText(page)).slice(0, 40)).toBe(original.slice(0, 40));
    expect(await page.locator('.preview iframe').count()).toBe(0);
    await page.close();
  });
});

describe('the focus when the Code tab is hidden (US4.1 finding 11)', () => {
  it('goes to the Result tab after Replace, not to the page', async () => {
    const { page } = await openShell(browser);
    await page.setViewportSize({ width: 600, height: 800 });
    await setCode(page, "console.log('mine');");
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.locator('[data-slot="examples"] select').selectOption('estimate');

    await page
      .locator('.bars .message[data-kind="replace"]')
      .getByRole('button', { name: 'Replace' })
      .click();

    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('result-tab');
    await page.close();
  });
});

describe('the focus after the prompt of a link (US4.1 review)', () => {
  it('goes to the Result tab when Enter runs the code of a link on a narrow screen', async () => {
    const { page } = await openShell(
      browser,
      `/?lang=en#code=${await encode("console.log('linked');")}`,
      null,
    );
    await page.setViewportSize({ width: 600, height: 800 });
    await page.locator('#result-tab').click();
    await page.locator('.link-prompt button').focus();

    await page.keyboard.press('Enter');

    await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('result-tab');
    await page.close();
  });
});

describe('the label of the preview (US4.1 finding 12, R8)', () => {
  it('shows "Preview" above the frame, on a wide and on a narrow screen', async () => {
    const { page } = await openShell(browser);
    const label = page.locator('#result .label');
    /**
     * Tells whether the label is drawn above the frame.
     *
     * @returns Whether it is.
     */
    const above = async (): Promise<boolean> => {
      const [text, frame] = await Promise.all([
        label.boundingBox(),
        page.locator('.preview').boundingBox(),
      ]);
      return text !== null && frame !== null && text.y + text.height <= frame.y + 1;
    };

    expect(await label.innerText()).toBe('Preview');
    expect(await above()).toBe(true);
    await page.setViewportSize({ width: 600, height: 800 });
    await page.locator('#result-tab').click();
    expect(await above()).toBe(true);
    await page.close();
  });
});
