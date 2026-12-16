import { afterEach, describe, expect, it, vi } from 'vitest';
import { em, signal, tags, virtualList } from '@em';
import { mount } from '@em/utils/mount';

afterEach(async () => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.head.querySelectorAll('style[data-virtual-list]').forEach((style) => style.remove());
  window.scrollTo(0, 0);
  await Promise.resolve();
});

/**
 * Puts an element into the document inside a component, so that its list is paused when the test removes the
 * component and leaves no listener on the window.
 */
const put = (child: Node) => {
  const host = em.VirtualWrap({ style: { display: 'block' } }, child);
  mount(document.body, host);
  return host;
};

/** The items 0, 1, 2, ... */
const numbers = (length: number) => Array.from({ length }, (_, index) => index);

/** A row of 30 px that shows its position. */
const row = (_item: number, index: number) => tags.div({ style: { height: '30px' } }, `${index}`);

/** Waits for the given number of animation frames. */
const frames = async (count = 2) => {
  for (let index = 0; index < count; index++) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
};

/** Runs a scroll and waits for the `scroll` event it causes, and then two animation frames (V06). */
const scrolled = async (target: EventTarget, scroll: () => void) => {
  const fired = new Promise<void>((resolve) =>
    target.addEventListener('scroll', () => resolve(), { once: true, capture: true }),
  );
  scroll();
  await fired;
  await frames();
};

/** The scrolling `div` of 300 px that the acceptance criteria use. */
const makeScroller = () => tags.div({ style: { height: '300px', overflow: 'auto', margin: '0' } });

/** The rows of a list: its children but the spacers. */
const rowsOf = (parent: ParentNode) =>
  Array.from(parent.children).filter((child) => child.getAttribute('aria-hidden') !== 'true');

/** The positions that the rows show. */
const positions = (parent: ParentNode) => rowsOf(parent).map((child) => Number(child.textContent));

/** The most rows that 300 px can need: 10 in view, one partly, and 5 of overscan on each side (AC-01). */
const most = 10 + 2 * 5 + 1;

/** The spacers of a list. */
const spacersOf = (parent: ParentNode) => Array.from(parent.querySelectorAll('[aria-hidden]'));

describe('virtualList in a real engine: a scrolling element', () => {
  it('holds only the rows in view, with the height of all of them (AC-01)', async () => {
    const box = makeScroller();
    box.append(virtualList(numbers(10_000), row, { rowHeight: 30 }));
    put(box);
    await frames();
    expect(rowsOf(box).length).toBeLessThanOrEqual(most);
    expect(box.scrollHeight).toBe(300_000);
    expect(positions(box)[0]).toBe(0);
  });

  it('follows a jump, each row with its own index, and comes back (AC-02)', async () => {
    const box = makeScroller();
    box.append(virtualList(numbers(10_000), row, { rowHeight: 30 }));
    put(box);
    await frames();
    await scrolled(box, () => (box.scrollTop = 150_000));
    const shown = positions(box);
    expect(shown.length).toBeLessThanOrEqual(most);
    expect(shown).toContain(5000);
    expect(shown).toEqual(Array.from(shown, (_, offset) => shown[0] + offset));
    expect(box.scrollHeight).toBe(300_000);
    await scrolled(box, () => (box.scrollTop = 0));
    expect(positions(box)[0]).toBe(0);
  });

  it('shows a list that is hidden with the first rows, and fills the area when it is shown (AC-07)', async () => {
    const wrapper = tags.div({ style: { display: 'none' } });
    const box = makeScroller();
    box.append(virtualList(numbers(10_000), row, { rowHeight: 30 }));
    wrapper.append(box);
    put(wrapper);
    await frames();
    expect(rowsOf(box)).toHaveLength(6);
    wrapper.style.display = '';
    await frames();
    expect(rowsOf(box).length).toBeGreaterThan(10);
    expect(rowsOf(box).length).toBeLessThanOrEqual(most);
  });
});

