import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inlineScriptHashes } from '@play/build/preview';
import { draftKey } from '@play/draft';
import {
  consoleLines,
  launchEngine,
  openPage,
  openShell,
  otherOrigin,
  playOrigin,
  press,
  setCode,
  slow,
} from '@play-tests/browser/shell';

/** The key of the switch "Run as I type" in the `localStorage` of the shell (US1.3); `src/run.ts` needs Monaco and is not imported. */
const runAsITypeKey = 'ecmact-play:run-as-i-type';

let browser: Browser;

beforeAll(async () => {
  browser = await launchEngine();
});

afterAll(() => browser.close());

describe('the built playground on its local server', () => {
  it('runs the script of the shell under the policy of the shell', async () => {
    const { page, violations, errors } = await openPage(browser, `${playOrigin}/`);

    await page.waitForSelector('body[data-ready="true"]', { state: 'attached' });

    expect(await violations()).toEqual([]);
    expect(errors).toEqual([]);
    await page.close();
  });

  it.each(['/preview', '/preview.html'])(
    'serves %s opaque, with a runtime that its importmap names',
    async (path) => {
      const { page, violations, errors } = await openPage(browser, `${playOrigin}${path}`);

      expect(new URL(page.url()).pathname).toBe('/preview');
      expect(await page.evaluate(() => self.origin)).toBe('null');
      // a string, so that the test runner does not rewrite the import
      expect(await page.evaluate("import('ecmact').then((library) => typeof library.mount)")).toBe(
        'function',
      );
      expect(await violations()).toEqual([]);
      expect(errors).toEqual([]);
      await page.close();
    },
  );

  it('loads no script of the playground but the runtime into the preview (H04)', async () => {
    const { page, violations } = await openPage(browser, `${playOrigin}/preview`);
    const script = (await page.evaluate(
      `document.querySelector('script[type="importmap"]').textContent`,
    )) as string;
    const shell = await (await fetch(`${playOrigin}/`)).text();
    const other = /src="([^"]+\.js)"/.exec(shell)?.[1];

    expect(script).toContain('/runtime/');
    expect(other).toBeDefined();
    expect(await page.evaluate(`import('${other}').then(() => 'ran', () => 'refused')`)).toBe(
      'refused',
    );
    await expect.poll(violations, { timeout: slow }).toHaveLength(1);
    await page.close();
  });

  it('answers /preview.html with a 307, as Cloudflare does', async () => {
    const response = await fetch(`${playOrigin}/preview.html`, { redirect: 'manual' });

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('/preview');
  });

  it('allows each inline script of the served preview by its hash and no other (H03)', async () => {
    const response = await fetch(`${playOrigin}/preview`);
    const hashes = inlineScriptHashes(await response.text());
    const policy = response.headers.get('content-security-policy') ?? '';

    expect(hashes).toHaveLength(2);
    expect(policy.match(/'sha256-[^']+'/g)).toEqual(hashes);
  });
});

/** A run that leaves a mark in its own page and posts one to whoever framed it. */
const marking = {
  type: 'run',
  run: '1',
  js: "document.title = 'marker'; parent.postMessage('marker', '*');",
};

/** A message of the frame as the shell receives it. */
interface Posted {
  /** The kind of the message. */
  type: string;
  /** The text of a console or error message. */
  text?: string;
  /** The method of the console. */
  level?: string;
  /** The line in the module of the run. */
  line?: number;
}

/**
 * Frames the preview in the shell as the shell will (H05), runs a module in it and collects what it posts.
 *
 * @param page - A page of the shell.
 * @param js - The module to run.
 */
const frameRun = (page: Page, js: string): Promise<void> =>
  page.evaluate((code) => {
    const received: unknown[] = [];
    Object.assign(window, { received });
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts allow-forms');
    let sent = false;
    addEventListener('message', (event) => {
      if (event.source !== frame.contentWindow) return;
      received.push(event.data);
      // the bridge takes one run a document; the shell sends one a frame (D199)
      if (!sent && (event.data as { type?: string }).type === 'ready') {
        sent = true;
        frame.contentWindow?.postMessage({ type: 'run', run: '1', js: code }, '*');
      }
    });
    frame.src = '/preview?run=1';
    document.body.append(frame);
  }, js);

/**
 * Reads what the frame of `frameRun` has posted.
 *
 * @param page - The page of the shell.
 * @returns The messages.
 */
const posted = (page: Page): Promise<Posted[]> =>
  page.evaluate(() => (window as unknown as { received: Posted[] }).received);

