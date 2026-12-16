import { afterEach, describe, expect, it, vi } from 'vitest';
import { each, em, show, signal, tags } from '@em';

afterEach(() => {
  document.body.replaceChildren();
});

/** A user, for the tests of the getter. */
interface User {
  /** The name. */
  name: string;
}

const html = (element: Element) => element.innerHTML.replaceAll('<!---->', '');

describe('show', () => {
  it('shows the fallback, then the content, and calls render once (AC-01)', () => {
    const user = signal<User | null>(null);
    const render = vi.fn((current: () => User) => tags.p(() => current().name));
    const host = tags.div(show(user, render, () => tags.p('nobody')));
    expect(html(host)).toBe('<p>nobody</p>');
    user.value = { name: 'Ann' };
    expect(html(host)).toBe('<p>Ann</p>');
    expect(render).toHaveBeenCalledTimes(1);
  });

  it('keeps the node when the value changes to another truthy one (AC-02)', () => {
    const user = signal<User | null>({ name: 'Ann' });
    const render = vi.fn((current: () => User) => tags.p(() => current().name));
    const host = tags.div(show(user, render));
    const paragraph = host.querySelector('p');
    user.value = { name: 'Bob' };
    expect(host.querySelector('p')).toBe(paragraph);
    expect(paragraph?.textContent).toBe('Bob');
    expect(render).toHaveBeenCalledTimes(1);
  });

  it('builds new nodes after the condition went falsy and stops the removed bindings (AC-03)', () => {
    const user = signal<User | null>({ name: 'Ann' });
    const inner = signal(0);
    let reads = 0;
    const render = vi.fn((current: () => User) =>
      tags.p(() => {
        reads++;
        return `${current().name}${inner.value}`;
      }),
    );
    const host = tags.div(show(user, render, () => tags.p('nobody')));
    const first = host.querySelector('p');
    user.value = null;
    expect(html(host)).toBe('<p>nobody</p>');
    const before = reads;
    inner.value = 1;
    expect(reads).toBe(before);
    user.value = { name: 'Bob' };
    expect(render).toHaveBeenCalledTimes(2);
    expect(host.querySelector('p')).not.toBe(first);
    expect(html(host)).toBe('<p>Bob1</p>');
  });

  it('renders nothing without a fallback and with a falsy start, for 0 and the empty string too (AC-04)', () => {
    const count = signal<number>(0);
    const host = tags.div(
      'before',
      show(count, () => tags.b('on')),
      'after',
    );
    expect(html(host)).toBe('beforeafter');
    count.value = 2;
    expect(html(host)).toBe('before<b>on</b>after');
    count.value = 0;
    expect(html(host)).toBe('beforeafter');
    const text = signal('');
    const other = tags.div(show(text, () => tags.i('x')));
    expect(html(other)).toBe('');
    text.value = 'a';
    expect(html(other)).toBe('<i>x</i>');
  });

  it('works inside each and takes a function as the condition (AC-04)', () => {
    const flags = signal([true, false]);
    const list = tags.div(
      each(
        flags,
        (flag, index) =>
          tags.span(
            show(
              () => flag,
              () => tags.b(`on${index}`),
              () => 'off',
            ),
          ),
        { by: (_flag, index) => index },
      ),
    );
    expect(list.textContent).toBe('on0off');
  });

  it('gives the last truthy value to the getter after the condition turned falsy (AC-05)', () => {
    const user = signal<User | null>({ name: 'Ann' });
    let getter!: () => User;
    tags.div(
      show(user, (current) => {
        getter = current;
        return tags.p(() => current().name);
      }),
    );
    user.value = null;
    expect(getter()).toEqual({ name: 'Ann' });
    expect(getter().name).toBe('Ann');
  });

  it('does not call render again for a signal read in its body or in a mounted hook (AC-09)', () => {
    const when = signal(true);
    const body = signal(0);
    const hook = signal(0);
    const render = vi.fn(() => {
      void body.value;
      return em.ShowCard({ mounted: () => void hook.value });
    });
    document.body.append(tags.div(show(when, render)));
    expect(render).toHaveBeenCalledTimes(1);
    body.value = 1;
    hook.value = 1;
    expect(render).toHaveBeenCalledTimes(1);
    when.value = false;
    when.value = true;
    expect(render).toHaveBeenCalledTimes(2);
    hook.value = 2;
    body.value = 2;
    expect(render).toHaveBeenCalledTimes(2);
  });

  it('is not run again by the hooks of a fallback or of a removed component (AC-09)', () => {
    const when = signal(true);
    const hook = signal(0);
    const fallback = vi.fn(() => em.ShowCard({ mounted: () => void hook.value }));
    const render = vi.fn(() => em.ShowCard({ unmounted: () => void hook.value }));
    document.body.append(tags.div(show(when, render, fallback)));
    when.value = false;
    hook.value = 1;
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it('stops with its parent and resumes with it, keeping the same nodes (PAC-11)', async () => {
    const when = signal<string | null>('a');
    const render = vi.fn((current: () => string) => tags.p(() => current()));
    const host = em.ShowHost(show(when, render));
    document.body.append(host);
    const paragraph = host.shadowRoot?.querySelector('p');
    host.remove();
    await Promise.resolve();
    when.value = null;
    when.value = 'b';
    expect(render).toHaveBeenCalledTimes(1);
    expect(paragraph?.textContent).toBe('a');
    document.body.append(host);
    expect(render).toHaveBeenCalledTimes(1);
    expect(host.shadowRoot?.querySelector('p')).toBe(paragraph);
    expect(paragraph?.textContent).toBe('b');
    when.value = 'c';
    expect(paragraph?.textContent).toBe('c');
  });

  it('shows the fallback after it comes back with a falsy value (PAC-11)', async () => {
    const when = signal<string | null>('a');
    const host = em.ShowHost(
      show(
        when,
        (current) => tags.p(() => current()),
        () => tags.u('none'),
      ),
    );
    document.body.append(host);
    host.remove();
    await Promise.resolve();
    when.value = null;
    document.body.append(host);
    expect(host.shadowRoot?.innerHTML.replaceAll('<!---->', '')).toBe('<u>none</u>');
  });

  it('does not run again for what a mounted hook reads, in the condition too (W07)', () => {
    const when = signal(false);
    const hook = signal(0);
    let runs = 0;
    const host = tags.div(
      show(
        () => {
          runs++;
          return when.value;
        },
        () => em.ShowCard({ mounted: () => void hook.value }),
      ),
    );
    document.body.append(host);
    when.value = true;
    const before = runs;
    hook.value = 1;
    expect(runs).toBe(before);
  });

  it('surfaces errors like a reactive child function does in 3.1: from the build, then from the write (W08)', () => {
    const when = signal(false);
    const boom = new Error('child');
    const early = () =>
      tags.div(() => {
        throw boom;
      });
    expect(early).toThrow(boom);
    const host = tags.div(() => {
      if (when.value) throw boom;
      return 'fine';
    });
    expect(() => (when.value = true)).toThrow(boom);
    expect(host.textContent).toBe('fine');
  });

  it('surfaces an error of render, as a reactive child function does (W08)', () => {
    const when = signal(false);
    const boom = new Error('render');
    const host = tags.div(
      show(when, () => {
        throw boom;
      }),
    );
    expect(() => (when.value = true)).toThrow(boom);
    expect(html(host)).toBe('');
    const early = () =>
      show(signal(true), () => {
        throw boom;
      });
    expect(early).toThrow(boom);
  });

  it('surfaces an error of the fallback, as a reactive child function does (W08)', () => {
    const when = signal(true);
    const boom = new Error('fallback');
    tags.div(
      show(
        when,
        () => tags.b('x'),
        () => {
          throw boom;
        },
      ),
    );
    expect(() => (when.value = false)).toThrow(boom);
  });

  it('refuses wrong calls at compile time (AC-07)', () => {
    const user = signal<User | null>(null);
    // @ts-expect-error -- a value that is not reactive is not a condition
    show(true, () => tags.p('x'));
    show(user, (current) => {
      // @ts-expect-error -- the getter has no null
      const none: null = current();
      const typed: User = current();
      return tags.p(String(none) + typed.name);
    });
    const flag = signal<boolean>(false);
    show(flag, (current) => {
      const value: true = current();
      return tags.p(String(value));
    });
    const zero = signal<0 | 1 | 2>(0);
    show(zero, (current) => {
      // @ts-expect-error -- 0 is falsy and excluded
      const none: 0 = current();
      const some: 1 | 2 = current();
      return tags.p(String(none + some));
    });
    expect(true).toBe(true);
  });
});
