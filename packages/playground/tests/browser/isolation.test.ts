import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inlineScriptHashes } from '@play/build/preview';
import { launchEngine, openPage, otherOrigin, playOrigin } from '@play-tests/browser/shell';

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
    await expect.poll(violations).toHaveLength(1);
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

describe('the preview runs nothing for a stranger (AC-02)', () => {
  it.each(['/preview', '/preview.html'])('at the top level of %s', async (path) => {
    const { page, errors } = await openPage(browser, `${playOrigin}${path}?run=1`);

    // at the top level the page is its own parent
    await page.evaluate((message) => window.postMessage(message, '*'), marking);
    await page.waitForTimeout(1000);

    expect(await page.title()).toBe('ECMact preview');
    expect(errors).toEqual([]);
    await page.close();
  });

  it('in a frame of another origin that posts a run', async () => {
    const page = await browser.newPage();

    await page.goto(`${otherOrigin}/frame`);
    await page.waitForTimeout(1500);

    expect(await page.evaluate('received')).toEqual([]);
    await page.close();
  });
});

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
    addEventListener('message', (event) => {
      if (event.source !== frame.contentWindow) return;
      received.push(event.data);
      if ((event.data as { type: string }).type === 'ready')
        frame.contentWindow?.postMessage({ type: 'run', run: '1', js: code }, '*');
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

    await expect.poll(async () => (await posted(page)).length).toBe(10);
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
      .poll(async () => (await posted(page)).at(-1))
      .toMatchObject({
        type: 'error',
        text: 'Error: top 1',
        line: 3,
      });
    await page.close();
  });

  it('says that the runtime is missing and runs nothing (P11)', async () => {
    const { page } = await openPage(browser, `${playOrigin}/`);
    await page.route('**/runtime/*/index.js', (route) =>
      route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } }),
    );

    await frameRun(page, "console.log('ran')");

    await expect.poll(async () => (await posted(page)).length).toBe(2);
    expect((await posted(page)).map((message) => message.type)).toEqual([
      'ready',
      'runtime-missing',
    ]);
    await page.close();
  });
});
