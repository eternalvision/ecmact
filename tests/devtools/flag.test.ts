/// <reference types="vite/client" />
import { describe, expect, inject, it } from 'vitest';
import * as flag from '@em/devtools/flag';
import { computed, signal } from '@em/signals/signals';

// Under the project `dom-dev` the alias turns `@em/devtools/flag` into the switched module, so the production one is
// taken by its path, which no alias matches.
const production = (
  import.meta.glob('/src/devtools/flag.ts', { eager: true }) as Record<
    string,
    typeof import('@em/devtools/flag')
  >
)['/src/devtools/flag.ts']!;

describe('the flag', () => {
  it('says that the copy is a production one and hands out the public pair', () => {
    expect(production.dev).toBe(false);
    expect(production.version).toBe('');
    expect(production.ownSignal).toBe(signal);
    expect(production.ownComputed).toBe(computed);
    expect(production.ownWarn('nothing to say')).toBeUndefined();
  });

  // AC-07: without this, a setup file that no longer attaches would leave `dom-dev` green with no tap at all
  it.runIf(inject('copy') === 'development')(
    'runs with the tool of the setup file attached',
    () => {
      const tool = (globalThis as unknown as { __ECMACT_DEVTOOLS__: Record<string, number> })
        .__ECMACT_DEVTOOLS__;
      const before = tool.told!;
      signal(0);
      expect(tool.attached).toBe(1);
      expect(tool.told).toBe(before + 1);
    },
  );

  // AC-07: without this, a broken alias would turn `dom-dev` into a second production run that stays green
  it('is the development one in the project that says so', () => {
    expect(flag.dev).toBe(inject('copy') === 'development');
    expect(flag.ownSignal(1).value).toBe(1);
  });
});
