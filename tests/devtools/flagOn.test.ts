/// <reference types="vite/client" />
import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import * as flagOn from '@em/devtools/flagOn';
import { silentComputed, silentSignal } from '@em/signals/signals';
import type { DevtoolsCopy } from '@em/types/devtools';
import { tick } from '@tests/helpers';
import packageJson from '@em-package';

// No `vi.mock` in this file: PC-01 needs every module of a graph to be evaluated anew, and a mock would be kept.
const modules = import.meta.glob('/src/**/*.ts');

/** Whether the run is the one where the alias supplies the switched flag, so a fresh graph is a development copy. */
const developmentCopy = inject('copy') === 'development';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('the switched flag', () => {
  it('says that the copy is a development one and names the version of the package', () => {
    expect(flagOn.dev).toBe(true);
    expect(flagOn.version).toBe(packageJson.version);
  });

  it('hands out `warn` of the library', async () => {
    const { warn } = await import('@em/utils/warn');
    expect(flagOn.ownWarn).toBe(warn);
  });

  it('hands out the silent pair as its own', () => {
    expect(flagOn.ownSignal).toBe(silentSignal);
    expect(flagOn.ownComputed).toBe(silentComputed);
  });

  // PC-01: the flag, the signals module and the hook import each other in a circle, so every module must load as the
  // first one, and its copy must attach. Under `dom-dev` the alias supplies the switched flag; a real engine keeps the
  // evaluated modules.
  it.each(Object.keys(modules))('loads %s as the first module of a graph', async (path) => {
    vi.resetModules();
    const versions: string[] = [];
    vi.stubGlobal('__ECMACT_DEVTOOLS__', {
      protocol: 1,
      attach: (copy: DevtoolsCopy) => void versions.push(copy.version),
    });
    await expect(modules[path]!()).resolves.toBeDefined();
    const { ownSignal, ownComputed } = await import('@em/devtools/flag');
    expect(ownComputed(() => ownSignal(1).value).value).toBe(1);
    // a production copy loaded from the source attaches to nothing
    expect(versions).toEqual(developmentCopy ? [packageJson.version] : []);
  });
});

// A failed `attach` is reported while the circle is still being evaluated, so `warn` has to be there by then.
describe.runIf(developmentCopy)('a tool that throws while the graph is loaded', () => {
  it.each(['/src/devtools/flagOn.ts', '/src/devtools/hook.ts', '/src/signals/signals.ts'])(
    'leaves %s loading and says so',
    async (path) => {
      vi.resetModules();
      const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.stubGlobal('__ECMACT_DEVTOOLS__', {
        protocol: 1,
        attach: () => {
          throw new Error('broken tool');
        },
      });
      await expect(modules[path]!()).resolves.toBeDefined();
      expect(log).toHaveBeenCalledTimes(1);
      log.mockRestore();
    },
  );
});

// AC-62: only a development copy tells a tool anything, and only the alias gives a whole one.
describe.runIf(developmentCopy)('a copy with a tool attached', () => {
  it('reports `signal` only for the signals that the application created', async () => {
    vi.resetModules();
    const told: object[] = [];
    vi.stubGlobal('__ECMACT_DEVTOOLS__', {
      protocol: 1,
      attach: () => ({ signal: (source: object) => void told.push(source) }),
    });
    const em = await import('@em');

    const visible = em.signal(true);
    const items = em.signal([1, 2]);
    const Box = em.styled.div<{ $tone: string }>`
      color: ${({ $tone }) => $tone};
    `;
    const router = em.createRouter({
      history: 'memory',
      routes: [{ path: '/', view: () => em.tags.p('home') }],
    });
    const store = em.createStore({ count: 0 });
    const data = em.resource(() => 1);
    em.defineWidget('ac-widget', ({ props }) => em.tags.p(() => props.label), {
      attributes: { label: 'x' },
    });
    em.mount(
      document.body,
      em.tags.div(
        em.show(visible, () => 'shown'),
        em.virtualList(items, (item) => em.tags.div(String(item)), { rowHeight: 10 }),
        em.ThemeProvider({ theme: { tone: 'red' } }, Box({ $tone: 'red' }, 'box')),
        router.outlet(),
        em.tags.span(() => store.count),
        em.tags.span(() => data.data),
        document.createElement('ac-widget'),
      ),
    );
    await tick();

    expect(told).toHaveLength(2);
    expect(told[0]).toBe(visible);
    expect(told[1]).toBe(items);
  });
});
