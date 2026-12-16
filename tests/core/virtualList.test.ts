import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createContext, em, mount, signal, tags, virtualList } from '@em';
import { resetWarnings } from '@em/utils/warn';

/** The size of the visible area of the stubbed layout, and where the list is in it. */
const layout = { height: 300, scroll: 0, top: 0, body: 1_000_000, hidden: false };

/** A stand-in for `ResizeObserver` that records what it observes and lets a test fire it. */
class FakeObserver {
  static all: FakeObserver[] = [];
  observe = vi.fn();
  disconnect = vi.fn();
  callback: () => void;

  constructor(callback: () => void) {
    this.callback = callback;
    FakeObserver.all.push(this);
  }
}

beforeEach(() => {
  layout.height = 300;
  layout.scroll = 0;
  layout.top = 0;
  layout.body = 1_000_000;
  layout.hidden = false;
  FakeObserver.all = [];
  vi.stubGlobal('ResizeObserver', FakeObserver);
  vi.stubGlobal('innerHeight', 5000);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resetWarnings();
  document.body.replaceChildren();
});

/** Waits for the given number of animation frames. */
const frames = async (count = 2) => {
  for (let index = 0; index < count; index++) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
};

/** The rect of a box at a place, as the stub reports it. */
const rectOf = (top: number, height: number, width = 200) =>
  ({ top, bottom: top + height, left: 0, right: width, width, height, x: 0, y: top }) as DOMRect;

/**
 * Stubs the geometry that happy-dom has not got, and that a test must not depend on in an engine: the box
 * is `layout.height` high at the top of the page, the first spacer under `root` sits where the scroll has
 * put it, and anything else is too tall to clip. Returns the spy, whose `contexts` say which elements were measured.
 */
const stubLayout = (box: Element, root: ParentNode = box) =>
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (!this.isConnected) return rectOf(0, 0, 0);
    if (this === box) return rectOf(layout.top, layout.height);
    if (this === root.querySelector('[aria-hidden]')) {
      return layout.hidden ? rectOf(0, 0, 0) : rectOf(layout.top - layout.scroll, 0);
    }
    return rectOf(0, this === document.body ? layout.body : 1_000_000);
  });

/** Scrolls the stubbed layout and tells the target, as the browser does. */
const scrollTo = async (target: EventTarget, top: number) => {
  layout.scroll = top;
  target.dispatchEvent(new Event('scroll'));
  await frames();
};

/** The items 0, 1, 2, ... */
const numbers = (length: number) => Array.from({ length }, (_, index) => index);

/** A row of 30 px that shows its position. */
const row = (item: number, index: number) =>
  tags.div({ style: { height: '30px' } }, `${index}:${item}`);

/** A scrolling box with a list in it, in the document. */
const makeBox = (
  items: Parameters<typeof virtualList<number>>[0],
  render: (item: number, index: number) => HTMLElement = row,
  overscan = 5,
) => {
  const box = tags.div(
    { style: { height: '300px', overflowY: 'auto' } },
    virtualList(items, render, { rowHeight: 30, overscan }),
  );
  stubLayout(box);
  mount(document.body, box);
  return box;
};

/** The rows of a list: its children but the spacers. */
const rowsOf = (box: ParentNode) =>
  Array.from(box.children).filter((child) => child.getAttribute('aria-hidden') !== 'true');

/** The texts of the rows. */
const texts = (box: ParentNode) => rowsOf(box).map((child) => child.textContent);

/** The heights of the two spacers, in pixels. */
const spacerHeights = (box: ParentNode) =>
  Array.from(box.querySelectorAll<HTMLElement>('[aria-hidden]'), (spacer) =>
    parseInt(spacer.style.height, 10),
  );

