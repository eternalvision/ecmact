import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { createScroller, type Scroller } from '@em/router/scroll';
import { pageDocument, pageSessionStorage, type PageStorage } from '@em/utils/env';

vi.mock('@em/utils/env', { spy: true });

/** A storage that keeps its values in a map and counts nothing else. */
const memoryStorage = (initial: Record<string, string> = {}) => {
  const values = new Map(Object.entries(initial));
  const storage: PageStorage = {
    getItem: (name) => values.get(name) ?? null,
    setItem: (name, value) => void values.set(name, value),
  };
  return { storage, values };
};

const created: Scroller[] = [];
const make = (base = '') => {
  const scroller = createScroller(base);
  created.push(scroller);
  return scroller;
};

/** Makes the window report a position; the getters are put back by `vi.restoreAllMocks`. */
const at = (x: number, y: number) => {
  vi.spyOn(window, 'scrollX', 'get').mockReturnValue(x);
  vi.spyOn(window, 'scrollY', 'get').mockReturnValue(y);
};

const start = { mode: history.scrollRestoration, address: '' };
let scrollTo: MockInstance<Window['scrollTo']>;

beforeEach(() => {
  start.mode = history.scrollRestoration;
  start.address = location.pathname + location.search + location.hash;
  history.scrollRestoration = 'auto';
  history.replaceState(null, '');
  vi.mocked(pageSessionStorage).mockReturnValue(memoryStorage().storage);
  scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});

afterEach(() => {
  created.splice(0).forEach((scroller) => scroller.dispose());
  vi.restoreAllMocks();
  history.scrollRestoration = start.mode;
  history.replaceState(null, '', start.address);
});

describe('enter', () => {
  it('sets the mode to manual and gives an entry with no state a key', () => {
    expect(make().enter(false)).toBeUndefined();
    expect(history.scrollRestoration).toBe('manual');
    expect(history.state).toEqual({ ecmact: expect.stringMatching(/^[0-9a-z]+-[0-9a-z]+$/) });
  });

  it('keeps the members of a state object of another script next to the key', () => {
    history.replaceState({ theirs: 1 }, '');
    make().enter(false);
    expect(history.state).toEqual({ theirs: 1, ecmact: expect.any(String) });
  });

  it('keeps the key an entry has, and does not write the state again', () => {
    history.replaceState({ ecmact: 'k1' }, '');
    const write = vi.spyOn(history, 'replaceState');
    expect(make().enter(false)).toBeUndefined();
    expect(write).not.toHaveBeenCalled();
    expect(history.state).toEqual({ ecmact: 'k1' });
  });

  it('gives an entry whose key is not a string a key of its own', () => {
    history.replaceState({ ecmact: 5 }, '');
    make().enter(false);
    expect(history.state).toEqual({ ecmact: expect.any(String) });
  });

  it('leaves a state that is not a plain object alone', () => {
    for (const state of ['text', 7, [1, 2], new Date(0)]) {
      history.replaceState(state, '');
      const write = vi.spyOn(history, 'replaceState');
      expect(make().enter(true)).toBeUndefined();
      expect(write).not.toHaveBeenCalled();
      expect(history.scrollRestoration).toBe('auto');
      expect(history.state).toEqual(state);
      vi.restoreAllMocks();
      scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    }
  });

  it('sends an entry with a key and no position to the top after back or forward, and nowhere otherwise', () => {
    history.replaceState({ ecmact: 'unknown' }, '');
    const scroller = make();
    expect(scroller.enter(true)).toEqual([0, 0]);
    expect(scroller.enter(false)).toBeUndefined();
  });

  it('gives the position that was remembered for the key', () => {
    const scroller = make();
    scroller.enter(false);
    const { ecmact } = history.state as { ecmact: string };
    at(10, 800);
    scroller.leave(false, true);
    history.replaceState({ ecmact: 'elsewhere' }, '');
    scroller.enter(true);
    history.replaceState({ ecmact }, '');
    expect(scroller.enter(true)).toEqual([10, 800]);
  });
});

describe('two scrollers of one page', () => {
  it('share the entries: what one remembers the other restores', () => {
    const one = make();
    const two = make();
    one.enter(false);
    const key = (history.state as { ecmact: string }).ecmact;
    at(0, 300);
    one.leave(false, true);
    history.replaceState({ ecmact: key }, '');
    expect(two.enter(true)).toEqual([0, 300]);
  });

  it('do not forget the entry that the first of them has already entered', () => {
    const one = make();
    const two = make();
    one.enter(false);
    const key = (history.state as { ecmact: string }).ecmact;
    at(0, 300);
    one.leave(false, true);
    history.replaceState({ ecmact: key }, '');
    one.enter(true);
    at(0, 5);
    window.dispatchEvent(new Event('scroll'));
    two.leave(false, false);
    expect(two.enter(true)).toEqual([0, 300]);
  });
});

