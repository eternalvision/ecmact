import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineWhatsNew, newCount, readUpdates } from '@site/widgets/whatsNew';
import { requestLimitMs } from '@site/widgets/net';
import { mountWidget, stubFetch } from '@tests/widgets/helpers';
import { NearObserver, settle, stubNear } from '@tests/widgets/network';

defineWhatsNew();

const list = [
  { id: 'd', title: 'Fourth' },
  { id: 'c', title: 'Third' },
  { id: 'b', title: 'Second' },
  { id: 'a', title: 'First' },
];
const items = JSON.stringify(list);

/** Each test takes keys of its own: the mark of a key lives for the view of the page. */
let keys = 0;
const nextKey = () => `k${++keys}`;

/** A storage that holds what it is given. */
const memory = () => {
  const values = new Map<string, string>();
  return {
    values,
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => void values.set(key, value)),
  };
};

let storage = memory();

beforeEach(() => {
  vi.useFakeTimers();
  stubNear();
  NearObserver.near = true;
  storage = memory();
  vi.stubGlobal('localStorage', storage);
});

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.lang = '';
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const dot = (root: ShadowRoot) => root.querySelector('.dot')!;
const headline = (root: ShadowRoot) => root.querySelector('.headline')?.textContent;
const titles = (root: ShadowRoot) =>
  [...root.querySelectorAll('.list li [aria-hidden]')].map((node) => node.textContent);
const mark = (root: ShadowRoot) => root.querySelector<HTMLButtonElement>('.mark')!;
const label = (root: ShadowRoot) => root.querySelector('.label')?.textContent;
const spoken = (root: ShadowRoot) => root.querySelector('[role="status"]')?.textContent;
const hidden = (root: ShadowRoot) => root.querySelector('.body > .c-vh:not([role])')?.textContent;

/** Mounts the widget and collects the `read` events. */
const mounted = async (attributes: Record<string, string> = {}) => {
  const read: unknown[] = [];
  const widget = await mountWidget('whats-new', attributes, {
    read: (event) => read.push(event.detail),
  });
  return { ...widget, read };
};

describe('the readers', () => {
  it('reads at most twenty items of the shape, and another shape as none', () => {
    expect(readUpdates(list)).toEqual(list);
    expect(readUpdates([])).toEqual([]);
    expect(readUpdates([{ id: 'a', title: 'A' }, null, 7, { id: 1, title: 'B' }])).toEqual([
      { id: 'a', title: 'A' },
    ]);
    expect(readUpdates([{ id: ' ', title: 'A' }, { id: 'a', title: ' ' }, {}])).toBeUndefined();
    [{}, 7, 'x', null, undefined].forEach((raw) => expect(readUpdates(raw)).toBeUndefined());
    const many = Array.from({ length: 2000 }, (_, i) => ({ id: `${i}`, title: `t${i}` }));
    expect(readUpdates(many)).toHaveLength(20);
  });

  it('counts the items above the stored one, and all of them for no or an unknown id (B11)', () => {
    expect(newCount(list, 'd')).toBe(0);
    expect(newCount(list, 'b')).toBe(2);
    expect(newCount(list, 'zz')).toBe(4);
    expect(newCount(list, undefined)).toBe(4);
  });
});

