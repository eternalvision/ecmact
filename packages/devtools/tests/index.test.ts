import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { expect, it, vi } from 'vitest';
import * as entry from '@dev/index';
import { createPlugin } from '@dev/plugin/plugin';

vi.mock('@dev/plugin/plugin', () => ({ createPlugin: vi.fn((): Plugin => ({ name: 'x' })) }));

it('exports the plugin alone, which takes its files from beside itself', () => {
  expect(Object.keys(entry)).toEqual(['devtools']);
  expect(entry.devtools({ shortcut: false }).name).toBe('x');
  expect(createPlugin).toHaveBeenCalledWith(resolve('src'), { shortcut: false });
});
