import { expect, it } from 'vitest';
import type { ViteDevServer } from 'vite';
import { readFrame } from '@dev/plugin/frame';

it('answers no address yet', async () => {
  const url = new URL('http://localhost/__ecmact-devtools/frame?url=/src/a.ts');
  await expect(readFrame({} as ViteDevServer, url)).resolves.toBeUndefined();
});