describe('the card', () => {
  it('shows the template of the board, with the sample said to a screen reader only', async () => {
    const { root, text } = await mounted();
    expect(label(root)).toBe('WHATS-NEW');
    expect(dot(root).textContent).toBe('3');
    expect(dot(root).className).toBe('dot on');
    expect(dot(root).getAttribute('aria-hidden')).toBe('true');
    expect(headline(root)).toBe('3 updates since your last visit');
    expect(titles(root)).toEqual([
      '›\u00a0Dark theme for the docs',
      '›\u00a0Paste a whole code at once',
      '›\u00a0Faster first paint',
    ]);
    expect(mark(root).textContent).toBe('MARK AS READ');
    expect(mark(root).title).toBe('MARK AS READ');
    expect(hidden(root)).toBe('Sample data');
    expect(text()).not.toContain('This data');
    expect(spoken(root)).toBe('');
  });

  it('marks the sample read without an event and without a storage', async () => {
    const { root, read } = await mounted({ 'storage-key': nextKey() });
    mark(root).click();
    await vi.advanceTimersByTimeAsync(0);
    expect(dot(root).textContent).toBe('0');
    expect(dot(root).className).toBe('dot');
    expect(headline(root)).toBe('You are up to date');
    expect(spoken(root)).toBe('You are up to date');
    expect(mark(root).getAttribute('aria-disabled')).toBe('true');
    expect(read).toEqual([]);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('shows the newest three, counts them all, marks them read and stores one value', async () => {
    const key = nextKey();
    const { root, read } = await mounted({ items, 'storage-key': key });
    expect(dot(root).textContent).toBe('4');
    expect(titles(root)).toEqual(['›\u00a0Fourth', '›\u00a0Third', '›\u00a0Second']);
    expect(hidden(root)).toBe('');
    mark(root).click();
    mark(root).click();
    expect(read).toEqual([{ id: 'd' }]);
    expect([...storage.values]).toEqual([[`ecmact-whats-new:${key}`, 'd']]);
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });

  it('counts the items above the stored id when it is mounted', async () => {
    const key = nextKey();
    storage.values.set(`ecmact-whats-new:${key}`, 'b');
    const { root } = await mounted({ items, 'storage-key': key });
    expect(dot(root).textContent).toBe('2');
  });

  it('stores nothing without a key, and holds the mark for the view', async () => {
    const { root, read } = await mounted({ items });
    mark(root).click();
    expect(dot(root).textContent).toBe('0');
    expect(read).toEqual([{ id: 'd' }]);
    expect(storage.getItem).not.toHaveBeenCalled();
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('shares the mark between instances of one key, and not between keys', async () => {
    const key = nextKey();
    const one = await mounted({ items, 'storage-key': key });
    const two = await mounted({ items, 'storage-key': key });
    const other = await mounted({ items, 'storage-key': nextKey() });
    mark(one.root).click();
    await vi.advanceTimersByTimeAsync(0);
    expect([dot(one.root), dot(two.root), dot(other.root)].map((node) => node.textContent)).toEqual(
      ['0', '0', '4'],
    );
    two.element.setAttribute('storage-key', nextKey());
    await vi.advanceTimersByTimeAsync(0);
    expect(dot(two.root).textContent).toBe('4');
  });

  it('works for the visit on a storage that is blocked, and says nothing', async () => {
    const error = vi.spyOn(console, 'error');
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
      setItem: () => {
        throw new DOMException('full', 'QuotaExceededError');
      },
    });
    const key = nextKey();
    const { root, read } = await mounted({ items, 'storage-key': key });
    expect(dot(root).textContent).toBe('4');
    mark(root).click();
    expect(dot(root).textContent).toBe('0');
    expect(read).toEqual([{ id: 'd' }]);
    const again = await mounted({ items, 'storage-key': key });
    expect(dot(again.root).textContent).toBe('0');
    expect(error).not.toHaveBeenCalled();
  });

  it('works where the storage cannot even be named', async () => {
    vi.unstubAllGlobals();
    stubNear();
    NearObserver.near = true;
    const getter = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    const { root } = await mounted({ items, 'storage-key': nextKey() });
    mark(root).click();
    expect(dot(root).textContent).toBe('0');
    expect(getter).toHaveBeenCalled();
  });

  it('keeps the template for wild items, and an empty list is up to date', async () => {
    for (const value of ['<b>x</b>', '7', '{}', '"a"', '[1,2]']) {
      const { root } = await mounted({ items: value });
      expect(dot(root).textContent, value).toBe('3');
      expect(root.querySelector('.fail p')?.textContent, value).toContain('unavailable');
      expect(root.querySelector('.again'), value).toBeNull();
      document.body.replaceChildren();
    }
    const { root, read } = await mounted({ items: '[]' });
    expect([dot(root).textContent, headline(root), titles(root)]).toEqual([
      '0',
      'You are up to date',
      [],
    ]);
    mark(root).click();
    expect(read).toEqual([]);
  });

  it('asks src when near, and on a failure keeps the sample with a line and a retry', async () => {
    const mock = stubFetch(() => 500);
    NearObserver.near = false;
    const { root } = await mounted({ src: '/updates.json' });
    expect(mock).not.toHaveBeenCalled();
    NearObserver.say(true);
    await settle();
    expect(dot(root).textContent).toBe('3');
    expect(root.querySelector('.fail p')?.textContent).toBeTruthy();
    expect(spoken(root)).toBe(root.querySelector('.fail p')?.textContent);
    expect(label(root)).toBe('WHATS-NEW · Sample data');
    expect(hidden(root)).toBe('');
    mark(root).click();
    expect(spoken(root)).toBe('You are up to date');
    stubFetch(() => list);
    const retry = root.querySelector<HTMLButtonElement>('.again button')!;
    expect(retry.title).toBeTruthy();
    retry.click();
    expect(root.activeElement).toBe(mark(root));
    await settle();
    await vi.advanceTimersByTimeAsync(requestLimitMs);
    expect(titles(root)).toEqual(['›\u00a0Fourth', '›\u00a0Third', '›\u00a0Second']);
    expect(root.querySelector('.fail')).toBeNull();
    expect(label(root)).toBe('WHATS-NEW');
    expect(spoken(root)).toBe('');
  });

  it('says nothing that is no longer true once something is new again', async () => {
    const { element, root } = await mounted({ items });
    mark(root).click();
    expect(spoken(root)).toBe('You are up to date');
    element.setAttribute('items', JSON.stringify([{ id: 'e', title: 'Fifth' }, ...list]));
    await vi.advanceTimersByTimeAsync(0);
    expect(headline(root)).toBe('1 update since your last visit');
    expect(spoken(root)).toBe('');
  });

  it('drops the failure line when the data comes back with nothing new', async () => {
    const { element, root } = await mounted({ items: 'broken' });
    expect(spoken(root)).toBe('Live data is unavailable');
    element.setAttribute('items', '[]');
    await vi.advanceTimersByTimeAsync(0);
    expect(spoken(root)).toBe('');
  });

  it('animates the glow twice for two seconds, only with motion allowed, and reads its properties', async () => {
    const { root } = await mounted();
    const css = [...(root.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('');
    expect(css).toContain('animation: glow 2s ease-in-out 2 alternate');
    expect(css).toContain('prefers-reduced-motion: no-preference');
    ['bg', 'fg', 'accent', 'on-accent', 'font', 'radius', 'shadow'].forEach((name) =>
      expect(css, name).toContain(`var(--w-${name}`),
    );
    // the simulated CSSOM drops a shorthand with nested variables, so the focus ring is read in the source.
    const source = readFileSync(
      resolve(import.meta.dirname, '../../src/widgets/whatsNew.ts'),
      'utf8',
    );
    expect(source).toContain('outline: 3px solid var(--w-focus');
  });

  it('follows a change of items, of the key and of every word', async () => {
    const { element, root } = await mounted();
    element.setAttribute('items', items);
    element.setAttribute('top-label', 'T');
    element.setAttribute('cta', 'ok');
    element.setAttribute('new-text', '{n} new');
    element.setAttribute('none-text', 'nothing');
    await vi.advanceTimersByTimeAsync(0);
    expect([label(root), headline(root), mark(root).textContent]).toEqual(['T', '4 new', 'ok']);
    mark(root).click();
    expect(headline(root)).toBe('nothing');
    element.setAttribute('items', '');
    element.setAttribute('sample-text', 'demo');
    element.setAttribute('unavailable-text', 'gone');
    element.setAttribute('retry-label', 'again');
    await vi.advanceTimersByTimeAsync(0);
    expect(hidden(root)).toBe('demo');
    stubFetch(() => 404);
    element.setAttribute('src', '/nope.json');
    await settle();
    expect(root.querySelector('.fail p')?.textContent).toBe('gone');
    expect(root.querySelector('.again button')?.textContent).toBe('again');
  });

  it('leaves no request and no timer behind when it is removed', async () => {
    stubFetch(() => list);
    const { element, root } = await mounted({ src: '/updates.json' });
    await settle();
    mark(root).click();
    mark(root).click();
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
