import { afterEach, describe, expect, it, vi } from 'vitest';
import { foldCard, foldKey } from '@site/ui/foldCard';

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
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
 * Puts a card in the page.
 *
 * @returns The card, its button and a function that reads what the button says.
 */
const show = () => {
  const card = foldCard({
    name: 'demo',
    title: 'Demo',
    note: 'Here',
    openOn: '(width > 1px)',
    body: 'Content',
  });
  document.body.append(card.element);
  const head = card.element.querySelector<HTMLButtonElement>('.fold-head')!;
  return { card, head, open: () => head.getAttribute('aria-expanded') };
};

describe('foldCard', () => {
  it('names its content on the button and hides it while folded', () => {
    stubWidth(false);
    const { card, head, open } = show();
    expect(open()).toBe('false');
    expect(card.element.dataset.open).toBe('false');
    expect(head.querySelector('.fold-note')?.textContent).toBe('Here');
    const body = card.element.querySelector<HTMLElement>('.fold-body')!;
    expect(head.getAttribute('aria-controls')).toBe(body.id);
    expect(body.hidden).toBe(true);
    head.click();
    expect(open()).toBe('true');
    expect(body.hidden).toBe(false);
  });

  it('follows the width until the visitor chooses, then keeps the choice for the session', () => {
    const width = stubWidth(true);
    const first = show();
    expect(first.open()).toBe('true');
    width.set(false);
    expect(first.open()).toBe('false');
    first.head.click();
    width.set(true);
    width.set(false);
    expect(first.open()).toBe('true');
    expect(sessionStorage.getItem(foldKey('demo'))).toBe('open');
    first.head.click();
    width.set(true);
    expect(first.open()).toBe('false');
    expect(show().open()).toBe('false');
  });

  it('listens to the width only while it is in the page, without waiting for a change to stop', () => {
    const width = stubWidth(true);
    const { card } = show();
    expect(width.listeners.size).toBe(1);
    card.element.remove();
    expect(width.listeners.size).toBe(0);
    width.set(false);
    expect(card.open.value).toBe(true);
  });

  it('folds without keeping a choice, drops a kept open and leaves a kept folded', () => {
    const width = stubWidth(false);
    const { card, head } = show();
    head.click();
    expect(sessionStorage.getItem(foldKey('demo'))).toBe('open');
    card.fold();
    expect(card.open.value).toBe(false);
    expect(sessionStorage.getItem(foldKey('demo'))).toBeNull();
    width.set(true);
    expect(card.open.value).toBe(true);
    card.set(false);
    card.fold();
    expect(sessionStorage.getItem(foldKey('demo'))).toBe('folded');
  });

  it('works for the page where the storage throws', () => {
    stubWidth(true);
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    const { card, head, open } = show();
    expect(open()).toBe('true');
    head.click();
    expect(open()).toBe('false');
    head.click();
    card.fold();
    expect(open()).toBe('false');
  });
});
