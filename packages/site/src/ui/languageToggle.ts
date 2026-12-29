import { tags } from 'ecmact';
import { text } from '@site/content/messages';
import { localeStore } from '@site/lib/i18n';
import { svg } from '@site/ui/logo';

/** The flag of each language, in a 24 by 16 box: the element name and its attributes, in the order they are painted. */
const flags: Record<'EN' | 'RU', [string, Record<string, string>][]> = {
  RU: [
    ['rect', { width: '24', height: '16', fill: '#fff' }],
    ['rect', { y: '5.33', width: '24', height: '5.34', fill: '#0039a6' }],
    ['rect', { y: '10.67', width: '24', height: '5.33', fill: '#d52b1e' }],
  ],
  EN: [
    ['rect', { width: '24', height: '16', fill: '#012169' }],
    ['path', { d: 'M0 0l24 16M24 0L0 16', stroke: '#fff', 'stroke-width': '3.2' }],
    ['path', { d: 'M0 0l24 16M24 0L0 16', stroke: '#c8102e', 'stroke-width': '1.4' }],
    ['path', { d: 'M12 0v16M0 8h24', stroke: '#fff', 'stroke-width': '5.4' }],
    ['path', { d: 'M12 0v16M0 8h24', stroke: '#c8102e', 'stroke-width': '3.2' }],
  ],
};

/**
 * Draws the flag of a language.
 *
 * @param name - The short name of the language.
 * @returns The svg element, hidden from assistive technology.
 */
const flag = (name: keyof typeof flags) => {
  const root = svg('svg', {
    class: 'flag',
    'data-flag': name.toLowerCase(),
    viewBox: '0 0 24 16',
    width: '24',
    height: '16',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  root.append(...flags[name].map(([element, attributes]) => svg(element, attributes)));
  return root;
};

/**
 * A button that switches the language. It shows the flag of the language it will switch to, and its accessible name
 * says which.
 *
 * @returns The button.
 */
export const LanguageToggle = () => {
  const m = text().chrome;
  return tags.button(
    {
      type: 'button',
      class: 'ib',
      'aria-label': `${m.language}: ${m.languageName}`,
      onclick: localeStore.cycle,
    },
    flag(m.languageName === 'RU' ? 'RU' : 'EN'),
  );
};
