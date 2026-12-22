import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineConsentCard, mostCategories, readCategories } from '@site/widgets/consentCard';
import { mountWidget } from '@tests/widgets/helpers';

defineConsentCard();

/** Replaces `fetch` and the storage with functions that fail the test (B01, B07): nothing leaves the widget. */
const noFetch = vi.fn(() => {
  throw new Error('consent-card must not use the network');
});
const noStorage = vi.fn(() => {
  throw new Error('consent-card must not use a storage');
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', noFetch);
  vi.stubGlobal('XMLHttpRequest', noFetch);
  vi.stubGlobal('navigator', { sendBeacon: noFetch });
  vi.stubGlobal('localStorage', new Proxy({}, { get: noStorage, set: noStorage }));
  vi.stubGlobal('sessionStorage', new Proxy({}, { get: noStorage, set: noStorage }));
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  expect(noStorage).not.toHaveBeenCalled();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/**
 * Reads the switches of the card.
 *
 * @param root - The shadow root.
 * @returns The buttons.
 */
const switches = (root: ShadowRoot) => [
  ...root.querySelectorAll<HTMLButtonElement>('[role="switch"]'),
];

/**
 * Presses the action and lets the card draw.
 *
 * @param root - The shadow root.
 */
const save = async (root: ShadowRoot) => {
  (root.querySelector('.cta .c-btn') as HTMLElement).click();
  await vi.advanceTimersByTimeAsync(0);
};

const own = JSON.stringify([
  { id: 'must', label: 'Needed', locked: true },
  { id: 'stats', label: 'Statistics', on: true },
  { id: 'ads', label: 'Adverts' },
]);

describe('the reader', () => {
  it('reads one to three categories with an id and a name each, each id once', () => {
    expect(readCategories(own)).toEqual([
      { id: 'must', label: 'Needed', locked: true, on: false },
      { id: 'stats', label: 'Statistics', locked: false, on: true },
      { id: 'ads', label: 'Adverts', locked: false, on: false },
    ]);
    expect(mostCategories).toBe(3);
  });

  it('reads nothing from a list that is not whole', () => {
    const one = { id: 'a', label: 'A' };
    [
      '',
      'x',
      '{}',
      '[]',
      JSON.stringify([{ label: 'A' }]),
      JSON.stringify([{ id: ' ', label: 'A' }]),
      JSON.stringify([{ id: 'a' }]),
      JSON.stringify([{ id: 'a', label: ' ' }]),
      JSON.stringify([{ id: 5, label: 'A' }]),
      JSON.stringify([one, one]),
      JSON.stringify([one, 5]),
      JSON.stringify([one, null]),
      JSON.stringify(Array.from({ length: 4 }, (_, at) => ({ id: `i${at}`, label: 'A' }))),
      JSON.stringify(Array.from({ length: 2000 }, (_, at) => ({ id: `i${at}`, label: 'A' }))),
    ].forEach((text) => expect(readCategories(text), text.slice(0, 40)).toBeUndefined());
  });
});

describe('<consent-card>', () => {
  it('shows the three categories of the study, the first locked and on (AC-04)', async () => {
    const { root, text } = await mountWidget('consent-card');
    expect(switches(root).map((s) => s.getAttribute('aria-label'))).toEqual([
      'Essential (always on)',
      'Analytics',
      'Marketing',
    ]);
    expect(switches(root).map((s) => s.getAttribute('aria-checked'))).toEqual([
      'true',
      'false',
      'false',
    ]);
    expect(text()).toContain('Only the cookies we really need.');
    expect(text()).toContain('GDPR');
    expect(text()).toContain('Save my choice');
  });

  it('has a switch that is a button with a role, and whose whole row is the target (AC-04)', async () => {
    const { root } = await mountWidget('consent-card');
    const first = switches(root)[1] as HTMLButtonElement;
    expect(first.localName).toBe('button');
    expect(first.type).toBe('button');
    first.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(first.getAttribute('aria-checked')).toBe('true');
    first.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(first.getAttribute('aria-checked')).toBe('false');
  });

  it('keeps the locked switch focusable, on and unavailable, and the press does nothing (AC-04)', async () => {
    const { root } = await mountWidget('consent-card');
    const locked = switches(root)[0] as HTMLButtonElement;
    expect(locked.disabled).toBe(false);
    expect(locked.getAttribute('aria-disabled')).toBe('true');
    expect(locked.getAttribute('aria-checked')).toBe('true');
    locked.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(locked.getAttribute('aria-checked')).toBe('true');
    expect(locked.getAttribute('aria-label')).toContain('always on');
  });

  it('sends `save` with the choices of every category, and says it was saved (AC-04)', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'consent-card',
      { categories: own },
      { save: (event) => seen.push(event.detail) },
    );
    expect(switches(root).map((s) => s.getAttribute('aria-checked'))).toEqual([
      'true',
      'true',
      'false',
    ]);
    switches(root)[2]?.click();
    switches(root)[1]?.click();
    await vi.advanceTimersByTimeAsync(0);
    await save(root);
    expect(seen).toEqual([{ choices: { must: true, stats: false, ads: true } }]);
    expect(root.querySelector('.cta .c-btn')?.textContent).toBe('Saved');
    expect(root.querySelector('[role="status"]')?.textContent).toBe('Saved');
    switches(root)[1]?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.cta .c-btn')?.textContent).toBe('Save my choice');
    expect(root.querySelector('[role="status"]')?.textContent).toBe('');
  });

  it('keeps the choices in the event only: nothing is stored, logged or sent (AC-05)', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { root } = await mountWidget('consent-card');
    switches(root)[1]?.click();
    await save(root);
    expect(log).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(document.cookie).toBe('');
  });

  it('shows the three of the study for categories that are not whole, with nothing thrown (AC-06)', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const bad of [
      'x',
      '[]',
      JSON.stringify([{ label: 'No id' }]),
      JSON.stringify([{ id: 'a' }]),
    ]) {
      const { root } = await mountWidget('consent-card', { categories: bad });
      expect(switches(root)).toHaveLength(3);
      expect(root.textContent).not.toContain('No id');
    }
    expect(error).not.toHaveBeenCalled();
  });

  it('follows a new list of categories and starts them over', async () => {
    const { element, root } = await mountWidget('consent-card');
    switches(root)[1]?.click();
    await vi.advanceTimersByTimeAsync(0);
    element.setAttribute('categories', own);
    await vi.advanceTimersByTimeAsync(0);
    expect(switches(root).map((s) => s.getAttribute('aria-checked'))).toEqual([
      'true',
      'true',
      'false',
    ]);
    element.setAttribute('categories', '');
    await vi.advanceTimersByTimeAsync(0);
    expect(switches(root)[1]?.getAttribute('aria-checked')).toBe('false');
  });

  it('keeps the same button, and the focus on it, when the choice is saved (AC-04)', async () => {
    const { root } = await mountWidget('consent-card');
    const before = root.querySelector('.cta .c-btn') as HTMLElement;
    before.focus();
    await save(root);
    const after = root.querySelector('.cta .c-btn') as HTMLElement;
    expect(after).toBe(before);
    expect(root.activeElement).toBe(before);
    expect(after.textContent).toBe(after.title);
    expect(after.textContent).not.toBe('Save my choice');
  });

  it('stands apart from the card body, and shortens a long name (AC-07)', async () => {
    const long = 'C'.repeat(90);
    const { root } = await mountWidget('consent-card', {
      categories: JSON.stringify([{ id: 'a', label: `<b>${long}</b>` }]),
      heading: 'H'.repeat(200),
    });
    expect(root.querySelector('b')).toBeNull();
    expect(root.querySelector('.card > .stamp')).not.toBeNull();
    expect(root.querySelector('.body .stamp')).toBeNull();
    expect(switches(root)[0]?.firstElementChild?.getAttribute('title')).toBe(`<b>${long}</b>`);
    expect(root.querySelector('.heading')?.getAttribute('title')).toBe('H'.repeat(200));
    expect(switches(root)[0]?.getAttribute('aria-label')).toBe(`<b>${long}</b>`);
  });

  it('changes the text for every word attribute, without a reload (W-2)', async () => {
    const { element, root } = await mountWidget('consent-card');
    const words: Record<string, () => string | null | undefined> = {
      'top-label': () => root.querySelector('.label')?.textContent,
      stamp: () => root.querySelector('.stamp')?.textContent,
      heading: () => root.querySelector('.heading')?.textContent,
      'locked-text': () => switches(root)[0]?.getAttribute('aria-label'),
      cta: () => root.querySelector('.cta .c-btn')?.textContent,
    };
    for (const [name, read] of Object.entries(words)) {
      element.setAttribute(name, `other ${name}`);
      await vi.advanceTimersByTimeAsync(0);
      expect(read(), name).toBe(
        name === 'locked-text' ? `Essential (other ${name})` : `other ${name}`,
      );
    }
    element.setAttribute('done-text', 'other done-text');
    await save(root);
    expect(root.querySelector('.cta .c-btn')?.textContent).toBe('other done-text');
  });

  it('keeps no timer and nothing after it is removed', async () => {
    const { element } = await mountWidget('consent-card');
    expect(vi.getTimerCount()).toBe(0);
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    '--w-bg',
    '--w-fg',
    '--w-accent',
    '--w-on-accent',
    '--w-font',
    '--w-radius',
    '--w-shadow',
  ])('reads %s in its stylesheet', async (name) => {
    const { element } = await mountWidget('consent-card');
    const sheet = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(sheet).toContain(`var(${name}`);
  });
});
