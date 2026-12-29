import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

/** What the tool of the tests was told. */
interface Told {
  /** The versions of the copies that attached. */
  copies: string[];
  /** How many signals. */
  signals: number;
  /** The tags of the components the copies reported. */
  components: string[];
  /** The messages of the errors the copies reported. */
  errors: string[];
}

/** The agent's channel, as far as a test reads it. */
interface Hooked {
  ecmactOverlay: {
    connect(
      receive: (message: {
        type: string;
        versions?: string[];
        entries?: { message: string; count: number }[];
      }) => void,
    ): void;
  };
}

declare global {
  interface Window {
    fixtureTool: Told;
  }
}

/**
 * Puts a tool on the global before the agent comes, as a second tool of 7.1 would be.
 *
 * @param page - The page, before it is loaded.
 */
const watchCopies = (page: Page) =>
  page.addInitScript(() => {
    const told = {
      copies: [] as string[],
      signals: 0,
      components: [] as string[],
      errors: [] as string[],
    };
    Object.assign(window, {
      fixtureTool: told,
      __ECMACT_DEVTOOLS__: {
        protocol: 1,
        attach: (copy: { version: string }) => {
          told.copies.push(copy.version);
          return {
            signal: () => void told.signals++,
            component: (element: Element) => void told.components.push(element.localName),
            error: (error: Error) => void told.errors.push(error.message),
          };
        },
      },
    });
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
    const frame = page.frames().find((other) => other.url().startsWith(inject('app')))!;
    // AC-13: no indicator and no hook inside a frame
    expect(
      await frame.evaluate(() => [
        '__ECMACT_DEVTOOLS__' in window,
        document.querySelector('ecmact-devtools-overlay'),
      ]),
    ).toEqual([false, null]);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('puts the indicator on the page (AC-10)', async () => {
    const { page, errors } = await openPage(browser, `${inject('app')}/library.html`);
    await page.getByRole('button', { name: 'ECMact dev tools' }).waitFor();
    expect(errors).toEqual([]);
    await page.close();
  });

  it('draws the same indicator under `configure` with Tailwind, and tells it nothing (AC-16)', async () => {
    const look = async (path: string) => {
      const page = await browser.newPage();
      await watchCopies(page);
      await page.goto(`${inject('app')}${path}`);
      await page.locator('button.fab').waitFor();
      await page.getByRole('button', { name: 'count is 0' }).waitFor();
      const styles = await page.locator('button.fab').evaluate((button) =>
        [button, button.querySelector('svg')!].map((element) => {
          const style = getComputedStyle(element);
          return [...style]
            .filter((name) => !name.startsWith('--'))
            .sort()
            .map((name) => `${name}: ${style.getPropertyValue(name)}`);
        }),
      );
      const { copies, signals } = await page.evaluate(() => window.fixtureTool);
      await page.close();
      return { styles, copies, signals };
    };
    const plain = await look('/');
    const themed = await look('/tailwind.html');
    expect(themed.styles).toEqual(plain.styles);
    // one copy is the app's: the overlay's own is a production copy and attaches nowhere
    expect(themed.copies).toHaveLength(1);
    // the app has one signal, `count`: none of the overlay's own is told
    expect([plain.signals, themed.signals]).toEqual([1, 1]);
  });

  it('shows the indicator and counts errors with ecmact 3.1.2 (AC-17)', async () => {
    const { page, errors } = await openPage(browser, `${inject('app')}/old.html`);
    await counts(page);
    await page.evaluate(() =>
      setTimeout(() => {
        throw new Error('old library');
      }),
    );
    await page.getByRole('button', { name: 'ECMact dev tools, 1 error' }).waitFor();
    expect(errors).toEqual(['old library']);
    await page.close();
  });

  it('gives a tool that was there first and the agent the records of a development copy (AC-65)', async () => {
    const page = await browser.newPage();
    await watchCopies(page);
    await page.goto(`${inject('app')}/errors.html`);
    await page.getByRole('button', { name: 'press me' }).click();
    await page.getByRole('button', { name: 'ECMact dev tools, 1 error' }).waitFor();
    const first = await page.evaluate(() => window.fixtureTool);
    expect(first.copies).toHaveLength(1);
    // `pressed` and the one component of the app, none of the overlay's own
    expect(first.signals).toBe(1);
    expect(first.components).toEqual(['em-broken']);
    expect(first.errors).toEqual(['the listener broke']);
    const [version] = await page.evaluate(
      () =>
        new Promise<string[]>((resolve) => {
          const agent = (window as unknown as { __ECMACT_DEVTOOLS__: Hooked }).__ECMACT_DEVTOOLS__;
          agent.ecmactOverlay.connect((message) => {
            if (message.type === 'copies') resolve(message.versions!);
          });
        }),
    );
    expect([version]).toEqual(first.copies);
    const [entry] = await page.evaluate(
      () =>
        new Promise<{ message: string; count: number }[]>((resolve) => {
          const agent = (window as unknown as { __ECMACT_DEVTOOLS__: Hooked }).__ECMACT_DEVTOOLS__;
          agent.ecmactOverlay.connect((message) => {
            if (message.type === 'errors') resolve(message.entries!);
          });
        }),
    );
    expect(entry).toMatchObject({ message: 'the listener broke', count: 1 });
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

  it('opens the panel under a strict policy, with no other origin asked (AC-18)', async () => {
    const { page, errors, violations } = await openPage(browser, `${inject('app')}/strict.html`);
    const origins = new Set<string>();
    page.on('request', (request) => origins.add(new URL(request.url()).origin));
    // the load of the page with its two scripts is part of the session
    await page.reload();
    await page.locator('button.fab').click();
    const panel = page.getByRole('region', { name: 'ECMact dev tools' });
    for (const tab of ['Signals', 'Errors', 'Components']) {
      await panel.getByRole('tab', { name: tab }).click();
    }
    await panel.getByRole('button', { name: 'Light' }).click();
    // the fonts come from the dev server, which the policy allows
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            [...document.fonts].filter(
              (face) => face.family.includes('ecmact-devtools') && face.status === 'loaded',
            ).length,
        ),
      )
      .toBe(2);
    expect([...origins]).toEqual([inject('app')]);
    expect(await violations()).toEqual([]);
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
  const write = (file: string, name: string): void =>
    writeFileSync(
      join(folder, file),
      `const fs = require('node:fs'); const out = process.env.ECMACT_OUT + '/${name}'; fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + '/index.js', '${name}');`,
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
    // the root is only read
    expect(readdirSync(join(work, name, 'root')).sort()).toEqual([
      'build.cjs',
      'dev.cjs',
      'package.json',
    ]);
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
