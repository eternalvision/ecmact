import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineCartChip, readWhole } from '@site/widgets/cartChip';
import { mountWidget } from '@tests/widgets/helpers';

defineCartChip();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('cart-chip must not use the network');
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', noFetch);
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/**
 * Reads the two buttons of the stepper.
 *
 * @param root - The shadow root.
 * @returns The button that lowers and the button that raises.
 */
const buttons = (root: ShadowRoot) => [...root.querySelectorAll('button')] as HTMLButtonElement[];

/**
 * Reads the quantity.
 *
 * @param root - The shadow root.
 * @returns The text of the output.
 */
const shown = (root: ShadowRoot) => root.querySelector('output')?.textContent;

/**
 * Reads the note under the bar.
 *
 * @param root - The shadow root.
 * @returns The text, or `undefined` when there is none.
 */
const note = (root: ShadowRoot) => root.querySelector('.note')?.textContent;

describe('the reader', () => {
  it('reads a whole number of up to four digits, and nothing else', () => {
    expect(readWhole('0')).toBe(0);
    expect(readWhole(' 12 ')).toBe(12);
    expect(readWhole('9999')).toBe(9999);
    ['', '-1', '1.5', '10000', '1e2', 'two'].forEach((text) =>
      expect(readWhole(text), text).toBeUndefined(),
    );
  });
});

describe('<cart-chip>', () => {
  it('shows the state of the board without attributes', async () => {
    const { root, text } = await mountWidget('cart-chip');
    expect(text()).toContain('cart-chip');
    expect(shown(root)).toBe('2');
    expect(note(root)).toBe('2 more for free shipping');
    expect(buttons(root).map((b) => [b.getAttribute('aria-label'), b.textContent])).toEqual([
      ['One less', '−'],
      ['One more', '+'],
    ]);
    expect(root.querySelector<HTMLElement>('.fill')?.style.width).toBe('50%');
    expect(root.querySelector('output')?.getAttribute('aria-live')).toBe('polite');
  });

  it('steps the quantity and sends `change` with a number', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'cart-chip',
      {},
      { change: (event) => seen.push(event.detail) },
    );
    const [less, more] = buttons(root) as [HTMLButtonElement, HTMLButtonElement];
    more.click();
    expect(shown(root)).toBe('3');
    expect(note(root)).toBe('1 more for free shipping');
    more.click();
    expect(note(root)).toBe('Free shipping unlocked');
    expect(root.querySelector<HTMLElement>('.fill')?.style.width).toBe('100%');
    less.click();
    expect(seen).toEqual([{ qty: 3 }, { qty: 4 }, { qty: 3 }]);
  });

  it('says a button is unavailable at a limit and does nothing there', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'cart-chip',
      { qty: '1', min: '1', max: '2' },
      { change: (event) => seen.push(event.detail) },
    );
    const [less, more] = buttons(root) as [HTMLButtonElement, HTMLButtonElement];
    expect(less.getAttribute('aria-disabled')).toBe('true');
    less.click();
    expect(shown(root)).toBe('1');
    expect(seen).toEqual([]);
    more.click();
    expect(more.getAttribute('aria-disabled')).toBe('true');
    more.click();
    expect(seen).toEqual([{ qty: 2 }]);
  });

  it('follows the attributes without sending `change`, and keeps inside the limits', async () => {
    const seen: unknown[] = [];
    const { element, root } = await mountWidget(
      'cart-chip',
      { qty: '500' },
      { change: (event) => seen.push(event.detail) },
    );
    expect(shown(root)).toBe('99');
    element.setAttribute('max', '200');
    element.setAttribute('qty', '150');
    expect(shown(root)).toBe('150');
    element.setAttribute('max', '120');
    expect(shown(root)).toBe('120');
    element.setAttribute('min', '130');
    expect(shown(root)).toBe('130');
    element.setAttribute('qty', 'many');
    expect(shown(root)).toBe('130');
    expect(seen).toEqual([]);
  });

  it('keeps the buttons and the focus when the page changes a limit or a name (no rebuild)', async () => {
    const { element, root } = await mountWidget('cart-chip');
    const more = buttons(root)[1] as HTMLButtonElement;
    more.focus();
    element.setAttribute('max', '3');
    element.setAttribute('more-name', 'Add');
    expect(buttons(root)[1]).toBe(more);
    expect(root.activeElement).toBe(more);
    expect(more.getAttribute('aria-label')).toBe('Add');
    more.click();
    expect(more.getAttribute('aria-disabled')).toBe('true');
    element.setAttribute('max', '9');
    expect(more.getAttribute('aria-disabled')).toBe('false');
  });

  it('brings the quantity of the page back when a wider limit comes after it', async () => {
    const { element, root } = await mountWidget('cart-chip');
    element.setAttribute('qty', '150');
    element.setAttribute('max', '200');
    expect(shown(root)).toBe('150');
  });

  it('draws no bar when `free-at` is 0 or not a number', async () => {
    for (const freeAt of ['0', 'soon', '']) {
      const { root } = await mountWidget('cart-chip', { 'free-at': freeAt });
      expect(root.querySelector('.fill'), freeAt).toBeNull();
      expect(note(root), freeAt).toBeUndefined();
      document.body.replaceChildren();
    }
  });

  it('keeps three digits whole in a smaller size', async () => {
    const { root } = await mountWidget('cart-chip', { qty: '150', max: '999' });
    expect(shown(root)).toBe('150');
    expect(root.querySelector('.c-step')?.classList.contains('long')).toBe(true);
  });

  it('reads a limit that is no whole number as the usual one, and sizes four digits down', async () => {
    const { element, root } = await mountWidget('cart-chip', { min: 'none', max: 'lots' });
    buttons(root)[1]?.click();
    expect(shown(root)).toBe('3');
    element.setAttribute('max', '9999');
    element.setAttribute('qty', '1500');
    expect(root.querySelector('.c-step')?.classList.contains('longest')).toBe(true);
  });

  it('takes its words from the attributes, as text', async () => {
    const { root, text } = await mountWidget('cart-chip', {
      'top-label': 'basket',
      'less-name': 'Remove',
      'more-name': 'Add',
      'more-text': '<b>{n}</b> to go',
      'free-text': 'Free',
    });
    expect(text()).toContain('basket');
    expect(note(root)).toBe('<b>2</b> to go');
    expect(buttons(root).map((b) => b.getAttribute('aria-label'))).toEqual(['Remove', 'Add']);
    expect(root.querySelector('b')).toBeNull();
  });

  it('reads the custom properties that it documents', async () => {
    const { root } = await mountWidget('cart-chip');
    const css = [...(root.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('');
    ['bg', 'fg', 'accent', 'on-accent', 'font', 'display', 'radius', 'shadow'].forEach((name) =>
      expect(css, name).toContain(`var(--w-${name}`),
    );
  });
});

describe('the code of <cart-chip> (PL9)', () => {
  it('holds one pair of marks around its render function, and that function reads alone', async () => {
    const source = (await import('@site/widgets/cartChip?raw')).default as string;
    expect(source.match(/\/\/ deck:code/g)).toHaveLength(1);
    expect(source.match(/\/\/ deck:end/g)).toHaveLength(1);
    const cut = source.slice(
      source.indexOf('// deck:code') + '// deck:code'.length,
      source.indexOf('// deck:end'),
    );
    expect(cut).toContain('({ props, emit }) =>');
    expect(cut).not.toContain('defineWidget');
    expect(cut.split('\n').length).toBeLessThan(80);
  });
});
