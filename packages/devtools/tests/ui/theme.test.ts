// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createStorage } from '@dev/shared/storage';
import { palettes, resolveTheme, tokens, watchTheme, type Palette } from '@dev/ui/theme';

beforeEach(() => {
  localStorage.clear();
});

/** The channels of `#rrggbb`. */
const channels = (colour: string): number[] =>
  [1, 3, 5].map((at) => parseInt(colour.slice(at, at + 2), 16));

/** The relative luminance of WCAG. */
const luminance = (colour: number[]): number =>
  colour
    .map((value) => value / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
    .reduce((sum, value, at) => sum + value * [0.2126, 0.7152, 0.0722][at]!, 0);

/** The contrast of two colours of WCAG. */
const contrast = (first: number[], second: number[]): number => {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light! + 0.05) / (dark! + 0.05);
};

/** The row of the selection: a fifth of the accent over the panel, as the board mixes it. */
const selected = (palette: Palette): number[] =>
  channels(palette.hot).map((value, at) => value * 0.2 + channels(palette.panel)[at]! * 0.8);

/** Every pair of a palette that carries text, with the ground it stands on. */
const texts = (palette: Palette): [string, number[], number[]][] => {
  const grounds: [string, number[]][] = [
    ['panel', channels(palette.panel)],
    ['panel-2', channels(palette['panel-2'])],
    ['the selected row', selected(palette)],
  ];
  return [
    ...grounds.flatMap(([ground, colour]) =>
      (['text', 'muted', 'hot'] as const).map((name): [string, number[], number[]] => [
        `${name} on ${ground}`,
        channels(palette[name]),
        colour,
      ]),
    ),
    ['on on hot', channels(palette.on), channels(palette.hot)],
  ];
};

describe('the palettes', () => {
  for (const name of ['dark', 'light'] as const) {
    const palette = palettes[name];

    it(`give the text of the ${name} one a contrast of at least 4.5:1 (AC-61)`, () => {
      for (const [pair, front, back] of texts(palette)) {
        expect(contrast(front, back), pair).toBeGreaterThanOrEqual(4.5);
      }
    });

    it(`give the focus ring and the grip of the ${name} one at least 3:1 (AC-61)`, () => {
      // the grip is drawn in the muted colour, not in the line colour of the board
      for (const front of ['ring', 'muted'] as const) {
        for (const back of ['panel', 'panel-2'] as const) {
          const ratio = contrast(channels(palette[front]), channels(palette[back]));
          expect(ratio, `${front} on ${back}`).toBeGreaterThanOrEqual(3);
        }
      }
    });
  }

  it('are what the stylesheet declares, dark unless the host says light', () => {
    const [dark, light] = tokens.split(":host([data-theme='light'])");
    for (const [block, palette] of [
      [dark, palettes.dark],
      [light, palettes.light],
    ] as const) {
      for (const [name, colour] of Object.entries(palette)) {
        expect(block).toContain(`--${name}: ${colour};`);
      }
    }
    expect(dark).toContain('--scheme: dark;');
    expect(light).toContain('--scheme: light;');
  });
});

describe('the theme', () => {
  it('is what was kept, and otherwise what the system prefers', () => {
    expect(resolveTheme('light', false)).toBe('light');
    expect(resolveTheme('dark', true)).toBe('dark');
    expect(resolveTheme('auto', true)).toBe('light');
    expect(resolveTheme(null, false)).toBe('dark');
  });

  it('follows the system while nothing is kept, a new choice at once, and stops when asked', () => {
    let listener: (() => void) | undefined;
    const media = {
      matches: false,
      addEventListener: vi.fn((_: string, next: () => void) => (listener = next)),
      removeEventListener: vi.fn(),
    };
    const seen: string[] = [];
    const view = { matchMedia: vi.fn(() => media) } as unknown as Window;
    const storage = createStorage(window);
    const watching = watchTheme(view, storage, (theme) => seen.push(theme));
    expect(view.matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: light)');
    media.matches = true;
    listener?.();
    storage.set('local', 'theme', 'dark');
    watching.update();
    expect(seen).toEqual(['dark', 'light', 'dark']);
    watching.stop();
    expect(media.removeEventListener).toHaveBeenCalledWith('change', listener);
  });
});
