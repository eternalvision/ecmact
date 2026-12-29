import { afterEach, describe, expect, it, vi } from 'vitest';
import { callout, code, h2, h3, ol, p, table, ul, widget } from '@site/content/builders';
import type { Block } from '@site/content/types';
import { renderBlocks } from '@site/ui/blocks';
import { resetLocale, useLocale } from '@tests/helpers';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

/**
 * Replaces ResizeObserver with one that records what it watches and runs its callbacks when told to.
 *
 * @returns The record and `fire`.
 */
const stubResizeObserver = () => {
  const watch = {
    observed: [] as Element[],
    disconnected: 0,
    callbacks: [] as (() => void)[],
    fire: () => watch.callbacks.forEach((callback) => callback()),
  };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        watch.callbacks.push(callback);
      }
      observe = (element: Element) => watch.observed.push(element);
      disconnect = () => {
        watch.disconnected += 1;
      };
    },
  );
  return watch;
};

/**
 * Gives a table wrapper the sizes that layout would.
 *
 * @param element - The wrapper.
 * @param client - Its visible width.
 * @param width - The width of its table.
 */
const resize = (element: HTMLElement, client: number, width: number) => {
  Object.defineProperty(element, 'clientWidth', { configurable: true, value: client });
  Object.defineProperty(element.querySelector('table')!, 'offsetWidth', {
    configurable: true,
    value: width,
  });
};

const render = (...blocks: Block[]) => renderAt(undefined, ...blocks);

const renderAt = (here: string | undefined, ...blocks: Block[]) => {
  const rendered = renderBlocks(blocks, here);
  const host = document.createElement('div');
  host.append(...rendered.nodes);
  document.body.append(host);
  return { host, ...rendered };
};

describe('renderBlocks code links', () => {
  it('links the names of other guides and leaves the names of its own guide as text', () => {
    const { host } = renderAt('/docs/signals', code('ts', 'const n = signal(tags.div());'));
    expect([...host.querySelectorAll('pre a')].map((link) => link.textContent)).toEqual(['tags']);
  });
});