describe('virtualList in a real engine: the window and shadow roots', () => {
  it('follows the scroll of the window when no element scrolls (AC-03)', async () => {
    const list = tags.div(virtualList(numbers(10_000), row, { rowHeight: 30 }));
    put(list);
    await frames();
    expect(positions(list)[0]).toBe(0);
    await scrolled(document, () => window.scrollTo(0, 150_000));
    const shown = positions(list);
    expect(shown.length).toBeLessThanOrEqual(most + Math.ceil(window.innerHeight / 30));
    expect(shown).toContain(Math.floor(window.scrollY / 30));
    expect(shown[0]).toBeGreaterThan(4000);
  });

  it('follows the scroll of an element inside a shadow root (AC-03)', async () => {
    const host = em.VirtualScroller(
      tags.div(
        { style: { height: '300px', overflow: 'auto' } },
        virtualList(numbers(10_000), row, { rowHeight: 30 }),
      ),
    );
    mount(document.body, host);
    const box = host.shadowRoot!.firstElementChild as HTMLElement;
    await frames();
    expect(positions(box)[0]).toBe(0);
    await scrolled(box, () => (box.scrollTop = 150_000));
    expect(positions(box)).toContain(5000);
    expect(positions(box).length).toBeLessThanOrEqual(most);
  });

  it('follows the scroll of the window for a list inside a shadow root (AC-03)', async () => {
    const host = em.VirtualPage(tags.div(virtualList(numbers(10_000), row, { rowHeight: 30 })));
    mount(document.body, host);
    const list = host.shadowRoot!.firstElementChild as HTMLElement;
    await frames();
    await scrolled(document, () => window.scrollTo(0, 150_000));
    expect(positions(list)).toContain(Math.floor(window.scrollY / 30));
  });
});

describe('virtualList in a real engine: spacers that fit the parent', () => {
  it('uses `tr` spacers in a `tbody`, and the columns keep their widths (AC-04)', async () => {
    const box = makeScroller();
    const body = tags.tbody(
      virtualList(
        numbers(10_000),
        (_item, index) =>
          tags.tr(
            { style: { height: '30px' } },
            tags.td({ style: { padding: '0' } }, `${index}`.padStart(5, '0')),
            tags.td({ style: { padding: '0' } }, 'x'),
          ),
        { rowHeight: 30 },
      ),
    );
    const head = tags.thead(tags.tr(tags.th('a'), tags.th('b')));
    box.append(tags.table({ style: { borderCollapse: 'collapse' } }, head, body));
    put(box);
    await frames();
    const widths = () =>
      Array.from(head.querySelectorAll('th'), (cell) => cell.getBoundingClientRect().width);
    const before = widths();
    expect(spacersOf(body).map((spacer) => spacer.localName)).toEqual(['tr', 'tr']);
    expect(body.getBoundingClientRect().height).toBe(300_000);
    await scrolled(box, () => (box.scrollTop = 150_000));
    expect(spacersOf(body).map((spacer) => spacer.localName)).toEqual(['tr', 'tr']);
    expect(body.getBoundingClientRect().height).toBe(300_000);
    expect(widths()).toEqual(before);
    expect(Number(body.querySelectorAll('tr')[2].textContent!.slice(0, 5))).toBeGreaterThan(4000);
  });

  it('uses `li` spacers without a marker in a `ul` (AC-04)', async () => {
    const box = makeScroller();
    const list = tags.ul(
      { style: { margin: '0', padding: '0' } },
      virtualList(
        numbers(10_000),
        (_item, index) => tags.li({ style: { height: '30px' } }, `${index}`),
        {
          rowHeight: 30,
        },
      ),
    );
    box.append(list);
    put(box);
    await frames();
    const [first, last] = spacersOf(list);
    expect([first.localName, last.localName]).toEqual(['li', 'li']);
    expect(getComputedStyle(first).listStyleType).toBe('none');
    expect(box.scrollHeight).toBe(300_000);
  });

  it('uses `div` spacers around rows that are components (AC-04)', async () => {
    const box = makeScroller();
    const list = tags.div(
      virtualList(
        numbers(10_000),
        (_item, index) =>
          em.VirtualRow({ style: { display: 'block', height: '30px' } }, `${index}`),
        { rowHeight: 30 },
      ),
    );
    box.append(list);
    put(box);
    await frames();
    expect(spacersOf(list).map((spacer) => spacer.localName)).toEqual(['div', 'div']);
    expect(box.scrollHeight).toBe(300_000);
    expect(rowsOf(list)[0].localName).toBe('virtual-row');
  });
});

describe('virtualList in a real engine: changes and edges', () => {
  it('grows with appended items, builds no row outside the range, and keeps nodes by key (AC-05)', async () => {
    interface Item {
      id: number;
    }
    const items = signal<Item[]>(Array.from({ length: 1000 }, (_, id) => ({ id })));
    const render = vi.fn((item: Item) => tags.div({ style: { height: '30px' } }, `${item.id}`));
    const box = makeScroller();
    box.append(virtualList(items, render, { rowHeight: 30, by: (item) => item.id }));
    put(box);
    await frames();
    expect(box.scrollHeight).toBe(30_000);
    const calls = render.mock.calls.length;
    items.value = [...items.value, ...Array.from({ length: 1000 }, (_, id) => ({ id: 1000 + id }))];
    expect(box.scrollHeight).toBe(60_000);
    expect(render.mock.calls.length).toBe(calls);
    const fourth = rowsOf(box)[3];
    items.value = items.value.slice(3);
    expect(positions(box)[0]).toBe(3);
    expect(rowsOf(box)[0]).toBe(fourth);
    expect(box.scrollHeight).toBe(60_000 - 90);
  });

  it('shows empty and no spacer for no items, and scrolls nothing for a short list (AC-06)', async () => {
    const items = signal<number[]>([]);
    const box = makeScroller();
    box.append(virtualList(items, row, { rowHeight: 30, empty: tags.p('Nothing') }));
    put(box);
    await frames();
    expect(box.textContent).toBe('Nothing');
    expect(spacersOf(box)).toHaveLength(0);
    items.value = numbers(3);
    await frames();
    expect(positions(box)).toEqual([0, 1, 2]);
    expect(box.scrollHeight).toBe(box.clientHeight);
  });
});

