// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { Menu } from '@dev/ui/menu';

const setUp = async (corner: 'bottom-left' | 'top-right' = 'top-right') => {
  const choose = vi.fn();
  const hide = vi.fn();
  const close = vi.fn();
  const menu = Menu({ corner, choose, hide, close });
  document.body.replaceChildren(menu);
  await Promise.resolve();
  const items = [...menu.querySelectorAll<HTMLButtonElement>('button')];
  const press = (key: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    (document.activeElement ?? menu).dispatchEvent(event);
    return event;
  };
  return { menu, items, choose, hide, close, press };
};

describe('the menu of the indicator', () => {
  it('offers the four corners, the one of now checked, and hiding', async () => {
    const { menu, items } = await setUp();
    expect(menu.getAttribute('role')).toBe('menu');
    expect(menu.getAttribute('data-corner')).toBe('top-right');
    expect(menu.getAttribute('aria-label')).toBe('ECMact dev tools');
    expect(
      items.map((item) => [
        item.textContent,
        item.getAttribute('role'),
        item.getAttribute('aria-checked'),
      ]),
    ).toEqual([
      ['Top left', 'menuitemradio', 'false'],
      ['Top right', 'menuitemradio', 'true'],
      ['Bottom left', 'menuitemradio', 'false'],
      ['Bottom right', 'menuitemradio', 'false'],
      ['Hide until restart', 'menuitem', null],
    ]);
    expect(items.every((item) => item.tabIndex === -1)).toBe(true);
    expect(document.activeElement).toBe(items[1]);
  });

  it('moves with the arrows, Home and End, around the ends', async () => {
    const { items, press } = await setUp();
    const at = () => items.indexOf(document.activeElement as HTMLButtonElement);
    expect(press('ArrowDown').defaultPrevented).toBe(true);
    expect(at()).toBe(2);
    press('End');
    expect(at()).toBe(4);
    press('ArrowDown');
    expect(at()).toBe(0);
    press('ArrowUp');
    expect(at()).toBe(4);
    press('Home');
    expect(at()).toBe(0);
  });

  it('closes on Escape back to the button and on Tab without it, and keeps its keys', async () => {
    const { close, press } = await setUp();
    const outside = vi.fn();
    document.addEventListener('keydown', outside);
    press('Escape');
    expect(close).toHaveBeenLastCalledWith(true);
    press('Tab');
    expect(close).toHaveBeenLastCalledWith(false);
    expect(press('a').defaultPrevented).toBe(false);
    expect(outside).not.toHaveBeenCalled();
    document.removeEventListener('keydown', outside);
  });

  it('keeps the menu of the browser off itself', async () => {
    const { items } = await setUp();
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    items[0]?.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('takes a corner or the hiding', async () => {
    const { items, choose, hide } = await setUp();
    items[2]?.click();
    expect(choose).toHaveBeenCalledWith('bottom-left');
    items[4]?.click();
    expect(hide).toHaveBeenCalledOnce();
  });
});
