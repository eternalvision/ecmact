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

/**
 * Says which palette shows, now and when the system changes its mind.
 *
 * @param view - The window.
 * @param storage - What keeps the choice.
 * @param apply - Takes the palette.
 * @returns What stops the watching.
 */
export const watchTheme = (
  view: Window,
  storage: Kept,
  apply: (theme: Theme) => void,
): (() => void) => {
  const media = view.matchMedia('(prefers-color-scheme: light)');
  /**
   * Tells the palette of now.
   *
   * @returns Nothing.
   */
  const update = (): void => apply(resolveTheme(storage.get('local', 'theme'), media.matches));
  update();
  media.addEventListener('change', update);
  return () => media.removeEventListener('change', update);
};

/**
 * The colours of the boards as custom properties of the host, one set a palette. The fonts are named for the faces the
 * panel adds when it first opens (DO11); until then the fonts of the system stand in.
 */
export const tokens = `
  :host {
    --panel: #18140f;
    --panel-2: #211b15;
    --line: #2e261d;
    --line-2: #3a3128;
    --on: #1a120a;
    --text: #efe6d8;
    --muted: #a89c8c;
    --hot: #c6ad88;
    --ring: #c6ad88;
    --sans: 'ecmact-devtools-sans', system-ui, sans-serif;
    --mono: 'ecmact-devtools-mono', ui-monospace, monospace;
  }
  :host([data-theme='light']) {
    --panel: #ffffff;
    --panel-2: #ebe7e1;
    --line: #d9d2c7;
    --line-2: #d9d2c7;
    --on: #fff8ef;
    --text: #1c1712;
    --muted: #62584c;
    --hot: #745f44;
    --ring: #745f44;
  }
`;
