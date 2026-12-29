import { tags } from 'ecmact';
import { Grip } from '@dev/panel/sheet';
import { ComponentsTab } from '@dev/panel/tabs/components';
import { ErrorsTab } from '@dev/panel/tabs/errors';
import { SignalsTab } from '@dev/panel/tabs/signals';
import type { Corner } from '@dev/shared/corner';
import { tabs, type Tab } from '@dev/shared/panelState';
import { icon, triangle } from '@dev/ui/icons';
import { counted } from '@dev/ui/indicator';
import type { ThemeChoice } from '@dev/ui/theme';

/** What the panel shows and does. */
export interface PanelModel {
  /** The selected tab. */
  tab: () => Tab;
  /** Selects a tab. */
  select: (tab: Tab) => void;
  /** The corner of the indicator, beside which the panel stands. */
  corner: () => Corner;
  /** The number of errors. */
  errors: () => number;
  /** The versions of the attached copies, none without one. */
  versions: () => string[];
  /** The chosen theme. */
  theme: () => ThemeChoice;
  /** Chooses a theme. */
  choose: (theme: ThemeChoice) => void;
  /** Closes the panel. */
  close: () => void;
  /** Whether the selected tab takes focus as the panel appears; asked once. */
  takesFocus: () => boolean;
}

/** The words of the tabs. */
const words: Record<Tab, string> = {
  components: 'Components',
  signals: 'Signals',
  errors: 'Errors',
};

/** What each tab shows. */
const contents: Record<Tab, (model: PanelModel) => Node | null | (() => Node | null)> = {
  components: ComponentsTab,
  signals: SignalsTab,
  errors: ErrorsTab,
};

/** The words of the theme switch. */
const themes: Record<ThemeChoice, string> = { auto: 'Auto', dark: 'Dark', light: 'Light' };

/**
 * The cross of the close button, as the board draws it.
 *
 * @returns The drawing.
 */
const cross = (): SVGElement =>
  icon(
    '0 0 24 24',
    16,
    { fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round' },
    [['path', { d: 'M6 6l12 12M18 6L6 18' }]],
  );

/**
 * One tab of the list: the selected one is the only one in the Tab order, the arrows reach the others.
 *
 * @param model - The panel.
 * @param name - The tab.
 * @returns The button.
 */
const tabButton = (model: PanelModel, name: Tab): HTMLButtonElement =>
  tags.button(
    {
      type: 'button',
      role: 'tab',
      class: 'pill',
      id: `tab-${name}`,
      'aria-controls': 'tabpanel',
      /**
       * @returns Whether it is selected.
       */
      'aria-selected': () => String(model.tab() === name),
      /**
       * @returns Its place in the Tab order.
       */
      tabindex: () => (model.tab() === name ? 0 : -1),
      /**
       * @returns Nothing that is read.
       */
      onclick: () => model.select(name),
    },
    words[name],
    // the Errors tab carries the count (P04)
    () =>
      name === 'errors' && model.errors() > 0
        ? tags.span({ class: 'count' }, triangle('currentColor'), () => counted(model.errors()))
        : null,
  ) as HTMLButtonElement;

/**
 * The panel as the board draws it: the header, the tabs, the selected tab and the footer.
 *
 * @param model - What it shows and does.
 * @returns The section.
 */
export const Shell = (model: PanelModel): HTMLElement => {
  const buttons = tabs.map((name) => tabButton(model, name));
  queueMicrotask(() => {
    if (model.takesFocus()) buttons[tabs.indexOf(model.tab())]?.focus();
  });

  /**
   * The arrows, Home and End move between the tabs and select what they reach.
   *
   * @param event - The key.
   */
  const move = (event: KeyboardEvent): void => {
    // Alt+Left and its like stay the browser's
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const at = buttons.indexOf(event.target as HTMLButtonElement);
    const next: Record<string, number> = {
      ArrowRight: at + 1,
      ArrowLeft: at - 1,
      Home: 0,
      End: -1,
    };
    const to = next[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const index = (to + tabs.length) % tabs.length;
    model.select(tabs[index] as Tab);
    buttons[index]?.focus();
  };

  return tags.section(
    {
      class: 'panel',
      'aria-label': 'ECMact dev tools',
      // a click on an empty part, or on a button in Safari, keeps focus inside, so Esc still closes
      tabindex: -1,
      /**
       * @returns The corner it stands by.
       */
      'data-corner': () => model.corner(),
      /**
       * Keeps the keys of the panel from the page and closes it on Esc (P01).
       *
       * @param event - The key.
       */
      onkeydown: (event: KeyboardEvent) => {
        event.stopPropagation();
        if (event.key !== 'Escape') return;
        event.preventDefault();
        model.close();
      },
    },
    Grip(model.close),
    tags.header(
      tags.span({ class: 'title' }, 'ecmact / dev tools'),
      tags.button(
        {
          type: 'button',
          class: 'close',
          'aria-label': 'Close dev tools (Esc)',
          title: 'Close (Esc)',
          /**
           * @returns Nothing that is read.
           */
          onclick: () => model.close(),
        },
        cross(),
      ),
    ),
    tags.div(
      { class: 'tabs', role: 'tablist', 'aria-label': 'Dev tools sections', onkeydown: move },
      buttons,
    ),
    tags.div(
      {
        class: 'view',
        id: 'tabpanel',
        role: 'tabpanel',
        tabindex: 0,
        /**
         * @returns The tab that names it.
         */
        'aria-labelledby': () => `tab-${model.tab()}`,
      },
      () => contents[model.tab()](model),
    ),
    tags.footer(
      () => {
        const [first, ...more] = model.versions();
        if (first === undefined) return null;
        const further = more.length > 0 ? ` +${more.length}` : '';
        return tags.span({ class: 'version' }, `ecmact ${first}${further}`);
      },
      tags.a(
        { class: 'docs', href: 'https://ecmact.dev/docs', target: '_blank', rel: 'noreferrer' },
        'Docs',
      ),
      tags.a(
        {
          class: 'playground',
          href: 'https://play.ecmact.dev',
          target: '_blank',
          rel: 'noreferrer',
        },
        'Playground ↗',
      ),
      tags.div(
        { class: 'theme', role: 'group', 'aria-label': 'Panel theme' },
        (Object.keys(themes) as ThemeChoice[]).map((name) =>
          tags.button(
            {
              type: 'button',
              /**
               * @returns Whether it is chosen.
               */
              'aria-pressed': () => String(model.theme() === name),
              /**
               * @returns Nothing that is read.
               */
              onclick: () => model.choose(name),
            },
            themes[name],
          ),
        ),
      ),
    ),
  ) as HTMLElement;
};
