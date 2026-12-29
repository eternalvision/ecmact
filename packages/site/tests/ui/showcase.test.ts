import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { widgets } from '@site/content/widgets';
import { widgetScriptAddress } from '@site/lib/widgetScript';
import { draw, fanElement, fanSize, fanWidgets, loadWhenNear } from '@site/ui/showcase';
import { tileOf } from '@site/ui/deckPage';

const scripts = () =>
  [...document.querySelectorAll('script')].filter(
    (element) => element.getAttribute('src') === widgetScriptAddress(),
  );

beforeEach(() => {
  document.body.replaceChildren();
});

afterEach(() => {
  vi.unstubAllGlobals();
  scripts().forEach((element) => element.remove());
});

describe('what can stand on the fan', () => {
  it('is every widget that is a card itself, and none that needs a tile', () => {
    expect(fanWidgets.map((row) => row.tag)).toEqual(
      widgets.filter((row) => !tileOf(row)).map((row) => row.tag),
    );
    expect(fanWidgets).toHaveLength(22);
  });

  it('is the element itself, with the attributes the gallery gives it', () => {
    const row = fanWidgets.find((entry) => entry.tag === 'cart-chip')!;
    const element = fanElement(row);
    expect(element.localName).toBe('cart-chip');
    expect([...element.attributes].map((attribute) => attribute.name)).toEqual(
      expect.arrayContaining(Object.keys(row.gallery)),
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
