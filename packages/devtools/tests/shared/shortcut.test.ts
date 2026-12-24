import { describe, expect, it } from 'vitest';
import { parseShortcut } from '@dev/shared/shortcut';

describe('parseShortcut', () => {
  it('reads the default', () => {
    expect(parseShortcut('Alt+Shift+E')).toEqual({
      alt: true,
      shift: true,
      ctrl: false,
      meta: false,
      key: 'E',
    });
  });

  it('ignores case and takes every modifier in any order', () => {
    expect(parseShortcut('meta+CTRL+shift+alt+k')).toEqual({
      alt: true,
      shift: true,
      ctrl: true,
      meta: true,
      key: 'K',
    });
    expect(parseShortcut('Ctrl+7')?.key).toBe('7');
  });

  it.each([
    'Alt+Shift',
    'E',
    'Alt+Shift+F1',
    '',
    'Alt++E',
    'Alt+E+Shift',
    'Alt+Alt+E',
    'Cmd+E',
    'Alt+ß',
    'Alt + E',
  ])('refuses %j', (value) => {
    expect(parseShortcut(value)).toBeUndefined();
  });
});
