import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { widgets } from '@site/content/widgets';
import { demos } from '@site/demos/index';
import { widgetScriptAddress } from '@site/lib/widgetScript';
import { draw, fanSize, loadWhenNear, pieces, Showcase } from '@site/ui/showcase';
import { disposeRouters, makeRouter } from '@tests/helpers';

const widgetPiece = (tag: string) => ({ widget: widgets.find((row) => row.tag === tag)! });

const scripts = () =>
  [...document.querySelectorAll('script')].filter(
    (element) => element.getAttribute('src') === widgetScriptAddress(),
  );

beforeEach(() => {
  document.body.replaceChildren();
});

afterEach(() => {
  vi.unstubAllGlobals();
  disposeRouters();
  scripts().forEach((element) => element.remove());
});

describe('what can stand on the fan', () => {
  it('is every widget of the gallery and every example that runs on its own', () => {
    expect(pieces.flatMap((piece) => ('widget' in piece ? [piece.widget.tag] : []))).toEqual(
      widgets.map((row) => row.tag),
    );
    expect(pieces.flatMap((piece) => ('demo' in piece ? [piece.demo.id] : []))).toEqual(
      demos.filter((demo) => !demo.open).map((demo) => demo.id),
    );
  });
});

describe('draw', () => {
  it('takes as many as asked, none twice, by the numbers it is given', () => {
    const numbers = [0, 0.99, 0.5];
    expect(draw(['a', 'b', 'c', 'd'], 3, () => numbers.shift()!)).toEqual(['a', 'd', 'c']);
  });

  it('takes no more than there is, and leaves the list as it was', () => {
    const from = ['a', 'b'];
    expect(draw(from, fanSize).sort()).toEqual(['a', 'b']);
    expect(from).toEqual(['a', 'b']);
  });
});

describe('Showcase', () => {
  it('shows a widget, inert, under the link to its entry in the gallery', () => {
    const card = Showcase(makeRouter('/'), widgetPiece('cart-chip'));
    expect(card.getAttribute('data-kind')).toBe('widget');
    const preview = card.querySelector('.showcase-preview')!;
    expect(preview.hasAttribute('inert')).toBe(true);
    expect(preview.getAttribute('aria-hidden')).toBe('true');
    expect(preview.querySelector('cart-chip')).not.toBeNull();
    const link = card.querySelector('a')!;
    expect(link.getAttribute('href')).toBe('/widgets#cart-chip');
    expect(link.getAttribute('aria-label')).toBe('<cart-chip>');
    expect(card.querySelector('.showcase-name')).toBeNull();
  });

  it('puts a widget that is no card on the ground of its tile, with what the page puts beside it', () => {
    const card = Showcase(makeRouter('/'), widgetPiece('toast-stack'));
    const tile = card.querySelector('.deck-tile')!;
    expect(tile.querySelector('toast-stack')).not.toBeNull();
    expect(tile.querySelector('.deck-notify')).not.toBeNull();
  });

  it('shows an example that runs, named, under the link to it on the page of the examples', () => {
    const demo = demos.find((entry) => entry.id === 'exposure')!;
    const card = Showcase(makeRouter('/'), { demo });
    expect(card.getAttribute('data-kind')).toBe('example');
    expect(card.querySelector('.showcase-fit')!.childElementCount).toBe(1);
    expect(card.querySelector('.showcase-name')!.textContent).toBe(demo.title);
    expect(card.querySelector('a')!.getAttribute('href')).toBe('/examples#exposure');
  });

  it('names an example that has no text of its own by its title', () => {
    const demo = { ...demos.find((entry) => entry.id === 'exposure')!, id: 'unlisted' };
    const card = Showcase(makeRouter('/'), { demo });
    expect(card.querySelector('.showcase-name')!.textContent).toBe(demo.title);
  });

  it('keeps the preview inside the card by scaling it, once both have a size', () => {
    let resize = () => {};
    const observed: Element[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe(element: Element) {
          observed.push(element);
        }
      },
    );
    const card = Showcase(makeRouter('/'), widgetPiece('cart-chip'));
    const fit = card.querySelector<HTMLElement>('.showcase-fit')!;
    expect(observed).toEqual([card, fit]);
    const size = (element: Element, width: number, height: number) => {
      Object.defineProperty(element, 'offsetWidth', { configurable: true, value: width });
      Object.defineProperty(element, 'offsetHeight', { configurable: true, value: height });
    };
    resize();
    expect(fit.style.getPropertyValue('--fit')).toBe('');
    size(card, 130, 296);
    size(fit, 260, 360);
    resize();
    expect(fit.style.getPropertyValue('--fit')).toBe('0.5');
  });

  it('leaves the scale to the style sheet where the size cannot be watched', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const card = Showcase(makeRouter('/'), widgetPiece('cart-chip'));
    expect(card.querySelector<HTMLElement>('.showcase-fit')!.style.length).toBe(0);
  });
});

describe('loadWhenNear', () => {
  it('asks for the script of the widgets only when the fan comes near', () => {
    let seen = (_near: boolean) => {};
    const disconnect = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          seen = (near) => callback([{ isIntersecting: near }]);
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    loadWhenNear(document.createElement('section'));
    seen(false);
    expect(scripts()).toHaveLength(0);
    seen(true);
    expect(scripts()).toHaveLength(1);
    expect(disconnect).toHaveBeenCalled();
  });

  it('asks at once where nothing can tell that the fan is near', () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    loadWhenNear(document.createElement('section'));
    expect(scripts()).toHaveLength(1);
  });
});
