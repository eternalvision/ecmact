import { afterEach, describe, expect, it, vi } from 'vitest';
import { signal, tags } from '@em';
import { slot } from '@em/render/slot';

afterEach(() => {
  document.body.replaceChildren();
});

const html = (element: Element) => element.innerHTML.replaceAll('<!---->', '');

describe('slot', () => {
  it('builds a branch once while its id stays and swaps when the id changes', () => {
    const value = signal(1);
    const build = vi.fn(() => tags.b('x'));
    const host = tags.div(
      slot(value, (current) => ({ id: current > 0, build: current > 0 ? build : undefined })),
    );
    value.value = 2;
    expect(build).toHaveBeenCalledTimes(1);
    expect(html(host)).toBe('<b>x</b>');
    value.value = -1;
    expect(html(host)).toBe('');
    value.value = 3;
    expect(build).toHaveBeenCalledTimes(2);
  });

  it('reads a function and calls the picker and the builder untracked', () => {
    const outer = signal(0);
    const inner = signal(0);
    const pick = vi.fn(() => {
      void inner.value;
      return {
        id: 'a',
        build: () => {
          void inner.value;
          return 'text';
        },
      };
    });
    const host = tags.div(slot(() => outer.value, pick));
    inner.value = 1;
    outer.value = 1;
    expect(pick).toHaveBeenCalledTimes(2);
    inner.value = 2;
    expect(pick).toHaveBeenCalledTimes(2);
    expect(host.textContent).toBe('text');
  });

  it('builds again after an error, because the failed branch was not kept', () => {
    const value = signal(0);
    let fail = true;
    const host = tags.div(
      slot(value, (current) => ({
        id: current > 0,
        build: () => {
          if (current === 0) return 'off';
          if (fail) throw new Error('no');
          return 'ok';
        },
      })),
    );
    expect(host.textContent).toBe('off');
    expect(() => (value.value = 1)).toThrow('no');
    expect(host.textContent).toBe('off');
    fail = false;
    value.value = 2;
    expect(host.textContent).toBe('ok');
  });
});
