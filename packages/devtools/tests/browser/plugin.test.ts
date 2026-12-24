import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { launchEngine, openPage } from '@dev-tests/browser/page';
import { installLibrary, program } from '@dev-tests/browser/setup';

let browser: Browser;

beforeAll(async () => {
  browser = await launchEngine();
});
afterAll(async () => {
  await browser?.close();
});

/**
 * Clicks the counter of a page and waits for its label.
 *
 * @param page - The page, or anything that finds in it.
 */
const counts = async (page: Pick<Page, 'getByRole'>): Promise<void> => {
  await page.getByRole('button', { name: 'count is 0' }).click();
  await page.getByRole('button', { name: 'count is 1' }).waitFor();
};

describe('the dev server of the fixture', () => {
  it('serves a page with the two tags first in head, and both scripts run', async () => {
    const answers: [string, number][] = [];
    const context = await browser.newContext();
    context.on('response', (response) => {
      const { pathname } = new URL(response.url());
      if (pathname.startsWith('/__ecmact-devtools/')) answers.push([pathname, response.status()]);
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(inject('app'));
    await counts(page);

    const tags = await page.evaluate(() =>
      [...document.head.children].slice(0, 2).map((element) => ({
        name: element.localName,
        type: element.getAttribute('type'),
        src: element.getAttribute('src'),
      })),
    );
    expect(tags).toEqual([
      { name: 'script', type: null, src: '/__ecmact-devtools/agent.js' },
      { name: 'script', type: 'module', src: '/__ecmact-devtools/ui.js' },
    ]);
    expect(answers.sort()).toEqual([
      ['/__ecmact-devtools/agent.js', 200],
      ['/__ecmact-devtools/ui.js', 200],
    ]);
    expect(errors).toEqual([]);
    await context.close();
  });

  it('keeps the app working inside a frame of another origin', async () => {
    const { page, errors } = await openPage(browser, inject('other'));
    await counts(page.frameLocator('iframe'));
    expect(errors).toEqual([]);
    await page.close();
  });

  it('serves the app with Tailwind in light DOM under another prefix', async () => {
    const { page, errors } = await openPage(browser, `${inject('app')}/tailwind.html`);
    await counts(page);
    const found = await page.evaluate(() => ({
      shadow: document.querySelector('my-app')?.shadowRoot ?? null,
      // the reset of Tailwind takes the margins of a heading away
      margin: getComputedStyle(document.querySelector('h1') as Element).marginTop,
    }));
    expect(found).toEqual({ shadow: null, margin: '0px' });
    expect(errors).toEqual([]);
    await page.close();
  });

  it('gives the app and a pre-bundled component library one copy of ECMact', async () => {
    const { page, errors } = await openPage(browser, `${inject('app')}/library.html`);
    await page.getByText('one copy').waitFor();
    await page.getByText('from the library').waitFor();
    expect(errors).toEqual([]);
    await page.close();
  });

  it('serves the app on ecmact 3.1.2', async () => {
    const own = readFileSync(program('ecmact-3-1-2', 'package.json'), 'utf8');
    expect((JSON.parse(own) as { version: string }).version).toBe('3.1.2');
    const { page, errors } = await openPage(browser, `${inject('app')}/old.html`);
    await counts(page);
    const loaded = await page.evaluate(() =>
      performance.getEntriesByType('resource').map((entry) => entry.name),
    );
    expect(loaded.some((name) => name.includes('ecmact-3-1-2'))).toBe(true);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('serves the app under a strict policy', async () => {
    const { headers } = await fetch(`${inject('app')}/strict.html`);
    expect(headers.get('content-security-policy')).toContain("require-trusted-types-for 'script'");
    const { page, errors, violations } = await openPage(browser, `${inject('app')}/strict.html`);
    await counts(page);
    expect(await violations()).toEqual([]);
    expect(errors).toEqual([]);
    await page.close();
  });
});

/**
 * Makes a library whose two builds write one file each.
 *
 * @param folder - Where.
 * @param exports - The entry of `.` in its export map.
 */
const standIn = (folder: string, exports: Record<string, unknown>): void => {
  mkdirSync(folder, { recursive: true });
  const write = (file: string, out: string): void =>
    writeFileSync(
      join(folder, file),
      `const fs = require('node:fs'); fs.mkdirSync('${out}', { recursive: true }); fs.writeFileSync('${out}/index.js', '${out}');`,
    );
  write('build.cjs', 'dist');
  write('dev.cjs', '.dev-dist');
  writeFileSync(
    join(folder, 'package.json'),
    JSON.stringify({
      name: 'ecmact',
      version: '0.0.0',
      files: ['dist'],
      scripts: { build: 'node build.cjs', 'build:dev': 'node dev.cjs' },
      exports: { '.': exports },
    }),
  );
};

describe('the installed library of the fixture', () => {
  const work = mkdtempSync(join(tmpdir(), 'ecmact-devtools-stand-in-'));
  const shared = { types: './dist/index.d.ts', import: './dist/index.js' };

  afterAll(() => {
    rmSync(work, { recursive: true, force: true });
  });

  /**
   * Installs a stand-in library and reads what the fixture would get.
   *
   * @param name - The folder of the case.
   * @param exports - The entry of `.` in its export map.
   * @returns The installed entry and a reader of its files.
   */
  const install = (name: string, exports: Record<string, unknown>) => {
    const target = join(work, name, 'installed');
    standIn(join(work, name, 'root'), exports);
    installLibrary(join(work, name, 'root'), target);
    const read = (file: string): string => readFileSync(join(target, file), 'utf8');
    const entry = (JSON.parse(read('package.json')) as { exports: { '.': object } }).exports['.'];
    return { entry, read };
  };

  it('gets the development files and the condition while the root has none', () => {
    const { entry, read } = install('without', shared);
    expect(Object.keys(entry)).toEqual(['types', 'development', 'import']);
    expect(entry).toMatchObject({ development: { import: './dist/dev/index.js' } });
    expect(read('dist/dev/index.js')).toBe('.dev-dist');
  });

  it('is left as it is once the root has the condition', () => {
    const own = { types: shared.types, development: './dist/own.js', import: shared.import };
    const { entry } = install('with', own);
    expect(entry).toEqual(own);
  });
});
