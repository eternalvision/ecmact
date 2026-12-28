// @vitest-environment happy-dom
import { signal } from 'ecmact';
import { describe, expect, it, vi } from 'vitest';
import { accessibleName, Indicator } from '@dev/ui/indicator';
import type { UpdateState } from '@dev/ui/updates';

describe('the accessible name', () => {
  it.each([
    [0, { updating: false }, 'ECMact dev tools'],
    [1, { updating: false }, 'ECMact dev tools, 1 error'],
    [2, { updating: false }, 'ECMact dev tools, 2 errors'],
    [100, { updating: false }, 'ECMact dev tools, 99+ errors'],
    [0, { updating: true }, 'ECMact dev tools, updating'],
    [0, { updating: false, updated: {} }, 'ECMact dev tools, updated'],
    [0, { updating: false, updated: { count: 1 } }, 'ECMact dev tools, updated 1 module'],
    [0, { updating: false, updated: { count: 3 } }, 'ECMact dev tools, updated 3 modules'],
    [2, { updating: true }, 'ECMact dev tools, 2 errors, updating'],
  ])('of %i errors and %o is "%s"', (errors, updates, name) => {
    expect(accessibleName(errors, updates)).toBe(name);
  });
});

const setUp = (shortcut?: string) => {
  const errors = signal(0);
  const updates = signal<UpdateState>({ updating: false });
  const corner = signal<'bottom-left' | 'top-right'>('bottom-left');
  const expanded = signal(false);
  const click = vi.fn();
  const menu = vi.fn();
  const drop = vi.fn();
  const button = Indicator({
    view: window,
    errors: () => errors.value,
    updates: () => updates.value,
    corner: () => corner.value,
    shortcut,
    expanded: () => expanded.value,
    click,
    menu,
    drop,
  });
  document.body.replaceChildren(button);
  return { button, errors, updates, corner, expanded, click, menu, drop };
};

describe('the indicator', () => {
  it('rests as one quiet button with its name, its corner and the panel closed', () => {
    const { button } = setUp('Ctrl+Shift+E');
    expect(button.localName).toBe('button');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.getAttribute('aria-label')).toBe('ECMact dev tools');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.getAttribute('aria-keyshortcuts')).toBe('Control+Shift+E');
    expect(button.getAttribute('data-corner')).toBe('bottom-left');
    expect(button.getAttribute('data-state')).toBe('rest');
    expect(button.querySelector('.badge, .hmr')).toBeNull();
  });

  it('says whether the panel is open', () => {
    const { button, expanded } = setUp();
    expanded.value = true;
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('says no shortcut when there is none', () => {
    expect(setUp().button.hasAttribute('aria-keyshortcuts')).toBe(false);
  });

  it('shows the errors, the update in flight and the update done by a shape', () => {
    const { button, errors, updates, corner } = setUp();
    errors.value = 120;
    expect(button.getAttribute('data-state')).toBe('errors');
    expect(button.querySelector('.badge')?.textContent).toBe('99+');
    expect(button.querySelector('.badge svg')).not.toBeNull();
    updates.value = { updating: true };
    expect(button.querySelector('.hmr svg.spin')).not.toBeNull();
    errors.value = 0;
    updates.value = { updating: false, updated: { count: 2 } };
    expect(button.getAttribute('data-state')).toBe('updated');
    expect(button.querySelector('.badge, .hmr')).toBeNull();
    updates.value = { updating: true };
    expect(button.getAttribute('data-state')).toBe('updating');
    corner.value = 'top-right';
    expect(button.getAttribute('data-corner')).toBe('top-right');
  });

  it('opens on a click, and the menu by a right click, Shift+F10 and the menu key', () => {
    const { button, click, menu } = setUp();
    button.click();
    expect(click).toHaveBeenCalledOnce();

    const context = new MouseEvent('contextmenu', { cancelable: true });
    button.dispatchEvent(context);
    expect(context.defaultPrevented).toBe(true);
    for (const init of [{ key: 'F10', shiftKey: true }, { key: 'ContextMenu' }]) {
      const event = new KeyboardEvent('keydown', { ...init, cancelable: true });
      button.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    }
    expect(menu).toHaveBeenCalledTimes(3);

    for (const init of [{ key: 'F10' }, { key: 'a', shiftKey: true }]) {
      const event = new KeyboardEvent('keydown', { ...init, cancelable: true });
      button.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
    expect(menu).toHaveBeenCalledTimes(3);
  });
});
