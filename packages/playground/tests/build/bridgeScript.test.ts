// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { bridgeScript } from '@play/build/bridgeScript';

const source = fileURLToPath(new URL('../../src/bridge.ts', import.meta.url));

describe('bridgeScript', () => {
  it('bundles the bridge into one classic script that starts with the run of the address', async () => {
    const script = await bridgeScript(source, ['safari16.4']);
    const posted: unknown[] = [];
    const window = {
      origin: 'null',
      parent: { postMessage: (message: unknown) => posted.push(message) },
      console: {},
      addEventListener: () => undefined,
    };

    new Function('window', 'location', script)(window, { search: '?run=12' });

    expect(posted).toEqual([{ type: 'ready', run: '12' }]);
    // it stands inline in the page and may hold no end of its element
    expect(script).not.toMatch(/<\/script/i);
  });

  it('takes in what the source imports by an alias', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'ecmact-bridge-'));
    writeFileSync(join(dir, 'mark.ts'), "export const mark = 'from another module';");
    writeFileSync(join(dir, 'tsconfig.json'), '{"compilerOptions":{"paths":{"@x/*":["./*"]}}}');
    writeFileSync(
      join(dir, 'bridge.ts'),
      "import { mark } from '@x/mark';\nexport const installBridge = (win: any) => { win.mark = mark; };",
    );
    const window: { mark?: string } = {};

    const script = await bridgeScript(join(dir, 'bridge.ts'), ['safari16.4']);
    new Function('window', 'location', script)(window, { search: '' });

    expect(window.mark).toBe('from another module');
    rmSync(dir, { recursive: true });
  });
});
