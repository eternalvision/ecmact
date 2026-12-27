import { readdirSync, readFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { launchEngine, openPage } from '@dev-tests/browser/page';
import { environment, program, serveFixture, type Served } from '@dev-tests/browser/setup';

/** The lowest Vite of the peer range. */
const vite = program('vite-8-3-7', 'bin/vite.js');
const env = { FIXTURE_CACHE: 'node_modules/.vite-8-3-7' };

let browser: Browser;
let server: Served;

beforeAll(async () => {
  server = await serveFixture(inject('fixture'), 'dev', { vite, env });
  browser = await launchEngine();
});
afterAll(async () => {
  await browser?.close();
  await server?.stop();
});

describe('Vite 8.3.7', () => {
  it('is the version of the alias', () => {
    const own = readFileSync(program('vite-8-3-7', 'package.json'), 'utf8');
    expect((JSON.parse(own) as { version: string }).version).toBe('8.3.7');
  });

  it('serves the fixture with both scripts', async () => {
    expect(server.origin).not.toBe(inject('app'));
    const { page, errors } = await openPage(browser, server.origin);
    await page.getByRole('button', { name: 'count is 0' }).click();
    await page.getByRole('button', { name: 'count is 1' }).waitFor();
    const sources = await page.evaluate(() =>
      [...document.head.querySelectorAll('script[src^="/__ecmact-devtools/"]')].map((script) =>
        script.getAttribute('src'),
      ),
    );
    expect(sources).toEqual(['/__ecmact-devtools/agent.js', '/__ecmact-devtools/ui.js']);
    expect(errors).toEqual([]);
    await page.close();
  });

  it('builds the fixture without a trace of the tools', () => {
    // under `dist`, which the dev server of the run does not watch
    const out = join(inject('fixture'), 'dist', 'floor');
    execFileSync(process.execPath, [vite, 'build', '--outDir', out], {
      cwd: inject('fixture'),
      env: environment(env),
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    const files = readdirSync(out, { recursive: true, encoding: 'utf8' })
      .map((file) => join(out, file))
      .filter((file) => statSync(file).isFile());
    expect(files.length).toBeGreaterThan(5);
    const traces = files.filter((file) =>
      /ecmact-devtools|__ECMACT_DEVTOOLS__|__em_mark__/.test(readFileSync(file, 'utf8')),
    );
    expect(traces).toEqual([]);
  });
});
