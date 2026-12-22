import { afterEach, describe, expect, inject, it, vi } from 'vitest';
import { em, signal, tags } from '@em';
import { resetScopedRegistry } from '@em/core/registry';
import { mount } from '@em/utils/mount';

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