describe('the bridge in the frame of the shell (H06, H07, P04)', () => {
  it('runs the code and reports its console, its errors and the blocked dialogs', async () => {
    const { page, violations } = await openPage(browser, `${playOrigin}/`);

    await frameRun(
      page,
      [
        "import { mount } from 'ecmact';",
        'console.log({ mount: typeof mount });',
        "alert('x'); window.open('https://example.com');",
        "console.log(confirm('x'), prompt('x'));",
        "console.error('plain');",
        "setTimeout(() => { throw new Error('later'); });",
        "void Promise.reject(new Error('rejected'));",
      ].join('\n'),
    );

    await expect.poll(async () => (await posted(page)).length, { timeout: slow }).toBe(10);
    const messages = await posted(page);
    expect(messages).toEqual(
      expect.arrayContaining([
        { type: 'ready', run: '1' },
        { type: 'console', run: '1', level: 'log', text: '{"mount":"function"}' },
        expect.objectContaining({ text: '`alert` is not available in the playground' }),
        expect.objectContaining({ text: '`open` is not available in the playground' }),
        expect.objectContaining({ text: 'false null' }),
        expect.objectContaining({ level: 'error', text: 'plain', line: 5 }),
        expect.objectContaining({ type: 'error', text: 'Error: later', line: 6 }),
        expect.objectContaining({ type: 'error', text: 'Error: rejected', line: 7 }),
      ]),
    );
    expect(await violations()).toEqual([]);
    expect(page.context().pages()).toHaveLength(1);
    await page.close();
  });

  it('reports a throw at the top level of the run with its line', async () => {
    const { page } = await openPage(browser, `${playOrigin}/`);

    await frameRun(page, "const a = 1;\n\nthrow new Error('top ' + a);");

    await expect
      .poll(async () => (await posted(page)).at(-1), { timeout: slow })
      .toMatchObject({
        type: 'error',
        text: 'Error: top 1',
        line: 3,
      });
    await page.close();
  });

  it('does not run a run again that reloads its frame', async () => {
    const { page } = await openPage(browser, `${playOrigin}/`);

    await frameRun(page, "console.log('ran'); location.href = '/preview?run=1';");

    // the reloaded page says that it is ready, and is sent nothing
    await expect.poll(async () => (await posted(page)).length, { timeout: slow }).toBe(3);
    await page.waitForTimeout(500);
    expect((await posted(page)).map((message) => message.type)).toEqual([
      'ready',
      'console',
      'ready',
    ]);
    await page.close();
  });

  it('says that the runtime is missing and runs nothing (P11)', async () => {
    const { page } = await openPage(browser, `${playOrigin}/`);
    await page.route('**/runtime/*/index.js', (route) =>
      route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } }),
    );

    await frameRun(page, "console.log('ran')");

    await expect.poll(async () => (await posted(page)).length, { timeout: slow }).toBe(2);
    expect((await posted(page)).map((message) => message.type)).toEqual([
      'ready',
      'runtime-missing',
    ]);
    await page.close();
  });
});

/**
 * Waits until a frame of the shell has run the same module, so that a stranger has had the time a run takes and a
 * silence of its own page means a refusal and not a slow load.
 */
const controlRun = async (): Promise<void> => {
  const { page } = await openPage(browser, `${playOrigin}/`);
  await frameRun(page, marking.js);
  await expect.poll(async () => await posted(page), { timeout: slow }).toContain('marker');
  await page.close();
};

describe('the preview runs nothing for a stranger (AC-02)', () => {
  it.each(['/preview', '/preview.html'])('at the top level of %s', async (path) => {
    const { page, errors } = await openPage(browser, `${playOrigin}${path}?run=1`);

    // the run id is there, so what refuses the message is that the page is not framed
    expect(new URL(page.url()).search).toBe('?run=1');
    // at the top level the page is its own parent
    await page.evaluate((message) => window.postMessage(message, '*'), marking);
    await controlRun();

    expect(await page.title()).toBe('ECMact preview');
    expect(errors).toEqual([]);
    await page.close();
  });

  it('in a frame of another origin that posts a run', async () => {
    const page = await browser.newPage();

    await page.goto(`${otherOrigin}/frame`);
    await controlRun();

    expect(await page.evaluate('received')).toEqual([]);
    await page.close();
  });
});

