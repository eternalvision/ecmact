import type { Signal } from 'ecmact';
import { whileConnected } from '@site/lib/whileConnected';

/** The key under which the pause controls of the site keep their choice. */
export const motionKey = 'ecmact-site-motion';

const reducedQuery = '(prefers-reduced-motion: reduce)';

/** The share of the fan under which its cards still lie on each other, so that a covered card is not a target. */
const stackedBelow = 0.7;

/**
 * The progress of an element that moves up the window: 0 while its top is at the bottom edge, 1 when it has risen
 * 90% of the window height (section 7.5).
 *
 * @param top - The distance of the top of the element from the top of the window.
 * @param height - The height of the window.
 * @returns A number from 0 to 1.
 */
export const progress = (top: number, height: number) =>
  Math.min(1, Math.max(0, (height - top) / (0.9 * height)));

/**
 * Tells whether a word of the reveal is lit: word `index` of `total` (counted from 0) lights when
 * `index / total < 1.25 progress - 0.15`, so the words light one after another in reading order.
 *
 * @param index - The place of the word.
 * @param total - The number of words.
 * @param value - The progress of the paragraph.
 * @returns `true` when the word is lit.
 */
export const isLit = (index: number, total: number, value: number) =>
  index / total < 1.25 * value - 0.15;

/**
 * The share of the fan that is open at a progress: 0 is a stack, 1 is the fan laid open.
 *
 * @param value - The progress of the fan.
 * @returns A number from 0 to 1.
 */
export const fanOpen = (value: number) => Math.min(1, Math.max(0, 1.4 * value - 0.2));

/**
 * How far the code card of the hero still lies back at a scroll position: 1 at the top of the page, 0 after the page
 * has gone up 40% of the window height, linear between.
 *
 * @param scrolled - The distance the page has gone up.
 * @param height - The height of the window.
 * @returns A number from 0 to 1.
 */
export const tiltOf = (scrolled: number, height: number) =>
  Math.min(1, Math.max(0, 1 - scrolled / (0.4 * height)));

/** The event of the window that says the pause choice was changed, in this tab or in another one. */
export const motionEvent = 'ecmact-site-motion-change';

/**
 * Reads the choice of the pause control. A storage that cannot be reached reads as "not paused".
 *
 * @returns `true` when the motion was paused.
 */
export const readPaused = () => {
  try {
    return localStorage.getItem(motionKey) === 'paused';
  } catch {
    return false;
  }
};

/**
 * Keeps the choice of the pause control. A storage that cannot be reached keeps nothing, so the choice lasts for the
 * visit only.
 *
 * @param paused - `true` when the motion is paused.
 */
export const writePaused = (paused: boolean) => {
  try {
    if (paused) localStorage.setItem(motionKey, 'paused');
    else localStorage.removeItem(motionKey);
  } catch {
    // The choice lasts for this visit only.
  }
  window.dispatchEvent(new CustomEvent(motionEvent, { detail: paused }));
};

/**
 * Tells the controls of this tab that another tab changed the pause choice. The site listens once, here, so the dock,
 * the stage and the gradient agree.
 *
 * @param event - The change of the storage.
 */
const onStorage = (event: StorageEvent) => {
  if (event.key !== motionKey && event.key !== null) return;
  window.dispatchEvent(new CustomEvent(motionEvent, { detail: readPaused() }));
};

window.addEventListener('storage', onStorage);

/**
 * Keeps a pause control in step with the others: a choice made on one of them reaches the signal of this one. It
 * listens only while the element that it returns is in the page.
 *
 * @param paused - What the control shows.
 * @returns The element to put beside the control.
 */
export const followPause = (paused: Signal<boolean>) =>
  whileConnected(() => {
    /**
     * Takes the choice over.
     *
     * @param event - The event, whose detail is the choice.
     */
    const onPause = (event: Event) => {
      paused.value = (event as CustomEvent<boolean>).detail;
    };
    window.addEventListener(motionEvent, onPause);
    return () => {
      window.removeEventListener(motionEvent, onPause);
    };
  });

/**
 * Finds a part of the page that the motion needs.
 *
 * @param root - The page.
 * @param selector - The selector of the part.
 * @returns The element.
 * @throws {Error} If the page has no such part.
 */
const part = (root: HTMLElement, selector: string) => {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`The motion needs ${selector} on the page`);
  return element;
};

/**
 * Drives the scroll motion of the home page: lights the words of the reveal and opens the fan by the scroll
 * position, forward and back, and lets the closing call rise once when it first enters the window. A scroll or a
 * resize asks for one frame, and the frame reads the layout once and writes only classes and two custom properties (the open share of the fan and the tilt of the code card, which stands
 * upright as the page goes up).
 *
 * Where the browser has no `IntersectionObserver`, and while `prefers-reduced-motion: reduce` holds, nothing
 * changes: the page keeps the markup it was built with, every word lit, the fan open, the code card upright and the
 * closing call in place.
 *
 * @param root - The page, holding `.reveal`, `.cards`, `.closing` and the `.float` card of the hero.
 * @returns The function that stops the motion and puts the page back in its final state.
 */