describe('virtualList: the rows that exist', () => {
  it('renders the first 1 + overscan rows where there is no layout, and nothing throws (AC-07)', () => {
    const list = tags.div(virtualList(numbers(100), row, { rowHeight: 30 }));
    expect(texts(list)).toEqual(['0:0', '1:1', '2:2', '3:3', '4:4', '5:5']);
    expect(spacerHeights(list)).toEqual([0, 94 * 30]);
    const short = tags.div(virtualList(numbers(100), row, { rowHeight: 30, overscan: 2 }));
    expect(texts(short)).toHaveLength(3);
    expect(texts(tags.div(virtualList(numbers(3), row, { rowHeight: 30 })))).toHaveLength(3);
  });

  it('keeps those rows while the list is in the document but has no layout (AC-07)', async () => {
    const box = makeBox(numbers(1000));
    layout.hidden = true;
    box.dispatchEvent(new Event('scroll'));
    await frames();
    expect(texts(box)).toHaveLength(6);
  });

  it('fills the visible area when the list is shown, and follows a resize (AC-07, V06)', async () => {
    layout.hidden = true;
    const box = makeBox(numbers(1000));
    await frames();
    expect(texts(box)).toHaveLength(6);
    layout.hidden = false;
    FakeObserver.all.at(-1)!.callback();
    await frames();
    expect(texts(box)).toHaveLength(15);
    layout.height = 600;
    FakeObserver.all.at(-1)!.callback();
    await frames();
    expect(texts(box)).toHaveLength(25);
    layout.height = 300;
    dispatchEvent(new Event('resize'));
    await frames();
    expect(texts(box)).toHaveLength(15);
  });

  it('follows the scroll of the box, with spacers that keep the height (AC-01, AC-02)', async () => {
    const render = vi.fn(row);
    const box = makeBox(numbers(10_000), render);
    await frames();
    expect(texts(box)).toHaveLength(15);
    expect(texts(box)[0]).toBe('0:0');
    expect(spacerHeights(box)).toEqual([0, 9985 * 30]);
    await scrollTo(box, 150_000);
    const shown = texts(box);
    expect(shown[0]).toBe('4995:4995');
    expect(shown.at(-1)).toBe('5014:5014');
    expect(shown.length).toBeLessThanOrEqual(21);
    const [before, after] = spacerHeights(box);
    expect(before! + shown.length * 30 + after!).toBe(300_000);
    await scrollTo(box, 0);
    expect(texts(box)[0]).toBe('0:0');
  });

  it('renders only the row that a small scroll brings in, and keeps the others (V05)', async () => {
    const render = vi.fn(row);
    const box = makeBox(numbers(10_000), render);
    await frames();
    const first = rowsOf(box)[0];
    const calls = render.mock.calls.length;
    await scrollTo(box, 30);
    expect(render.mock.calls.length).toBe(calls + 1);
    expect(rowsOf(box)[0]).toBe(first);
    await scrollTo(box, 330);
    expect(rowsOf(box)[0]).not.toBe(first);
  });

  it('measures once for the events of one frame', async () => {
    const box = makeBox(numbers(1000));
    const spy = stubLayout(box);
    await frames();
    spy.mockClear();
    layout.scroll = 300;
    box.dispatchEvent(new Event('scroll'));
    box.dispatchEvent(new Event('scroll'));
    await frames();
    const spacer = box.querySelector('[aria-hidden]');
    expect(spy.mock.contexts.filter((context) => context === spacer)).toHaveLength(1);
  });

  it('shows no negative height and no row when the list becomes shorter than the scroll (V06)', async () => {
    const items = signal(numbers(10_000));
    const box = makeBox(items);
    await scrollTo(box, 150_000);
    items.value = numbers(50);
    expect(rowsOf(box)).toHaveLength(0);
    expect(spacerHeights(box)).toEqual([50 * 30, 0]);
    await scrollTo(box, 0);
    expect(texts(box)).toHaveLength(15);
  });
});

