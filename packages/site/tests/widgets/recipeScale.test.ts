import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineRecipeScale, readItems, readServings, writeAmount } from '@site/widgets/recipeScale';
import { mountWidget } from '@tests/widgets/helpers';

defineRecipeScale();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('recipe-scale must not use the network');
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', noFetch);
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  document.documentElement.removeAttribute('lang');
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/**
 * Reads the rows of the list.
 *
 * @param root - The shadow root.
 * @returns The name and the amount of each.
 */
const rows = (root: ShadowRoot) =>
  [...root.querySelectorAll('.item')].map((item) => [
    item.querySelector('.what')?.textContent,
    item.querySelector('.much')?.textContent,
  ]);

/**
 * Reads the two buttons of the stepper.
 *
 * @param root - The shadow root.
 * @returns The button that lowers and the button that raises.
 */
const buttons = (root: ShadowRoot) =>
  [...root.querySelectorAll('button')] as [HTMLButtonElement, HTMLButtonElement];

/**
 * Reads the number and the word under it.
 *
 * @param root - The shadow root.
 * @returns Both.
 */
const count = (root: ShadowRoot) => [
  root.querySelector('output')?.textContent,
  root.querySelector('.unit')?.textContent,
];

describe('the readers', () => {
  it('reads a list of one to twenty ingredients, and no list with another record in it', () => {
    expect(readItems('[{"name":" Egg ","amount":2}]')).toEqual([
      { name: 'Egg', amount: 2, unit: '' },
    ]);
    const bad = [
      '',
      '7',
      'x',
      '[]',
      '[1]',
      '[{"name":"a","amount":1},null]',
      '[{"name":"","amount":1}]',
      '[{"name":"a","amount":"1"}]',
      '[{"name":"a","amount":-1}]',
      '[{"name":"a","amount":1e7}]',
      '[{"name":"a","amount":1,"unit":3}]',
      JSON.stringify(Array.from({ length: 21 }, () => ({ name: 'a', amount: 1 }))),
      JSON.stringify(Array.from({ length: 2000 }, () => ({ name: 'a', amount: 1 }))),
    ];
    bad.forEach((value) => expect(readItems(value), value.slice(0, 40)).toBeUndefined());
  });

  it('reads a whole number of servings from 1 to 999', () => {
    expect(readServings(' 6 ')).toBe(6);
    ['', '0', '-1', '1.5', '1000', 'six'].forEach((value) =>
      expect(readServings(value), value).toBeUndefined(),
    );
  });

  it('writes an amount the way the language of the page writes numbers (AC-06)', () => {
    expect(writeAmount(437.5)).toBe('438');
    expect(writeAmount(10)).toBe('10');
    expect(writeAmount(10 / 3)).toBe('3.33');
    expect(writeAmount(2.5)).toBe('2.5');
    expect(writeAmount(0.0001)).toBe('0.01');
    expect(writeAmount(0)).toBe('0');
    document.documentElement.lang = 'ru';
    expect(writeAmount(10 / 3)).toBe('3,33');
  });
});

describe('<recipe-scale>', () => {
  it('shows the card of the board without attributes', async () => {
    const { root, text } = await mountWidget('recipe-scale');
    expect(text()).toContain('recipe-scale');
    expect(count(root)).toEqual(['4', 'servings']);
    expect(rows(root)).toEqual([
      ['Flour', '500 g'],
      ['Water', '350 ml'],
      ['Salt', '10 g'],
    ]);
    expect(buttons(root).map((b) => [b.getAttribute('aria-label'), b.textContent])).toEqual([
      ['Fewer servings', '−'],
      ['More servings', '+'],
    ]);
    expect(root.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('recipe-scale');
    expect(root.querySelector('output')?.getAttribute('aria-live')).toBe('polite');
    expect(root.querySelector('.items')?.getAttribute('tabindex')).toBeNull();
    expect(root.querySelector('.unit')?.getAttribute('title')).toBe('servings');
  });

  it('scales the amounts, announces the number and sends `change` (AC-03)', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'recipe-scale',
      { min: '3', max: '5' },
      { change: (event) => seen.push(event.detail) },
    );
    const [fewer, more] = buttons(root);
    more.click();
    expect(count(root)).toEqual(['5', 'servings']);
    expect(rows(root)).toEqual([
      ['Flour', '625 g'],
      ['Water', '438 ml'],
      ['Salt', '13 g'],
    ]);
    expect(more.getAttribute('aria-disabled')).toBe('true');
    more.click();
    fewer.click();
    fewer.click();
    expect(rows(root)[2]).toEqual(['Salt', '7.5 g']);
    expect(fewer.getAttribute('aria-disabled')).toBe('true');
    fewer.click();
    expect(seen).toEqual([{ serves: 5 }, { serves: 4 }, { serves: 3 }]);
  });

  it('follows its attributes without a reload, and keeps markup as text', async () => {
    const seen: unknown[] = [];
    const { element, root, text } = await mountWidget(
      'recipe-scale',
      {
        items: '[{"name":"<b>Egg</b>","amount":2}]',
        base: '2',
        serves: '1',
        min: '1',
      },
      { change: (event) => seen.push(event.detail) },
    );
    expect(count(root)).toEqual(['1', 'serving']);
    expect(rows(root)).toEqual([['<b>Egg</b>', '1']]);
    expect(root.querySelector('b')).toBeNull();
    element.setAttribute('base', '1');
    expect(rows(root)[0]?.[1]).toBe('2');
    element.setAttribute('serves', '12');
    element.setAttribute('max', '6');
    expect(count(root)[0]).toBe('6');
    element.removeAttribute('max');
    expect(count(root)[0]).toBe('12');
    element.setAttribute('serves', 'x');
    expect(count(root)[0]).toBe('4');
    element.setAttribute('items', 'nonsense');
    expect(rows(root)[0]?.[0]).toBe('Flour');
    Object.entries({
      'top-label': 'порции',
      'serves-text': 'порция|порции|порций|порции',
      'fewer-name': 'Меньше',
      'more-name': 'Больше',
      'items-name': 'Продукты',
    }).forEach(([name, value]) => element.setAttribute(name, value));
    expect(text()).toContain('порции');
    expect(buttons(root)[0].getAttribute('aria-label')).toBe('Меньше');
    expect(buttons(root)[1].getAttribute('aria-label')).toBe('Больше');
    expect(root.querySelector('.items')?.getAttribute('aria-label')).toBe('Продукты');
    expect(seen).toEqual([]);
  });

  it('reads a wrong number as the default one', async () => {
    const { root } = await mountWidget('recipe-scale', { base: 'x', min: 'x', max: 'x' });
    expect(count(root)[0]).toBe('4');
    expect(rows(root)[0]?.[1]).toBe('500 g');
  });

  it('makes a list of the page a stop of the keyboard, so that it can be scrolled', async () => {
    const items = JSON.stringify(
      Array.from({ length: 6 }, (_, at) => ({ name: `n${at}`, amount: at })),
    );
    const { root } = await mountWidget('recipe-scale', { items });
    expect(rows(root)).toHaveLength(6);
    expect(root.querySelector('.items')?.getAttribute('tabindex')).toBe('0');
  });

  it('reads the custom properties that it documents', async () => {
    const { root } = await mountWidget('recipe-scale');
    const css = [...(root.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('');
    ['bg', 'fg', 'on-accent', 'font', 'radius', 'shadow'].forEach((name) =>
      expect(css, name).toContain(`var(--w-${name}`),
    );
  });
});
