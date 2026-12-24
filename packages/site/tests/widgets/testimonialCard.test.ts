import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineTestimonialCard, readRating } from '@site/widgets/testimonialCard';
import { mountWidget } from '@tests/widgets/helpers';

defineTestimonialCard();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('testimonial-card must not use the network');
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

const given = { quote: 'It paid for itself in a week.', name: 'Ada', role: 'Founder' };

/**
 * Reads the stars.
 *
 * @param root - The shadow root.
 * @returns The element, or `null` when there are none.
 */
const stars = (root: ShadowRoot) => root.querySelector('.stars');

/**
 * Reads the line of who said it.
 *
 * @param root - The shadow root.
 * @returns The text, or `undefined` when there is none.
 */
const who = (root: ShadowRoot) => root.querySelector('.who')?.textContent;

describe('the reader', () => {
  it('reads a rating as a whole number from 1 to 5, or 0', () => {
    expect([' 1', '3', '5'].map(readRating)).toEqual([1, 3, 5]);
    ['', '0', '6', '4.5', '-1', 'five'].forEach((text) => expect(readRating(text), text).toBe(0));
  });
});

describe('<testimonial-card>', () => {
  it('shows the template of the board, in brackets and with its five stars, without a quote', async () => {
    for (const attributes of [{}, { quote: '  ', name: 'Ada', rating: '2' }] as Record<
      string,
      string
    >[]) {
      const { root, text } = await mountWidget('testimonial-card', attributes);
      expect(text()).toContain('testimonial');
      expect(root.querySelector('.quote')?.textContent).toBe(
        '[A sentence your customer really said]',
      );
      expect(who(root)).toBe('[NAME], [ROLE]');
      expect(stars(root)?.textContent).toBe('★★★★★');
      // the stars of the template claim nothing to a screen reader.
      expect(stars(root)?.getAttribute('aria-hidden')).toBe('true');
      document.body.replaceChildren();
    }
  });

  it('shows the given quote, and no star without a rating (AC-03)', async () => {
    const { root } = await mountWidget('testimonial-card', given);
    expect(root.querySelector('.quote')?.textContent).toBe(given.quote);
    expect(who(root)).toBe('Ada, Founder');
    expect(stars(root)).toBeNull();
    expect(root.textContent).not.toContain('[');
  });

  it('shows stars with a rating, and says how many of five', async () => {
    const { element, root } = await mountWidget('testimonial-card', { ...given, rating: '4' });
    expect(stars(root)?.textContent).toBe('★★★★☆');
    expect(stars(root)?.getAttribute('role')).toBe('img');
    expect(stars(root)?.getAttribute('aria-label')).toBe('4 of 5 stars');
    element.setAttribute('rating', '9');
    expect(stars(root)).toBeNull();
  });

  it('leaves out what a given quote does not have', async () => {
    const { element, root } = await mountWidget('testimonial-card', { quote: 'Yes.' });
    expect(who(root)).toBeUndefined();
    element.setAttribute('role', 'Buyer');
    expect(who(root)).toBe('Buyer');
    element.setAttribute('name', 'Kim');
    expect(who(root)).toBe('Kim, Buyer');
  });

  it('keeps a long quote whole in the title, in a smaller size (AC-06)', async () => {
    for (const [length, size] of [
      [40, ''],
      [120, 'mid'],
      [220, 'long'],
      [400, 'longest'],
    ] as const) {
      const quote = 'word '.repeat(80).slice(0, length).trim();
      const { root } = await mountWidget('testimonial-card', { quote });
      const node = root.querySelector('.quote') as HTMLElement;
      expect(node.textContent).toBe(quote);
      expect(node.title).toBe(quote);
      expect(node.className.replace(/quote|clamp/g, '').trim()).toBe(size);
      document.body.replaceChildren();
    }
  });

  it('takes its words from the attributes, as text', async () => {
    const { root, text } = await mountWidget('testimonial-card', {
      'top-label': 'said',
      'rating-name': '<b>{n}</b>/5',
      quote: '<i>Good</i>',
      rating: '5',
    });
    expect(text()).toContain('said');
    expect(root.querySelector('.quote')?.textContent).toBe('<i>Good</i>');
    expect(stars(root)?.getAttribute('aria-label')).toBe('<b>5</b>/5');
    expect(root.querySelector('b, i')).toBeNull();
  });

  it('reads the custom properties that it documents, and cuts its notches inside `@supports`', async () => {
    const { root } = await mountWidget('testimonial-card');
    const css = [...(root.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('');
    ['bg', 'fg', 'font', 'display', 'radius', 'shadow'].forEach((name) =>
      expect(css, name).toContain(`var(--w-${name}`),
    );
    expect(css).toContain('@supports');
    expect(root.querySelector('.paper > .card')).not.toBeNull();
  });
});