describe('virtualList: items that change', () => {
  it('grows the spacer for appended items and builds no row outside the range (AC-05)', async () => {
    const items = signal(numbers(1000));
    const render = vi.fn(row);
    const box = makeBox(items, render);
    await frames();
    const calls = render.mock.calls.length;
    items.value = numbers(2000);
    expect(render.mock.calls.length).toBe(calls);
    expect(spacerHeights(box)).toEqual([0, 1985 * 30]);
    expect(texts(box)).toHaveLength(15);
  });

  it('shows the successors of removed items in view, and keeps the node of an item in range with by (AC-05)', async () => {
    interface Item {
      id: number;
    }
    const items = signal<Item[]>(Array.from({ length: 100 }, (_, id) => ({ id })));
    const box = tags.div(
      { style: { height: '300px', overflowY: 'auto' } },
      virtualList(items, (item) => tags.div(`${item.id}`), {
        rowHeight: 30,
        by: (item) => item.id,
      }),
    );
    stubLayout(box);
    mount(document.body, box);
    await frames();
    const fourth = rowsOf(box)[3];
    items.value = items.value.slice(3);
    expect(texts(box)[0]).toBe('3');
    expect(rowsOf(box)[0]).toBe(fourth);
    expect(texts(box)).toHaveLength(15);
  });

  it('renders an item again in place when it changed under the same key', () => {
    const items = signal([{ id: 1 }, { id: 2 }]);
    const box = tags.div(
      virtualList(items, (item) => tags.p(`${item.id}`), { rowHeight: 30, by: (item) => item.id }),
    );
    const [first, second] = rowsOf(box);
    items.value = [items.value[0], { id: 2 }];
    expect(rowsOf(box)[0]).toBe(first);
    expect(rowsOf(box)[1]).not.toBe(second);
    expect(texts(box)).toEqual(['1', '2']);
  });

  it('follows a function that returns the items', () => {
    const source = signal(['a']);
    const box = tags.div(
      virtualList(
        () => source.value,
        (item) => tags.p(item),
        { rowHeight: 30 },
      ),
    );
    source.value = ['a', 'b'];
    expect(texts(box)).toEqual(['a', 'b']);
  });

  it('keys other items by their position, as each does, and warns about a duplicate key (V05)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const box = tags.div(
      virtualList(['x', 'x'], (item) => tags.p(item), { rowHeight: 30 }),
      virtualList([{ n: 1 }], (item) => tags.p(`${item.n}`), { rowHeight: 30 }),
    );
    expect(texts(box)).toEqual(['x', 'x', '1']);
    expect(warn).toHaveBeenCalledWith('ecmact: duplicate key "x" in virtualList');
  });
});

describe('virtualList: the edges', () => {
  it('shows empty while there are no items, with no spacer (AC-06, V08)', () => {
    const items = signal<number[]>([]);
    const box = tags.div(virtualList(items, row, { rowHeight: 30, empty: tags.p('Nothing') }));
    expect(box.children).toHaveLength(1);
    expect(box.firstElementChild?.textContent).toBe('Nothing');
    items.value = [1];
    expect(texts(box)).toEqual(['0:1']);
    expect(box.querySelectorAll('[aria-hidden]')).toHaveLength(2);
    items.value = [];
    expect(box.children).toHaveLength(1);
    expect(box.firstElementChild?.textContent).toBe('Nothing');
  });

  it('renders nothing for an empty list without empty content, also when it is measured (AC-06)', async () => {
    const box = makeBox([]);
    await frames();
    expect(box.children).toHaveLength(0);
  });

  it('renders every item of a list shorter than the visible area and scrolls nothing (AC-06)', async () => {
    const box = makeBox(numbers(3));
    await frames();
    expect(texts(box)).toEqual(['0:0', '1:1', '2:2']);
    expect(spacerHeights(box)).toEqual([0, 0]);
  });

  it('puts spacers of the tag of the parent (V04)', () => {
    const cases = [
      ['tbody', 'tr'],
      ['thead', 'tr'],
      ['tfoot', 'tr'],
      ['ul', 'li'],
      ['ol', 'li'],
      ['menu', 'li'],
      ['div', 'div'],
      ['section', 'div'],
    ] as const;
    for (const [parent, spacer] of cases) {
      const items = signal(['a']);
      const element = document.createElement(parent);
      element.append(
        virtualList(items, () => document.createElement(spacer === 'tr' ? 'tr' : 'li'), {
          rowHeight: 30,
        }),
      );
      items.value = ['a', 'b'];
      const found = Array.from(element.querySelectorAll('[aria-hidden]'));
      expect(found.map((node) => node.localName)).toEqual([spacer, spacer]);
      expect(found.map((node) => node.getAttribute('aria-hidden'))).toEqual(['true', 'true']);
      if (spacer === 'tr') expect(found[0].children).toHaveLength(1);
    }
  });

  it('puts spacers of a div where the parent is not an element', () => {
    const root = document.createElement('div').attachShadow({ mode: 'open' });
    root.append(virtualList(['a'], (item) => tags.p(item), { rowHeight: 30 }));
    expect(Array.from(root.querySelectorAll('[aria-hidden]'), (node) => node.localName)).toEqual([
      'div',
      'div',
    ]);
  });

  it('does not follow the signals that render reads, nor those a mounted hook reads (V09)', async () => {
    const other = signal(0);
    const hook = signal(0);
    let runs = 0;
    const items = () => {
      runs++;
      return numbers(20);
    };
    const box = makeBox(items, (item) =>
      em.VirtualRow({ mounted: () => void hook.value }, `${item}${other.value}`),
    );
    await frames();
    const before = runs;
    other.value = 1;
    hook.value = 1;
    expect(runs).toBe(before);
    expect(texts(box)).toHaveLength(15);
  });

  it('refuses wrong calls at compile time (AC-08)', () => {
    // @ts-expect-error -- rowHeight is required
    virtualList([1], row, {});
    // @ts-expect-error -- a row is an element, not a text node
    virtualList([1], () => document.createTextNode('x'), { rowHeight: 30 });
    const typed = virtualList(['a'], (item: string, index: number) => tags.p(`${item}${index}`), {
      rowHeight: 30,
      overscan: 1,
      by: (item: string) => item,
      empty: 'none',
    });
    expect(typed.nodeType).toBe(11);
  });
});