describe('renderBlocks', () => {
  it('renders headings with ids and collects them for the table of contents', () => {
    const { host, headings } = render(h2('First `thing`'), h3('Sub'), h2('First thing'));
    expect(host.querySelector('h2')?.id).toBe('first-thing');
    expect(host.querySelector('h2 code')?.textContent).toBe('thing');
    expect(host.querySelector('h3')?.id).toBe('sub');
    expect(headings).toEqual([
      { id: 'first-thing', text: 'First thing', level: 2 },
      { id: 'sub', text: 'Sub', level: 3 },
      { id: 'first-thing-2', text: 'First thing', level: 2 },
    ]);
  });

  it('gives each section heading a link that copies its address and says so', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const { host } = render(h2('Read `it`'), h3('Sub'));
    const heading = host.querySelector('h2')!;
    const link = heading.querySelector<HTMLAnchorElement>('.heading-link')!;
    expect(heading.getAttribute('aria-label')).toBe('Read it');
    expect(heading.textContent).toBe('Read it');
    expect(link.getAttribute('href')).toBe('#read-it');
    expect(link.getAttribute('aria-label')).toBe('Copy a link to the section: Read it');
    expect(host.querySelectorAll('h3 .heading-link')).toHaveLength(1);
    expect(link.dataset.note).toBe('');
    link.click();
    await vi.advanceTimersByTimeAsync(20);
    expect(writeText).toHaveBeenCalledWith(new URL('#read-it', window.location.href).href);
    expect(link.dataset.note).toBe('Link copied');
    expect(document.querySelector('.sr-status')?.textContent).toBe('Link copied');
    await vi.advanceTimersByTimeAsync(1500);
    expect(link.dataset.note).toBe('');
    vi.useRealTimers();
  });

  it('says when the address could not be copied', async () => {
    vi.stubGlobal('navigator', {});
    const execCommand = document.execCommand;
    document.execCommand = vi.fn(() => false);
    const link = render(h2('A')).host.querySelector<HTMLAnchorElement>('.heading-link')!;
    link.click();
    await vi.waitFor(() => expect(link.dataset.note).toBe('Not copied'));
    document.execCommand = execCommand;
  });

  it('names the column of every cell and the roles of a table', () => {
    const { host } = render({
      type: 'table',
      head: ['Name', 'What `it` does'],
      rows: [['a', 'b']],
    });
    const cells = [...host.querySelectorAll('td')];
    expect(cells.map((cell) => cell.dataset.label)).toEqual(['Name', 'What it does']);
    expect(host.querySelector('table')!.getAttribute('role')).toBe('table');
    expect(cells[0]!.getAttribute('role')).toBe('cell');
  });

  it('gives a heading without letters a fallback id', () => {
    const { headings } = render(h2('???'));
    expect(headings[0]?.id).toBe('section');
  });

  it('renders an empty anchor for each alias of a heading, in front of its text', () => {
    const { host, headings } = render(
      { type: 'h2', text: 'New name', aliases: ['old-name', 'older-name'] },
      h3('Sub'),
    );
    const heading = host.querySelector('h2')!;
    expect([...heading.querySelectorAll('span.anchor')].map((span) => span.id)).toEqual([
      'old-name',
      'older-name',
    ]);
    expect(heading.querySelector('span')?.textContent).toBe('');
    expect(heading.lastChild?.textContent).toBe('New name');
    expect(host.querySelector('#old-name')?.parentElement).toBe(heading);
    expect(headings.map((entry) => entry.id)).toEqual(['new-name', 'sub']);
  });

  it('never lets an alias take the id of another heading or repeat', () => {
    const { host, headings } = render(
      { type: 'h2', text: 'One', aliases: ['two', 'shared'] },
      { type: 'h2', text: 'Two', aliases: ['shared'] },
    );
    expect(headings.map((entry) => entry.id)).toEqual(['one', 'two']);
    expect(host.querySelectorAll('#two')).toHaveLength(1);
    expect(host.querySelector('#two')?.localName).toBe('h2');
    expect(host.querySelectorAll('#shared')).toHaveLength(1);
    expect(host.querySelector('#shared')?.parentElement?.id).toBe('one');
  });

  it('renders paragraphs and lists with inline markup', () => {
    const { host } = render(p('use `x`'), ul('a', 'b **c**'), ol('one', 'two'));
    expect(host.querySelector('p code')?.textContent).toBe('x');
    expect(host.querySelectorAll('ul li')).toHaveLength(2);
    expect(host.querySelector('ul strong')?.textContent).toBe('c');
    expect(host.querySelectorAll('ol li')).toHaveLength(2);
  });

  it('renders code blocks and widgets as components', () => {
    const { host } = render(code('ts', 'const a = 1;', 'file.ts'), widget('slot-picker'));
    expect(host.querySelector('.code-title')?.textContent).toBe('file.ts');
    expect(host.querySelector('.demo')).not.toBeNull();
  });

  it('skips a widget with no source to show', () => {
    const { nodes } = render(widget('missing'));
    expect(nodes).toHaveLength(0);
  });

  it('renders callouts with their tone', () => {
    const { host } = render(
      callout('note', 'n'),
      callout('tip', 't'),
      callout('warning', 'w **x**'),
    );
    const labels = [...host.querySelectorAll('.callout > strong')].map((e) => e.textContent);
    expect(labels).toEqual(['Note', 'Tip', 'Warning']);
    expect(host.querySelector('.callout-warning p strong')?.textContent).toBe('x');
  });

  it('renders tables with inline markup in the cells', () => {
    const { host } = render(table(['A', 'B'], ['`x`', 'y'], ['z', '[l](/docs)']));
    expect(host.querySelectorAll('th')).toHaveLength(2);
    expect(host.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(host.querySelector('td code')?.textContent).toBe('x');
    expect(host.querySelector('td a')?.getAttribute('data-internal')).toBe('/docs');
  });

  it('makes a table reachable by keyboard only while it scrolls, named by the heading above it', () => {
    const watch = stubResizeObserver();
    const { host } = render(h2('Rules'), table(['A'], ['x']));
    const wrap = host.querySelector<HTMLElement>('.table-wrap')!;
    expect(wrap.hasAttribute('tabindex')).toBe(false);
    resize(wrap, 100, 300);
    watch.fire();
    expect(wrap.getAttribute('tabindex')).toBe('0');
    expect(wrap.getAttribute('role')).toBe('region');
    expect(wrap.getAttribute('aria-labelledby')).toBe('rules');
    expect(wrap.hasAttribute('aria-label')).toBe(false);
    resize(wrap, 300, 300);
    watch.fire();
    ['tabindex', 'role', 'aria-labelledby', 'aria-label'].forEach((name) =>
      expect(wrap.hasAttribute(name)).toBe(false),
    );
    expect(watch.observed).toContain(wrap);
    expect(watch.observed).toContain(wrap.querySelector('table'));
  });

  it('is no Tab stop for a canvas of the gradient that is still as wide as the wider window', () => {
    const watch = stubResizeObserver();
    const { host } = render(table(['A'], ['x']));
    const wrap = host.querySelector<HTMLElement>('.table-wrap')!;
    wrap.prepend(document.createElement('canvas'));
    resize(wrap, 300, 300);
    Object.defineProperty(wrap, 'scrollWidth', { configurable: true, value: 900 });
    watch.fire();
    expect(wrap.hasAttribute('tabindex')).toBe(false);
    expect(watch.observed).toContain(wrap.querySelector('table'));
  });

  it('judges a table once, in place, where the page has no ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      frames.push(callback),
    );
    const { host } = render(table(['A'], ['x']));
    const wrap = host.querySelector<HTMLElement>('.table-wrap')!;
    resize(wrap, 100, 300);
    const gone = render(table(['A'], ['x'])).host.querySelector<HTMLElement>('.table-wrap')!;
    gone.remove();
    frames.forEach((callback) => callback(0));
    expect(wrap.getAttribute('tabindex')).toBe('0');
    expect(gone.hasAttribute('tabindex')).toBe(false);
  });

  it('names a scrolling table with no heading above it by a generic label', () => {
    const watch = stubResizeObserver();
    const { host } = render(table(['A'], ['x']));
    const wrap = host.querySelector<HTMLElement>('.table-wrap')!;
    resize(wrap, 100, 300);
    watch.fire();
    expect(wrap.getAttribute('aria-label')).toBe('Table');
    expect(wrap.hasAttribute('aria-labelledby')).toBe(false);
  });

  it('stops watching a table that left the page', () => {
    const watch = stubResizeObserver();
    const { host } = render(table(['A'], ['x']));
    const wrap = host.querySelector<HTMLElement>('.table-wrap')!;
    resize(wrap, 100, 300);
    host.remove();
    watch.fire();
    expect(watch.disconnected).toBe(1);
    expect(wrap.hasAttribute('tabindex')).toBe(false);
  });

  it('lets a heading and its aliases take the focus when a link names them', () => {
    const { host } = render({ type: 'h2', text: 'New', aliases: ['old'] });
    expect(host.querySelector('h2')?.getAttribute('tabindex')).toBe('-1');
    expect(host.querySelector('#old')?.getAttribute('tabindex')).toBe('-1');
  });
});

describe('renderBlocks in Russian', () => {
  it('labels callouts in Russian', async () => {
    await useLocale('ru');
    const { host } = render(callout('note', 'n'), callout('tip', 't'), callout('warning', 'w'));
    expect([...host.querySelectorAll('.callout > strong')].map((e) => e.textContent)).toEqual([
      'Заметка',
      'Совет',
      'Внимание',
    ]);
    const watch = stubResizeObserver();
    const wrap = render(table(['A'], ['x'])).host.querySelector<HTMLElement>('.table-wrap')!;
    resize(wrap, 100, 300);
    watch.fire();
    expect(wrap.getAttribute('aria-label')).toBe('Таблица');
    await resetLocale();
  });
});