describe('a run in the shell (AC-01, AC-04, AC-05)', () => {
  it('blocks storage, the parent, the top window and cookies and leaves the shell storage alone (AC-01)', async () => {
    const { page } = await openShell(browser);
    await page.evaluate((key) => localStorage.setItem(key, '1'), runAsITypeKey);
    const address = page.url();

    await setCode(
      page,
      [
        "const report = (name: string, probe: () => unknown): void => { try { console.log(name + ': ' + String(probe())); } catch (error) { console.log(name + ' threw ' + (error as Error).name); } };",
        "report('storage', () => localStorage.length);",
        "report('parent', () => parent.document);",
        "report('cookie', () => (document.cookie === '' ? 'empty' : 'readable'));",
        "report('top', () => { top!.location.href = 'https://example.com'; return 'no throw'; });",
      ].join('\n'),
    );
    await press(page);

    await expect.poll(async () => (await consoleLines(page)).length, { timeout: slow }).toBe(4);
    // the run wrote the draft of the shell before it started, and nothing of the frame is in the storage
    const after = await page.evaluate(() => JSON.stringify({ ...localStorage }));
    const lines = await consoleLines(page);
    expect(lines[0]).toBe('storage threw SecurityError');
    expect(lines[1]).toBe('parent threw SecurityError');
    // a sandboxed document throws on a cookie, and WebKit reads it empty (2.2)
    expect(lines[2]).toMatch(/^cookie(: empty| threw SecurityError)$/);
    // the sandbox has no `allow-top-navigation`: the call throws in the three engines, and the shell stays put
    expect(lines[3]).toBe('top threw SecurityError');
    await page.waitForTimeout(1500);
    expect(page.url()).toBe(address);
    expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).toBe(after);
    expect(Object.keys(JSON.parse(after) as object).sort()).toEqual([draftKey, runAsITypeKey]);
    await page.close();
  });

  it('leaves the draft alone when the run tries to write it (AC-01)', async () => {
    const { page } = await openShell(browser);
    const code = [
      "try { localStorage.setItem('ecmact-play:draft', 'hacked'); } catch (error) { console.log((error as Error).name); }",
      "console.log('done');",
    ].join('\n');

    await setCode(page, code);
    await press(page);

    await expect
      .poll(() => consoleLines(page), { timeout: slow })
      .toEqual(['SecurityError', 'done']);
    await page.waitForTimeout(1000);
    expect(await page.evaluate((key) => localStorage.getItem(key), draftKey)).toBe(code);
    await page.close();
  });

  it('shows the warning of a blocked dialog and opens nothing (AC-04)', async () => {
    const { page } = await openShell(browser);
    const dialogs: string[] = [];
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.message());
      void dialog.dismiss();
    });

    await setCode(page, "alert('x');\nwindow.open('https://example.com');");
    await press(page);

    await expect
      .poll(() => consoleLines(page), { timeout: slow })
      .toEqual([
        '`alert` is not available in the playground',
        '`open` is not available in the playground',
      ]);
    await page.waitForTimeout(500);
    expect(dialogs).toEqual([]);
    expect(page.context().pages()).toHaveLength(1);
    await page.close();
  });

  it('shows markup of a message, of an error and of the address as text (AC-05)', async () => {
    const { page } = await openShell(browser);
    const dialogs: string[] = [];
    page.on('dialog', (dialog) => {
      dialogs.push(dialog.message());
      void dialog.dismiss();
    });

    await setCode(
      page,
      "console.log('<img src=x onerror=alert(1)>');\nthrow new Error('<img src=x onerror=alert(1)>');",
    );
    await press(page);

    await expect
      .poll(() => consoleLines(page), { timeout: slow })
      .toEqual(['<img src=x onerror=alert(1)>', 'Error: <img src=x onerror=alert(1)> (line 2)']);
    expect(await page.locator('body img').count()).toBe(0);
    await page.close();

    // `?example` is read since US2.1: an unknown id comes back in a notice, as text and never as markup
    const second = await openShell(
      browser,
      `/?lang=en&example=${encodeURIComponent('<img src=x onerror=alert(1)>')}`,
    );
    second.page.on('dialog', (dialog) => {
      dialogs.push(dialog.message());
      void dialog.dismiss();
    });
    await second.page.waitForTimeout(500);
    expect(await second.page.locator('.notice').innerText()).toBe(
      'There is no example <img src=x onerror=alert(1)>',
    );
    expect(await second.page.locator('body img').count()).toBe(0);
    expect(dialogs).toEqual([]);
    await second.page.close();
  });
});