describe('keys', () => {
  it('makes different keys, also within one millisecond and for two scrollers', () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const first = make();
    const second = make();
    const keys = [first.fresh().ecmact, first.fresh().ecmact, second.fresh().ecmact];
    expect(new Set(keys).size).toBe(3);
  });
});

describe('leave', () => {
  it('remembers the window for an entry that is left', () => {
    const scroller = make();
    scroller.enter(false);
    const key = (history.state as { ecmact: string }).ecmact;
    at(0, 500);
    scroller.leave(false, true);
    history.replaceState({ ecmact: 'other' }, '');
    scroller.enter(false);
    history.replaceState({ ecmact: key }, '');
    expect(scroller.enter(true)).toEqual([0, 500]);
  });

  it('remembers what the last scroll event saw, not the window, when it is not exact', () => {
    const scroller = make();
    scroller.enter(false);
    const key = (history.state as { ecmact: string }).ecmact;
    at(0, 200);
    window.dispatchEvent(new Event('scroll'));
    at(0, 900);
    history.replaceState({ ecmact: 'elsewhere' }, '');
    scroller.leave(false, false);
    history.replaceState({ ecmact: key }, '');
    expect(scroller.enter(true)).toEqual([0, 200]);
  });

  it('notes a position that the router set, so that a later leave is not stale', () => {
    const scroller = make();
    scroller.enter(false);
    at(0, 77);
    scroller.mark();
    at(0, 999);
    const key = (history.state as { ecmact: string }).ecmact;
    history.replaceState({ ecmact: 'elsewhere' }, '');
    scroller.leave(false, false);
    history.replaceState({ ecmact: key }, '');
    expect(scroller.enter(true)).toEqual([0, 77]);
  });

  it('moves an entry that is left again to the end, so that the cut drops the oldest', () => {
    const scroller = make();
    const keys: string[] = [];
    for (let index = 0; index < 100; index++) {
      keys.push(scroller.fresh().ecmact);
      at(0, index + 1);
      scroller.leave(false, true);
    }
    history.replaceState({ ecmact: keys[0] }, '');
    scroller.enter(true);
    at(0, 999);
    scroller.leave(false, true);
    scroller.fresh();
    at(0, 1000);
    scroller.leave(false, true);
    history.replaceState({ ecmact: keys[0] }, '');
    expect(scroller.enter(true)).toEqual([0, 999]);
    history.replaceState({ ecmact: keys[1] }, '');
    expect(scroller.enter(true)).toEqual([0, 0]);
  });

  it('forgets the position of an entry that is replaced', () => {
    const scroller = make();
    scroller.enter(false);
    const key = (history.state as { ecmact: string }).ecmact;
    at(0, 500);
    scroller.leave(false, true);
    scroller.leave(true, true);
    history.replaceState({ ecmact: key }, '');
    expect(scroller.enter(true)).toEqual([0, 0]);
  });

  it('does nothing for an entry that is left alone', () => {
    history.replaceState('text', '');
    const scroller = make();
    scroller.enter(false);
    at(0, 500);
    expect(() => scroller.leave(false, true)).not.toThrow();
  });
});

