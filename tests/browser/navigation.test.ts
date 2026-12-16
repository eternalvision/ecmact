import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/** The mode of scroll restoration, the position and the address that a test of this file starts from. */
const start = { mode: history.scrollRestoration, address: '', x: 0, y: 0 };

/**
 * Waits for the next `popstate` of the window.
 *
 * @returns The state of the entry that the history moved to.
 */
const popped = () =>
  new Promise<unknown>((done) => {
    window.addEventListener('popstate', (event) => done(event.state), { once: true });
  });

beforeEach(() => {
  start.mode = history.scrollRestoration;
  start.address = location.pathname + location.search + location.hash;
  start.x = window.scrollX;
  start.y = window.scrollY;
  document.body.style.margin = '0';
  document.body.style.height = '3000px';
});

afterEach(() => {
  history.scrollRestoration = start.mode;
  history.replaceState(null, '', start.address);
  document.body.style.cssText = '';
  window.scrollTo(start.x, start.y);
});

describe('the window of the test page', () => {
  it('scrolls, adds an entry and goes back, so that a test can drive the router on it', async () => {
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 800);
    expect(window.scrollY).toBe(800);

    history.pushState({ page: 2 }, '', '/navigation-spike');
    window.scrollTo(0, 0);
    expect(window.scrollY).toBe(0);

    const back = popped();
    history.back();
    expect(await back).toBeNull();
    expect(location.pathname).toBe(start.address.split(/[?#]/)[0]);
    expect(window.scrollY).toBe(0);

    window.scrollTo(0, 800);
    expect(window.scrollY).toBe(800);
  });
});
