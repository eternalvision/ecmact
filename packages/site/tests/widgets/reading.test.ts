import { afterEach, describe, expect, it, vi } from 'vitest';
import { reading } from '@site/widgets/reading';

afterEach(() => {
  vi.unstubAllGlobals();
});

/**
 * Makes an element with a number of words, a height and a place in the window.
 *
 * @param words - How many words it holds.
 * @param height - Its height.
 * @param top - Where its top is in the window.
 * @returns The element.
 */
const element = (words: number, height: number, top: number) => {
  const node = document.createElement('article');
  node.textContent = Array.from({ length: words }, () => 'word').join(' \n ');
  node.getBoundingClientRect = () => ({ top, height }) as DOMRect;
  return node;
};

/** Gives the window a height. */
const windowHeight = (height: number) => {
  vi.stubGlobal('innerHeight', height);
};

describe('the reading maths', () => {
  it('gives the share of the element that was scrolled past and the minutes left', () => {
    windowHeight(500);
    expect(reading(element(1000, 1500, 0), 200)).toEqual({ share: 0, left: 5, total: 5 });
    expect(reading(element(1000, 1500, -500), 200)).toEqual({ share: 0.5, left: 3, total: 5 });
    expect(reading(element(1000, 1500, -1000), 200)).toEqual({ share: 1, left: 0, total: 5 });
  });

  it('counts less than a pixel left to scroll as the end, for a height with a fraction', () => {
    windowHeight(800);
    expect(reading(element(1000, 5000.4, -4200), 200).share).toBe(1);
    expect(reading(element(1000, 5000.4, -4199), 200).share).toBeLessThan(1);
  });

  it('keeps the share between nothing and all, before the element and past it', () => {
    windowHeight(500);
    expect(reading(element(400, 1500, 800), 200).share).toBe(0);
    expect(reading(element(400, 1500, -5000), 200).share).toBe(1);
  });

  it('counts a `wpm` of 0, a negative one and one that is no number as 200', () => {
    windowHeight(500);
    [0, -5, Number.NaN, Infinity].forEach((wpm) =>
      expect(reading(element(1000, 1500, 0), wpm).total).toBe(5),
    );
    expect(reading(element(1000, 1500, 0), 100).total).toBe(10);
  });

  it('gives the read state for an element that is missing, empty or not taller than the window', () => {
    windowHeight(500);
    expect(reading(null, 200)).toEqual({ share: 1, left: 0, total: 0 });
    expect(reading(element(0, 1500, 0), 200)).toEqual({ share: 1, left: 0, total: 0 });
    expect(reading(element(100, 500, 800), 200)).toEqual({ share: 1, left: 0, total: 1 });
    expect(reading(element(100, 0, 0), 200)).toEqual({ share: 1, left: 0, total: 1 });
  });
});