describe('place', () => {
  it('scrolls the window to a position and notes it', () => {
    const scroller = make();
    scroller.enter(false);
    const key = (history.state as { ecmact: string }).ecmact;
    at(3, 40);
    scroller.place([3, 40]);
    expect(scrollTo).toHaveBeenCalledWith(3, 40);
    at(9, 9);
    history.replaceState({ ecmact: 'elsewhere' }, '');
    scroller.leave(false, false);
    history.replaceState({ ecmact: key }, '');
    expect(scroller.enter(true)).toEqual([3, 40]);
  });

  it('scrolls the element that a hash points to into view, decoding the id', () => {
    const element = document.createElement('div');
    element.id = 'a b';
    document.body.append(element);
    const into = vi.spyOn(element, 'scrollIntoView').mockImplementation(() => undefined);
    try {
      make().place('#a%20b');
      expect(into).toHaveBeenCalledTimes(1);
      expect(scrollTo).not.toHaveBeenCalled();
    } finally {
      element.remove();
    }
  });

  it('looks for the text as written when the escape is malformed', () => {
    const element = document.createElement('div');
    element.id = '100%';
    document.body.append(element);
    const into = vi.spyOn(element, 'scrollIntoView').mockImplementation(() => undefined);
    try {
      make().place('#100%');
      expect(into).toHaveBeenCalledTimes(1);
    } finally {
      element.remove();
    }
  });

  it('reads the document through the accessor, and does nothing when the page has none', () => {
    const getElementById = vi.fn(() => null);
    vi.mocked(pageDocument).mockReturnValueOnce({ getElementById } as unknown as Document);
    make().place('#anything');
    expect(getElementById).toHaveBeenCalledWith('anything');
    vi.mocked(pageDocument).mockReturnValue(undefined);
    expect(() => make().place('#anything')).not.toThrow();
  });

  it('does nothing for an empty hash and for an id that no element has', () => {
    const scroller = make();
    expect(() => scroller.place('#')).not.toThrow();
    expect(() => scroller.place('#nothing-has-this-id')).not.toThrow();
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('the session storage', () => {
  it('writes the positions when the page is hidden, the current entry last', () => {
    const { storage, values } = memoryStorage();
    vi.mocked(pageSessionStorage).mockReturnValue(storage);
    const scroller = make('/app');
    scroller.enter(false);
    const first = (history.state as { ecmact: string }).ecmact;
    at(1, 100);
    scroller.leave(false, true);
    const second = scroller.fresh().ecmact;
    at(2, 200);
    window.dispatchEvent(new Event('pagehide'));
    expect([...values.keys()]).toEqual(['ecmact:scroll:/app']);
    expect(JSON.parse(values.get('ecmact:scroll:/app')!)).toEqual([
      [first, 1, 100],
      [second, 2, 200],
    ]);
  });

  it('reads the positions when it is made, so that a reload restores the entry', () => {
    const { storage } = memoryStorage({ 'ecmact:scroll:': JSON.stringify([['k9', 4, 700]]) });
    vi.mocked(pageSessionStorage).mockReturnValue(storage);
    history.replaceState({ ecmact: 'k9' }, '');
    expect(make().enter(false)).toEqual([4, 700]);
  });

  it('keeps the entries of two bases apart in the storage', () => {
    const { storage, values } = memoryStorage();
    vi.mocked(pageSessionStorage).mockReturnValue(storage);
    const one = make('/one');
    one.enter(false);
    const old = (history.state as { ecmact: string }).ecmact;
    at(0, 50);
    one.leave(false, true);
    const current = one.fresh().ecmact;
    make('/two');
    at(0, 111);
    window.dispatchEvent(new Event('pagehide'));
    const saved = (name: string) =>
      (JSON.parse(values.get(`ecmact:scroll:${name}`)!) as [string, number, number][]).map(
        ([id]) => id,
      );
    expect(saved('/one')).toEqual([old, current]);
    expect(saved('/two')).toEqual([current]);
  });

  it('keeps the 100 entries that were left last', () => {
    const { storage, values } = memoryStorage();
    vi.mocked(pageSessionStorage).mockReturnValue(storage);
    const scroller = make();
    const keys: string[] = [];
    for (let index = 0; index < 105; index++) {
      keys.push(scroller.fresh().ecmact);
      at(0, index);
      scroller.leave(false, true);
    }
    window.dispatchEvent(new Event('pagehide'));
    const saved = JSON.parse(values.get('ecmact:scroll:')!) as [string, number, number][];
    expect(saved).toHaveLength(100);
    expect(saved[0][0]).toBe(keys[5]);
    expect(saved[99][0]).toBe(keys[104]);
  });

  it('works from memory when there is no storage', () => {
    vi.mocked(pageSessionStorage).mockReturnValue(undefined);
    const scroller = make();
    scroller.enter(false);
    const key = (history.state as { ecmact: string }).ecmact;
    at(0, 42);
    scroller.leave(false, true);
    expect(() => window.dispatchEvent(new Event('pagehide'))).not.toThrow();
    history.replaceState({ ecmact: key }, '');
    expect(scroller.enter(true)).toEqual([0, 42]);
  });

  it('works from memory, and says nothing, when every access throws', () => {
    const fail = () => {
      throw new Error('blocked');
    };
    vi.mocked(pageSessionStorage).mockReturnValue({ getItem: fail, setItem: fail });
    const warn = vi.spyOn(console, 'warn');
    const error = vi.spyOn(console, 'error');
    const scroller = make();
    scroller.enter(false);
    const key = (history.state as { ecmact: string }).ecmact;
    at(0, 42);
    scroller.leave(false, true);
    expect(() => window.dispatchEvent(new Event('pagehide'))).not.toThrow();
    history.replaceState({ ecmact: key }, '');
    expect(scroller.enter(true)).toEqual([0, 42]);
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('ignores a stored value that is not a list', () => {
    const { storage } = memoryStorage({ 'ecmact:scroll:': '{"a":1}' });
    vi.mocked(pageSessionStorage).mockReturnValue(storage);
    history.replaceState({ ecmact: 'a' }, '');
    expect(make().enter(false)).toBeUndefined();
  });
});

describe('dispose', () => {
  it('puts the mode back and removes the listeners', () => {
    history.scrollRestoration = 'auto';
    const { storage, values } = memoryStorage();
    vi.mocked(pageSessionStorage).mockReturnValue(storage);
    const scroller = make();
    scroller.enter(false);
    expect(history.scrollRestoration).toBe('manual');
    scroller.dispose();
    expect(history.scrollRestoration).toBe('auto');
    window.dispatchEvent(new Event('pagehide'));
    expect(values.size).toBe(0);
  });
});
