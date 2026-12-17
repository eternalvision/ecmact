import { tags } from 'ecmact';
import { themeStore } from '@site/app/theme';
import { text } from '@site/content/messages';

const svgNamespace = 'http://www.w3.org/2000/svg';

/** The parts of the drawing of each state, in a 24 by 24 box: the element name and its attributes. */
const drawings: Record<'system' | 'light' | 'dark', [string, Record<string, string>][]> = {
  system: [
    ['circle', { cx: '12', cy: '12', r: '9' }],
    ['path', { d: 'M12 3a9 9 0 0 1 0 18z', fill: 'currentColor', stroke: 'none' }],
  ],
  light: [
    ['circle', { cx: '12', cy: '12', r: '4' }],
    [
      'path',
      {
        d: 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
      },
    ],
  ],
  dark: [['path', { d: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z' }]],
};

/**
 * Makes an svg element.
 *
 * @param name - The tag name.
 * @param attributes - The attributes.
 * @returns The element.
 */
const svg = (name: string, attributes: Record<string, string>) => {
  const element = document.createElementNS(svgNamespace, name);
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  return element;
};

/**
 * Draws one state of the control. The stylesheet shows the drawing that matches `data-mode`.
 *
 * @param mode - The state drawn.
 * @returns The svg element, hidden from assistive technology.
 */
const icon = (mode: keyof typeof drawings) => {
  const root = svg('svg', {
    class: `icon-${mode}`,
    viewBox: '0 0 24 24',
    width: '20',
    height: '20',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  root.append(...drawings[mode].map(([name, attributes]) => svg(name, attributes)));
  return root;
};

/**
 * An icon button that cycles the theme: follow the system, light, dark (T03). Its drawing shows the current
 * state, and its accessible name starts with what the button changes and ends with the current mode word.
 *
 * @returns The button.
 */
export const ThemeToggle = () => {
  const m = text().chrome;
  const names = { system: m.themeAuto, light: m.themeLight, dark: m.themeDark };

  /**
   * Reads the mode that the store holds now, for the stylesheet to pick the drawing.
   *
   * @returns The mode.
   */
  const mode = () => themeStore.mode;

  /**
   * Builds the accessible name: what the button changes, then the mode.
   *
   * @returns The name.
   */
  const label = () => `${m.theme}: ${names[themeStore.mode]}`;

  return tags.button(
    {
      type: 'button',
      class: 'icon-btn theme-toggle',
      'data-mode': mode,
      'aria-label': label,
      onclick: themeStore.cycle,
    },
    icon('system'),
    icon('light'),
    icon('dark'),
  );
};