describe('virtualList in a real engine: removed and put back', () => {
  it('releases what it listens to and observes, and takes it again (AC-09)', async () => {
    const items = signal(numbers(10_000));
    const render = vi.fn(row);
    const host = em.VirtualBack(
      tags.div(
        { style: { height: '300px', overflow: 'auto' } },
        virtualList(items, render, { rowHeight: 30 }),
      ),
    );
    mount(document.body, host);
    const box = host.shadowRoot!.firstElementChild as HTMLElement;
    await frames();
    const disconnect = vi.spyOn(ResizeObserver.prototype, 'disconnect');
    const observe = vi.spyOn(ResizeObserver.prototype, 'observe');
    const removeScroll = vi.spyOn(document, 'removeEventListener');
    const addScroll = vi.spyOn(document, 'addEventListener');
    host.remove();
    await Promise.resolve();
    expect(disconnect).toHaveBeenCalled();
    expect(removeScroll.mock.calls.some(([type]) => type === 'scroll')).toBe(true);
    const calls = render.mock.calls.length;
    items.value = numbers(5);
    box.scrollTop = 150_000;
    await frames();
    expect(render.mock.calls.length).toBe(calls);
    mount(document.body, host);
    expect(positions(box)).toEqual([0, 1, 2, 3, 4]);
    expect(addScroll.mock.calls.some(([type]) => type === 'scroll')).toBe(true);
    expect(observe).toHaveBeenCalled();
    items.value = numbers(10_000);
    await frames();
    await scrolled(box, () => (box.scrollTop = 150_000));
    expect(positions(box)).toContain(5000);
  });
});

describe('virtualList in a real engine: what the review found', () => {
  it('works directly in the shadow root of a component, and follows the window (V03)', async () => {
    const host = em.VirtualDirect(virtualList(numbers(10_000), row, { rowHeight: 30 }));
    mount(document.body, host);
    const root = host.shadowRoot!;
    await frames();
    expect(positions(root)[0]).toBe(0);
    await scrolled(document, () => window.scrollTo(0, 150_000));
    expect(positions(root)).toContain(Math.floor(window.scrollY / 30));
  });

  it('fills the visible area with items that arrive after the list was empty (V06)', async () => {
    const items = signal<number[]>([]);
    const box = makeScroller();
    box.append(virtualList(items, row, { rowHeight: 30 }));
    put(box);
    await frames(3);
    items.value = numbers(100);
    await frames();
    expect(rowsOf(box).length).toBeGreaterThan(10);
  });

  it('keeps the height of a list below the visible area (V04)', async () => {
    const above = tags.div({ style: { height: '3000px' } });
    const list = tags.div(virtualList(numbers(10_000), row, { rowHeight: 30 }));
    put(tags.div(above, list));
    window.scrollTo(0, 100);
    await frames(3);
    expect(list.getBoundingClientRect().height).toBe(300_000);
    expect(rowsOf(list).length).toBeLessThanOrEqual(most);
  });

  it('follows the window when html and body have a height and body hides overflow-x (V03)', async () => {
    const style = document.createElement('style');
    style.dataset.virtualList = '';
    style.textContent = 'html, body { height: 100% } body { overflow-x: hidden }';
    document.head.append(style);
    const list = tags.div(virtualList(numbers(10_000), row, { rowHeight: 30 }));
    put(list);
    await frames();
    await scrolled(document, () => window.scrollTo(0, 150_000));
    expect(positions(list)).toContain(Math.floor(window.scrollY / 30) + 1);
  });

  it('keeps its height in a scroller that is a flex column (V04)', async () => {
    const box = tags.div({
      style: { height: '300px', overflow: 'auto', display: 'flex', flexDirection: 'column' },
    });
    box.append(
      virtualList(
        numbers(10_000),
        (_item, index) => tags.div({ style: { height: '30px', flex: 'none' } }, `${index}`),
        { rowHeight: 30 },
      ),
    );
    put(box);
    await frames();
    expect(box.scrollHeight).toBe(300_000);
  });
});
