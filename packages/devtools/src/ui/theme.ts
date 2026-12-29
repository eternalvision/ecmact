import type { Kept } from '@dev/shared/storage';

/** The two palettes of the boards. */
export type Theme = 'dark' | 'light';

/** What the theme switch of the panel offers: a palette, or what the system prefers (P05). */
export type ThemeChoice = Theme | 'auto';

/**
 * The palette that shows: the kept choice, or what the system prefers.
 *
 * @param kept - What was chosen: `dark`, `light`, `auto` or nothing.
 * @param light - Whether the system prefers a light page.
 * @returns The palette.
 */
export const resolveTheme = (kept: string | null, light: boolean): Theme => {
  if (kept === 'dark' || kept === 'light') return kept;
  return light ? 'light' : 'dark';
};

/** What watches the palette. */
export interface ThemeWatch {
  /** Tells the palette of now, after another choice. */
  update: () => void;
  /** Stops the watching. */
  stop: () => void;
}

/**
 * Says which palette shows, now, when the system changes its mind and when asked after another choice.
 *
 * @param view - The window.
 * @param storage - What keeps the choice.
 * @param apply - Takes the palette.
 * @returns What tells the palette again and what stops the watching.
 */
export const watchTheme = (
  view: Window,
  storage: Kept,
  apply: (theme: Theme) => void,
): ThemeWatch => {
  const media = view.matchMedia('(prefers-color-scheme: light)');
  /**
   * Tells the palette of now.
   *
   * @returns Nothing.
   */
  const update = (): void => apply(resolveTheme(storage.get('local', 'theme'), media.matches));
  update();
  media.addEventListener('change', update);
  /**
   * Stops the watching.
   *
   * @returns Nothing.
   */
  const stop = (): void => media.removeEventListener('change', update);
  return { update, stop };
};

/** The colours of one palette of the boards, by the name of their custom property. */
export type Palette = Record<
  'panel' | 'panel-2' | 'line' | 'line-2' | 'on' | 'text' | 'muted' | 'hot' | 'ring',
  string
>;

/** The colours of the boards. The ring of the light palette takes its accent (B15). */
export const palettes: Record<Theme, Palette> = {
  dark: {
    panel: '#18140f',
    'panel-2': '#211b15',
    line: '#2e261d',
    'line-2': '#3a3128',
    on: '#1a120a',
    text: '#efe6d8',
    muted: '#a89c8c',
    hot: '#c6ad88',
    ring: '#c6ad88',
  },
  light: {
    panel: '#ffffff',
    'panel-2': '#ebe7e1',
    line: '#d9d2c7',
    'line-2': '#d9d2c7',
    on: '#fff8ef',
    text: '#1c1712',
    muted: '#62584c',
    hot: '#745f44',
    ring: '#745f44',
  },
};

/**
 * The declarations of one palette.
 *
 * @param theme - Which.
 * @returns The custom properties.
 */
const declarations = (theme: Theme): string =>
  [['scheme', theme], ...Object.entries(palettes[theme])]
    .map(([name, value]) => `    --${name}: ${value};`)
    .join('\n');

/**
 * The palettes as custom properties of the host, one set a palette. The fonts are named for the faces the panel adds
 * when it first opens (DO11); until then the fonts of the system stand in.
 */
export const tokens = `
  :host {
${declarations('dark')}
    --sans: 'ecmact-devtools-sans', system-ui, sans-serif;
    --mono: 'ecmact-devtools-mono', ui-monospace, monospace;
  }
  :host([data-theme='light']) {
${declarations('light')}
  }
`;
