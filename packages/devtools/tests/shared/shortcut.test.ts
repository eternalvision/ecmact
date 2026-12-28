import { describe, expect, it } from 'vitest';
import { formatShortcut, matchesShortcut, parseShortcut } from '@dev/shared/shortcut';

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

it('writes a shortcut in one form, the modifiers in one order', () => {
  expect(formatShortcut(parseShortcut('e+alt') ?? parseShortcut('alt+shift+e')!)).toBe(
    'Alt+Shift+E',
  );
  expect(formatShortcut(parseShortcut('meta+shift+alt+ctrl+1')!)).toBe('Ctrl+Alt+Shift+Meta+1');
});

describe('matching a key press', () => {
  const press = (init: Partial<Parameters<typeof matchesShortcut>[0]>) => ({
    altKey: true,
    shiftKey: true,
    ctrlKey: false,
    metaKey: false,
    key: 'E',
    code: 'KeyE',
    ...init,
  });
  const shortcut = parseShortcut('Alt+Shift+E')!;

  it.each([
    ['a US layout', {}],
    ['a Russian layout', { key: 'У' }],
    ['the accent of macOS', { key: '´' }],
    ['a dead key', { key: 'Dead' }],
    ['Dvorak, by the key alone', { code: 'KeyD', key: 'e' }],
  ])('matches %s', (_name, init) => {
    expect(matchesShortcut(press(init), shortcut)).toBe(true);
  });

  it.each([
    ['without Alt', { altKey: false }],
    ['without Shift', { shiftKey: false }],
    ['with Ctrl, as AltGr', { ctrlKey: true }],
    ['with Meta', { metaKey: true }],
    ['another key', { key: 'R', code: 'KeyR' }],
  ])('does not match %s', (_name, init) => {
    expect(matchesShortcut(press(init), shortcut)).toBe(false);
  });

  it('matches a digit by its place', () => {
    expect(
      matchesShortcut(press({ key: '!', code: 'Digit1' }), parseShortcut('Alt+Shift+1')!),
    ).toBe(true);
  });
});
