import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { em, signal, tags } from '@em';
import { resetScopedRegistry } from '@em/core/registry';
import { mount } from '@em/utils/mount';
import type { DevtoolsCopy } from '@em/types/devtools';

afterEach(() => {
  vi.unstubAllGlobals();
  resetScopedRegistry();
  document.body.replaceChildren();
});

/**
 * Plays the first copy of the library: it owns the name in the page registry with a class of its own, which
 * knows nothing of the symbols of the copy under test. A registry cannot forget a name, so every test takes its own.
 */
const defineInFirstCopy = (tag: string) => {
  class FirstCopyElement extends HTMLElement {}
  customElements.define(tag, FirstCopyElement);
  return FirstCopyElement;
};

/** Whether this engine makes scoped custom element registries. The WebKit of Playwright on Linux does not. */
const hasScopedRegistries = (() => {
  try {
    return new globalThis.CustomElementRegistry() instanceof globalThis.CustomElementRegistry;
  } catch {
    return false;
  }
})();

it('has scoped registries in the engines that the documentation names', () => {
  if (['chromium', 'firefox'].includes(inject('engine') as string))
    expect(hasScopedRegistries).toBe(true);
});

describe.runIf(hasScopedRegistries)(
  'a component name that another copy of the library already owns',
  () => {
    it('renders in a scoped registry, next to the element of the first copy', () => {
      const First = defineInFirstCopy('copy-card');
      const second = em.CopyCard({}, tags.p('second'));
      mount(document.body, second);
      expect(second).not.toBeInstanceOf(First);
      expect(second.localName).toBe('copy-card');
      expect(second.shadowRoot!.querySelector('p')!.textContent).toBe('second');
      expect(document.createElement('copy-card')).toBeInstanceOf(First);
    });

    it('defines the name in the scoped registry once, however often the component is made', () => {
      defineInFirstCopy('copy-once');
      const a = em.CopyOnce({}, 'a');
      const b = em.CopyOnce({}, 'b');
      expect(a.constructor).toBe(b.constructor);
      expect(a.shadowRoot!.textContent).toBe('a');
      expect(b.shadowRoot!.textContent).toBe('b');
    });

    it('runs the hooks and follows signals as a component of the first kind does', () => {
      defineInFirstCopy('copy-live');
      const text = signal('one');
      const log: string[] = [];
      const live = em.CopyLive(
        { mounted: () => void log.push('mounted'), unmounted: () => void log.push('unmounted') },
        tags.span(() => text.value),
      );
      mount(document.body, live);
      expect(log).toEqual(['mounted']);
      text.value = 'two';
      expect(live.shadowRoot!.textContent).toBe('two');
      live.remove();
      expect(log).toEqual(['mounted', 'unmounted']);
    });

    it('keeps a field working in a form', () => {
      defineInFirstCopy('copy-field');
      const field = em.CopyField({ field: true, name: 'email' }, tags.input({ value: 'a@b.c' }));
      const form = tags.form(field);
      mount(document.body, form);
      expect(new FormData(form).get('email')).toBe('a@b.c');
    });

    it('puts a component of the second copy inside a component of the second copy', () => {
      defineInFirstCopy('copy-outer');
      defineInFirstCopy('copy-inner');
      const outer = em.CopyOuter({}, em.CopyInner({}, 'deep'));
      mount(document.body, outer);
      expect(outer.shadowRoot!.querySelector('copy-inner')!.shadowRoot!.textContent).toBe('deep');
    });
  },
);

describe('a component name that another copy owns, in a browser without scoped registries', () => {
  it.runIf(!hasScopedRegistries)(
    'throws that error in the engine itself, where it has none',
    () => {
      defineInFirstCopy('copy-native');
      expect(() => em.CopyNative({}, 'x')).toThrow(
        'ecmact: the element name "copy-native" is already defined by another copy of ecmact or by other code on this page',
      );
    },
  );

  it('throws an error that names the tag and the cause where the registry class is missing', () => {
    defineInFirstCopy('copy-plain');
    vi.stubGlobal('CustomElementRegistry', undefined);
    expect(() => em.CopyPlain({}, 'x')).toThrow(
      'ecmact: the element name "copy-plain" is already defined by another copy of ecmact or by other code on this page',
    );
  });

  it('throws the same error where the registry class has a constructor that throws', () => {
    defineInFirstCopy('copy-illegal');
    vi.stubGlobal(
      'CustomElementRegistry',
      vi.fn(function () {
        throw new TypeError('Illegal constructor');
      }),
    );
    expect(() => em.CopyIllegal({}, 'x')).toThrow(
      'ecmact: the element name "copy-illegal" is already defined by another copy of ecmact or by other code on this page',
    );
  });
});

/**
 * Further copies of the library on this page (AC-09), three of them entered from another side of the import circle of the
 * flag, the signals module and the hook, so that the engine runs that circle. The query makes each a graph of its own.
 */
const further = {
  signals: import.meta.glob<typeof import('@em/signals/signals')>('/src/signals/signals.ts', {
    query: '?ecmact-copy=signals',
  }),
  hook: import.meta.glob('/src/devtools/hook.ts', { query: '?ecmact-copy=hook' }),
  hookSignals: import.meta.glob<typeof import('@em/signals/signals')>('/src/signals/signals.ts', {
    query: '?ecmact-copy=hook',
  }),
  flag: import.meta.glob<typeof import('@em/devtools/flagOn')>('/src/devtools/flagOn.ts', {
    query: '?ecmact-copy=flag',
  }),
  flagSignals: import.meta.glob<typeof import('@em/signals/signals')>('/src/signals/signals.ts', {
    query: '?ecmact-copy=flag',
  }),
  whole: import.meta.glob<typeof import('@em')>('/src/index.ts', { query: '?ecmact-copy=whole' }),
};

/** Loads the one module of a glob. */
const load = <T>(glob: Record<string, () => Promise<T>>) => Object.values(glob)[0]!();

it('lets every development copy of the page attach, each with its own tap', async () => {
  const heard: { copy: DevtoolsCopy; signals: object[]; changes: object[] }[] = [];
  vi.stubGlobal('__ECMACT_DEVTOOLS__', {
    protocol: 1,
    attach: (copy: DevtoolsCopy) => {
      const own = { copy, signals: [] as object[], changes: [] as object[] };
      heard.push(own);
      return {
        signal: (source: object) => void own.signals.push(source),
        change: (source: object) => void own.changes.push(source),
      };
    },
  });

  const first = await load(further.signals);
  await load(further.hook);
  const second = await load(further.hookSignals);
  await load(further.flag);
  const third = await load(further.flagSignals);
  const fourth = await load(further.whole);

  expect(heard).toHaveLength(4);
  const copies = [first, second, third, fourth];
  const made = copies.map((library) => library.signal(0));
  made.forEach((source) => (source.value = 1));
  heard.forEach((tool, index) => {
    expect(tool.copy.version).toMatch(/^\d+\.\d+\.\d+/);
    expect(tool.signals).toEqual([made[index]]);
    expect(tool.changes).toEqual([made[index]]);
  });
});
