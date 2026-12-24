/// <reference types="vite/client" />
import { describe, expect, it, vi } from 'vitest';
import * as flagOn from '@em/devtools/flagOn';
import { silentComputed, silentSignal } from '@em/signals/signals';
import packageJson from '@em-package';

// No `vi.mock` in this file: PC-01 needs every module of a graph to be evaluated anew, and a mock would be kept.
const modules = import.meta.glob('/src/**/*.ts');

describe('the switched flag', () => {
  it('says that the copy is a development one and names the version of the package', () => {
    expect(flagOn.dev).toBe(true);
    expect(flagOn.version).toBe(packageJson.version);
  });

  it('hands out the silent pair as its own', () => {
    expect(flagOn.ownSignal).toBe(silentSignal);
    expect(flagOn.ownComputed).toBe(silentComputed);
  });

  // PC-01: the flag and the signals module import each other in a circle, so every module must load as the first one.
  // Under `dom-dev` the alias supplies the switched flag; a real engine keeps the evaluated modules.
  it.each(Object.keys(modules))('loads %s as the first module of a graph', async (path) => {
    vi.resetModules();
    await expect(modules[path]!()).resolves.toBeDefined();
    const { ownSignal, ownComputed } = await import('@em/devtools/flag');
    expect(ownComputed(() => ownSignal(1).value).value).toBe(1);
  });
});