describe('virtualList: listeners and observers', () => {
  it('releases them when the list leaves the document with its parent, and takes them again (AC-09)', async () => {
    const items = signal(numbers(1000));
    const render = vi.fn(row);
    const host = em.VirtualHost(
      tags.div(
        { style: { height: '300px', overflowY: 'auto' } },
        virtualList(items, render, { rowHeight: 30 }),
      ),
    );
    document.body.append(host);
    const root = host.shadowRoot!;
    const box = root.firstElementChild as HTMLElement;
    stubLayout(box, root);
    await frames();
    expect(texts(box)).toHaveLength(15);
    const targets = [root, document, window];
    const add = targets.map((target) => vi.spyOn(target, 'addEventListener'));
    const remove = targets.map((target) => vi.spyOn(target, 'removeEventListener'));
    /** How many listeners of a type each of the shadow root, the document and the window got. */
    const counts = (spies: typeof add, type: string) =>
      spies.map((spy) => spy.mock.calls.filter(([name]) => name === type).length);
    const observer = FakeObserver.all.at(-1)!;
    host.remove();
    await Promise.resolve();
    expect(observer.disconnect).toHaveBeenCalled();
    expect(counts(remove, 'scroll')).toEqual([1, 1, 0]);
    expect(counts(remove, 'resize')).toEqual([0, 0, 1]);
    const calls = render.mock.calls.length;
    items.value = numbers(5);
    expect(render.mock.calls.length).toBe(calls);
    expect(texts(box)).toHaveLength(15);
    FakeObserver.all = [];
    document.body.append(host);
    expect(counts(add, 'scroll')).toEqual([1, 1, 0]);
    expect(counts(add, 'resize')).toEqual([0, 0, 1]);
    expect(FakeObserver.all).toHaveLength(1);
    expect(FakeObserver.all[0].observe).toHaveBeenCalledWith(box);
    expect(texts(box)).toHaveLength(5);
    await frames();
    expect(texts(box)).toHaveLength(5);
  });

  it('listens to the root of every shadow tree between the list and the document (V03)', async () => {
    const outer = em.VirtualOuter(
      tags.div(
        { style: { height: '300px', overflowY: 'auto' } },
        em.VirtualInner(tags.div(virtualList(numbers(1000), row, { rowHeight: 30 }))),
      ),
    );
    const scroller = outer.shadowRoot!.firstElementChild as HTMLElement;
    const inner = scroller.firstElementChild as HTMLElement;
    const list = inner.shadowRoot!.firstElementChild as HTMLElement;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (this === scroller) return rectOf(0, 300);
      if (this === list.querySelector('[aria-hidden]')) return rectOf(-layout.scroll, 0);
      return rectOf(0, 1_000_000);
    });
    mount(document.body, outer);
    await frames();
    expect(texts(list)).toHaveLength(15);
    await scrollTo(scroller, 3000);
    expect(texts(list)[0]).toBe('95:95');
    expect(FakeObserver.all.at(-1)!.observe).toHaveBeenCalledWith(scroller);
  });
});

