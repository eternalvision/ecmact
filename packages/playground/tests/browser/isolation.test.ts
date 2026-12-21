import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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

  it('has another origin to attack it from', async () => {
    const response = await fetch(`${otherOrigin}/`);

    expect(response.status).toBe(200);
  });
});
