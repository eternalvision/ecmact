import { afterEach, describe, expect, it, vi } from 'vitest';
import { openWhen } from '@site/lib/disclosure';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

/**
 * Replaces matchMedia with one whose answer the test controls.
 *
 * @param matches - Whether the query matches.
 * @returns The listeners and a function that changes the answer.
 */
const stubWidth = (matches: boolean) => {
  const listeners = new Set<() => void>();
  const query = {
    matches,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal('matchMedia', () => query);
  return {
    listeners,
    set: (value: boolean) => {
      query.matches = value;
      [...listeners].forEach((listener) => listener());
    },
  };
};

/**
 * Builds a details element with a summary, in the page.
 *
 * @returns The details element.
 */
const make = () => {
  const element = document.createElement('details');
  element.append(document.createElement('summary'));
  document.body.append(element);
  return element;
};

describe('openWhen', () => {
  it('keeps the details open when the summary is clicked while the query matches, and lets it toggle otherwise', () => {
    const width = stubWidth(true);
    const element = make();
    openWhen(element, '(width > 1099px)');
    const click = new MouseEvent('click', { cancelable: true, bubbles: true });
    element.querySelector('summary')!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    width.set(false);
    const second = new MouseEvent('click', { cancelable: true, bubbles: true });
    element.querySelector('summary')!.dispatchEvent(second);
    expect(second.defaultPrevented).toBe(false);
  });

  it('opens the details while the query matches and takes the summary out of the tab order', () => {
    stubWidth(true);
    const element = make();
    openWhen(element, '(min-width: 1100px)');
    expect(element.open).toBe(true);
    expect(element.querySelector('summary')?.getAttribute('tabindex')).toBe('-1');
  });

  it('closes the details and gives the summary back to the keyboard when it does not match', () => {
    stubWidth(false);
    const element = make();
    element.open = true;
    element.querySelector('summary')!.setAttribute('tabindex', '-1');
    openWhen(element, '(min-width: 1100px)');
    expect(element.open).toBe(false);
    expect(element.querySelector('summary')?.hasAttribute('tabindex')).toBe(false);
  });

  it('follows the width, and stops once the element has left the page', () => {
    const width = stubWidth(true);
    const element = make();
    openWhen(element, '(min-width: 1100px)');
    width.set(false);
    expect(element.open).toBe(false);
    width.set(true);
    expect(element.open).toBe(true);
    element.remove();
    width.set(false);
    expect(width.listeners.size).toBe(0);
    expect(element.open).toBe(true);
  });
});