describe('virtualList: what the review found', () => {
  it('measures from the top of a scroller that is not at the top of the page (V03)', async () => {
    layout.top = 200;
    const box = makeBox(numbers(10_000));
    await scrollTo(box, 3000);
    expect(texts(box)[0]).toBe('95:95');
  });

  it('observes the parent of the rows even when it does not clip (V06)', async () => {
    const list = tags.div(
      { style: { overflowY: 'visible' } },
      virtualList(numbers(100), row, { rowHeight: 30 }),
    );
    stubLayout(list);
    mount(document.body, list);
    await frames();
    expect(FakeObserver.all.at(-1)!.observe).toHaveBeenCalledWith(list);
  });

  it('measures again after the list was removed with a frame waiting and put back (AC-09)', async () => {
    const host = em.VirtualFrame(
      tags.div(
        { style: { height: '300px', overflowY: 'auto' } },
        virtualList(numbers(10_000), row, { rowHeight: 30 }),
      ),
    );
    document.body.append(host);
    const root = host.shadowRoot!;
    const box = root.firstElementChild as HTMLElement;
    stubLayout(box, root);
    await frames();
    layout.scroll = 3000;
    box.dispatchEvent(new Event('scroll'));
    host.remove();
    await frames(3);
    document.body.append(host);
    await frames();
    expect(texts(box)[0]).toBe('95:95');
    await scrollTo(box, 6000);
    expect(texts(box)[0]).toBe('195:195');
  });

  it('fits the spacers to a parent that was not in the document when the list was made (V04)', async () => {
    const body = tags.tbody(
      virtualList(numbers(100), (_item, index) => tags.tr(tags.td(`${index}`)), { rowHeight: 30 }),
    );
    expect(Array.from(body.querySelectorAll('[aria-hidden]'), (node) => node.localName)).toEqual([
      'div',
      'div',
    ]);
    mount(document.body, tags.table(body));
    stubLayout(body);
    await frames();
    expect(Array.from(body.querySelectorAll('[aria-hidden]'), (node) => node.localName)).toEqual([
      'tr',
      'tr',
    ]);
  });

  it('releases what it listens to when it was removed by hand, at the next event (V09)', async () => {
    const box = makeBox(numbers(100));
    await frames();
    const remove = vi.spyOn(window, 'removeEventListener');
    box.remove();
    dispatchEvent(new Event('resize'));
    await frames();
    expect(remove.mock.calls.some(([type]) => type === 'resize')).toBe(true);
    expect(FakeObserver.all.at(-1)!.disconnect).toHaveBeenCalled();
  });

  it('shows rows that arrive after the list was measured empty (V06)', async () => {
    const items = signal<number[]>([]);
    const box = makeBox(items);
    await frames(3);
    items.value = numbers(100);
    await frames();
    expect(texts(box)).toHaveLength(15);
  });

  it('keeps the height of a list that is below the visible area (V06)', async () => {
    vi.stubGlobal('innerHeight', 600);
    layout.top = 3000;
    const list = tags.div(
      { style: { overflowY: 'visible' } },
      virtualList(numbers(1000), row, { rowHeight: 30 }),
    );
    stubLayout(list);
    mount(document.body, list);
    await frames(3);
    expect(spacerHeights(list).every((height) => height >= 0)).toBe(true);
    const total = spacerHeights(list).reduce((sum, height) => sum + height, 0);
    expect(total + rowsOf(list).length * 30).toBe(30_000);
  });

  it('renders rows from a frame inside the binding, so a context can be read (V09)', async () => {
    const Accent = createContext<string>('accent', 'none');
    const host = em.VirtualProvider(
      { provide: Accent.provide('red') },
      tags.div(
        { style: { height: '300px', overflowY: 'auto' } },
        virtualList(numbers(1000), (item) => tags.div(`${item}:${Accent.use()}`), {
          rowHeight: 30,
        }),
      ),
    );
    document.body.append(host);
    const root = host.shadowRoot!;
    const box = root.firstElementChild as HTMLElement;
    stubLayout(box, root);
    await frames();
    await scrollTo(box, 3000);
    expect(texts(box)[0]).toBe('95:red');
  });

  it('does not clip by the body when the page leaves its overflow to the viewport (V03)', async () => {
    document.documentElement.style.overflowY = 'visible';
    try {
      const box = makeBox(numbers(1000));
      layout.body = 100;
      await frames();
      expect(texts(box)).toHaveLength(15);
    } finally {
      document.documentElement.style.overflowY = '';
    }
  });

  it('clips by the body when it is the scroller of an app shell, the page hiding its overflow (V03)', async () => {
    document.documentElement.style.overflowY = 'hidden';
    document.body.style.overflowY = 'auto';
    try {
      const box = makeBox(numbers(1000));
      layout.body = 100;
      await frames();
      expect(texts(box)).toHaveLength(9);
    } finally {
      document.documentElement.style.overflowY = '';
      document.body.style.overflowY = '';
    }
  });
});