export const startMotion = (root: HTMLElement) => {
  const media = window.matchMedia(reducedQuery);
  const paragraph = part(root, '.reveal p');
  const words = [...paragraph.querySelectorAll<HTMLElement>('span')];
  const cards = part(root, '.cards');
  const closing = part(root, '.closing');
  const float = part(root, '.float');
  let tilt = 0;
  let live = false;
  let pending = 0;
  let lit = words.length;
  let open = 1;
  let focused = false;
  let byPointer = false;
  let observer: IntersectionObserver | undefined;

  /**
   * Draws the words, the fan and the tilt of the code card for the current scroll position. The layout is read once,
   * before anything is written.
   */
  const draw = () => {
    pending = 0;
    const height = window.innerHeight;
    const wordsTop = paragraph.getBoundingClientRect().top;
    const fanTop = cards.getBoundingClientRect().top;
    const scrolled = window.scrollY;
    const end = scrolled + height >= document.documentElement.scrollHeight - 2;
    const count = words.filter((_, index) =>
      isLit(index, words.length, end ? 1 : progress(wordsTop, height)),
    ).length;
    if (count !== lit) {
      lit = count;
      words.forEach((word, index) => word.classList.toggle('on', index < count));
    }
    const lean = Math.round(1000 * tiltOf(scrolled, height)) / 1000;
    if (lean !== tilt) {
      tilt = lean;
      float.style.setProperty('--tilt', String(lean));
    }
    const share = focused ? 1 : fanOpen(end ? 1 : progress(fanTop, height));
    if (share !== open) {
      open = share;
      cards.style.setProperty('--open', String(share));
      cards.toggleAttribute('data-stacked', share < stackedBelow);
    }
  };

  /**
   * Asks for one frame, unless one is already asked for.
   */
  const schedule = () => {
    if (!pending) pending = requestAnimationFrame(draw);
  };

  /**
   * Opens the fan at once when focus enters it.
   */
  const onFocusIn = () => {
    if (byPointer) {
      byPointer = false;
      return;
    }
    focused = true;
    if (pending) cancelAnimationFrame(pending);
    draw();
  };

  /**
   * Notes that focus is about to come from a press, so that the fan does not move from under the pointer before the
   * press ends and the click reaches the card.
   */
  const onPointerDown = () => {
    byPointer = true;
  };

  /**
   * Notes that the press is over, so that focus that comes later comes from the keyboard.
   */
  const onPointerEnd = () => {
    byPointer = false;
  };

  /**
   * Lets the fan follow the scroll again when focus leaves it.
   *
   * @param event - The event.
   */
  const onFocusOut = (event: FocusEvent) => {
    if (cards.contains(event.relatedTarget as Node | null)) return;
    focused = false;
    schedule();
  };

  /**
   * Lets the closing call rise the first time it is in the window.
   *
   * @param entries - What the observer saw.
   */
  const onSeen = (entries: IntersectionObserverEntry[]) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    closing.dataset.rise = 'in';
    observer?.disconnect();
  };

  /**
   * Starts following the scroll.
   */
  const engage = () => {
    if (live) return;
    live = true;
    root.dataset.motion = 'live';
    if (closing.dataset.rise !== 'in') {
      closing.dataset.rise = 'wait';
      observer = new IntersectionObserver(onSeen);
      observer.observe(closing);
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    cards.addEventListener('pointerdown', onPointerDown);
    cards.addEventListener('pointerup', onPointerEnd);
    cards.addEventListener('pointercancel', onPointerEnd);
    cards.addEventListener('focusin', onFocusIn);
    cards.addEventListener('focusout', onFocusOut);
    draw();
  };

  /**
   * Stops following the scroll and puts the page in its final state.
   */
  const release = () => {
    if (!live) return;
    live = false;
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    cards.removeEventListener('pointerdown', onPointerDown);
    cards.removeEventListener('pointerup', onPointerEnd);
    cards.removeEventListener('pointercancel', onPointerEnd);
    cards.removeEventListener('focusin', onFocusIn);
    cards.removeEventListener('focusout', onFocusOut);
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    observer?.disconnect();
    delete root.dataset.motion;
    delete closing.dataset.rise;
    words.forEach((word) => word.classList.add('on'));
    float.style.removeProperty('--tilt');
    tilt = 0;
    cards.style.removeProperty('--open');
    cards.removeAttribute('data-stacked');
    lit = words.length;
    open = 1;
    focused = false;
    byPointer = false;
  };

  /**
   * Follows the preference: the motion runs only where the visitor allows it and the browser can do it.
   */
  const follow = () => {
    if (!media.matches && typeof IntersectionObserver === 'function') engage();
    else release();
  };

  media.addEventListener('change', follow);
  follow();
  return () => {
    media.removeEventListener('change', follow);
    release();
  };
};
