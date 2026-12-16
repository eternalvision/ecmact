import { afterEach, describe, expect, it, vi } from 'vitest';
import { em, match, signal, tags } from '@em';

afterEach(() => {
  document.body.replaceChildren();
});

const html = (element: Element) => element.innerHTML.replaceAll('<!---->', '');

type Status = 'idle' | 'loading' | 'ready';

describe('match', () => {
  it('shows the case of the current value and swaps on a change (AC-06)', () => {
    const status = signal<Status>('idle');
    const idle = vi.fn(() => tags.i('idle'));
    const loading = vi.fn(() => tags.i('loading'));
    const ready = vi.fn(() => tags.i('ready'));
    const host = tags.div(match(status, { idle, loading, ready }));
    expect(html(host)).toBe('<i>idle</i>');
    status.value = 'loading';
    expect(html(host)).toBe('<i>loading</i>');
    status.value = 'loading';
    expect(loading).toHaveBeenCalledTimes(1);
    status.value = 'ready';
    expect(html(host)).toBe('<i>ready</i>');
    status.value = 'idle';
    expect(idle).toHaveBeenCalledTimes(2);
    expect(ready).toHaveBeenCalledTimes(1);
  });

  it('takes a function as the value and a number as the key (AC-06)', () => {
    const step = signal(1);
    const host = tags.div(
      match(() => step.value, {
        1: () => tags.b('one'),
        2: () => tags.b('two'),
      }),
    );
    expect(html(host)).toBe('<b>one</b>');
    step.value = 2;
    expect(html(host)).toBe('<b>two</b>');
  });

  it('shows the fallback for a value without a case, and nothing without one (AC-08)', () => {
    const key = signal<string>('a');
    const fallback = vi.fn(() => tags.u('other'));
    const host = tags.div(match(key, { a: () => tags.b('a') }, fallback));
    expect(html(host)).toBe('<b>a</b>');
    key.value = 'x';
    expect(html(host)).toBe('<u>other</u>');
    key.value = 'y';
    expect(fallback).toHaveBeenCalledTimes(1);
    expect(html(host)).toBe('<u>other</u>');
    key.value = 'a';
    key.value = 'z';
    expect(fallback).toHaveBeenCalledTimes(2);
    const bare = signal<string>('x');
    const empty = tags.div(match(bare, { a: () => tags.b('a') }));
    expect(html(empty)).toBe('');
    bare.value = 'a';
    expect(html(empty)).toBe('<b>a</b>');
    bare.value = 'q';
    expect(html(empty)).toBe('');
  });

  it('does not treat a key of Object.prototype as a case (AC-08)', () => {
    const key = signal<string>('toString');
    const host = tags.div(match(key, { a: () => tags.b('a') }, () => tags.u('fallback')));
    expect(html(host)).toBe('<u>fallback</u>');
    const bare = tags.div(match(key, {}));
    expect(html(bare)).toBe('');
  });

  it('does not call a case again for a signal read in its body or in a mounted hook (AC-09)', () => {
    const key = signal<'a' | 'b'>('a');
    const body = signal(0);
    const hook = signal(0);
    const a = vi.fn(() => {
      void body.value;
      return em.MatchCard({ mounted: () => void hook.value });
    });
    document.body.append(tags.div(match(key, { a, b: () => tags.p('b') })));
    body.value = 1;
    hook.value = 1;
    expect(a).toHaveBeenCalledTimes(1);
    key.value = 'b';
    key.value = 'a';
    hook.value = 2;
    body.value = 2;
    expect(a).toHaveBeenCalledTimes(2);
  });

  it('stops with its parent and resumes with it, keeping the same nodes (PAC-11)', async () => {
    const key = signal<'a' | 'b'>('a');
    const text = signal('x');
    const a = vi.fn(() => tags.p(() => text.value));
    const host = em.MatchHost(match(key, { a, b: () => tags.i('b') }));
    document.body.append(host);
    const paragraph = host.shadowRoot?.querySelector('p');
    host.remove();
    await Promise.resolve();
    key.value = 'b';
    key.value = 'a';
    text.value = 'y';
    expect(a).toHaveBeenCalledTimes(1);
    expect(paragraph?.textContent).toBe('x');
    document.body.append(host);
    expect(a).toHaveBeenCalledTimes(1);
    expect(host.shadowRoot?.querySelector('p')).toBe(paragraph);
    expect(paragraph?.textContent).toBe('y');
  });

  it('shows the case of the new key after it comes back (PAC-11)', async () => {
    const key = signal<'a' | 'b'>('a');
    const host = em.MatchHost(match(key, { a: () => tags.p('a'), b: () => tags.i('b') }));
    document.body.append(host);
    host.remove();
    await Promise.resolve();
    key.value = 'b';
    document.body.append(host);
    expect(host.shadowRoot?.innerHTML.replaceAll('<!---->', '')).toBe('<i>b</i>');
  });

  it('treats an own case whose value is undefined as no case', () => {
    const key = signal<string>('a');
    const cases: { a?: () => Node; b: () => Node } = { a: undefined, b: () => tags.b('b') };
    const host = tags.div(match(key, cases, () => tags.u('other')));
    expect(html(host)).toBe('<u>other</u>');
    key.value = 'b';
    expect(html(host)).toBe('<b>b</b>');
  });

  it('surfaces an error of a case and of a fallback, as a reactive child function does (W08)', () => {
    const key = signal<string>('a');
    const boom = new Error('case');
    tags.div(
      match(
        key,
        {
          a: () => tags.b('a'),
          b: () => {
            throw boom;
          },
        },
        () => {
          throw new Error('fallback');
        },
      ),
    );
    expect(() => (key.value = 'b')).toThrow(boom);
    expect(() => (key.value = 'c')).toThrow('fallback');
    const early = () =>
      match(signal('a'), {
        a: () => {
          throw boom;
        },
      });
    expect(early).toThrow(boom);
  });

  it('refuses wrong calls at compile time (AC-07)', () => {
    const status = signal<Status>('idle');
    // @ts-expect-error -- the case ready is missing and there is no fallback
    match(status, { idle: () => 'a', loading: () => 'b' });
    // @ts-expect-error -- an unknown key
    match(status, { idle: () => 'a', loading: () => 'b', ready: () => 'c', other: () => 'd' });
    // @ts-expect-error -- a value that is not a string or a number
    match(signal(true), { true: () => 'a' });
    // @ts-expect-error -- a value that is not reactive
    match('idle', { idle: () => 'a' });
    const partial = match(status, { idle: () => 'a' }, () => 'other');
    const numbers = match(signal<1 | 2>(1), { 1: () => 'a', 2: () => 'b' });
    expect([partial, numbers]).toHaveLength(2);
  });
});
