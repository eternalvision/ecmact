import {
  computed,
  defineWidget,
  effect,
  signal,
  tags,
  untracked,
  type ReadonlySignal,
} from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { controlsCss, copyAction, tabs } from '@site/widgets/controls';
import { fontFamily, useFonts, widgetCss } from '@site/widgets/kit';
import { wordAttributes } from '@site/widgets/words';

const { div, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'COPY-COMMAND',
  'copy-label': 'COPY',
  'copied-label': 'COPIED ✓',
  'manual-text': 'SELECT AND COPY THE LINE',
  'managers-name': 'Package manager',
  'line-name': 'Install command',
};

/** How each package manager installs a package. */
const installers = { npm: 'npm i', pnpm: 'pnpm add', yarn: 'yarn add', bun: 'bun add' };

/** The package and the managers of the board card. */
const usual = { package: 'ecmact', managers: 'npm,pnpm,bun' };

/** The longest name that the npm registry takes. */
const longestName = 214;

/** The end of a name that a package manager takes for a file of the disk. */
const archive = /\.(tgz|tar|tar\.gz)$/i;

/**
 * Reads the attribute `package`: a name as the npm registry writes it, with a scope and a version or a tag when they
 * are wanted. Anything else is not put into a command that somebody pastes into a terminal.
 *
 * @param value - The value of the attribute.
 * @returns The name, or `undefined`.
 */
export const readPackage = (value: string) => {
  const text = value.trim();
  const name =
    /^(@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9][a-z0-9._~-]*(@[a-z0-9_^~-][a-z0-9._^~-]*)?$/i;
  return text.length <= longestName && name.test(text) && !archive.test(text) ? text : undefined;
};

/**
 * Reads the attribute `managers`: names separated by commas. A name that is not known and a name that stands twice are
 * left out.
 *
 * @param value - The value of the attribute.
 * @returns The names, or the three of the board when none is left.
 */
export const readManagers = (value: string) => {
  const names = value
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .filter((name, at, all) => Object.hasOwn(installers, name) && all.indexOf(name) === at);
  return (names.length > 0 ? names : usual.managers.split(',')) as (keyof typeof installers)[];
};

/**
 * Keeps the place of the chosen manager in the list: a new `manager` of the page wins, and a new list keeps the choice
 * of the visitor while it has it.
 *
 * @param managers - The names of the list.
 * @param asked - Reads the manager that the page asks for.
 * @returns The place, which the tabs write.
 */
const choice = (managers: ReadonlySignal<string[]>, asked: () => string) => {
  const index = signal(0);
  let last = '';
  let picked = '';
  let settled = 0;
  effect(() => {
    const names = managers.value;
    const value = asked();
    untracked(() => {
      if (value !== last) picked = '';
      last = value;
      const kept = names.indexOf(picked);
      settled = Math.max(0, kept < 0 ? names.indexOf(value) : kept);
      index.value = settled;
    });
  });
  effect(() => {
    const at = index.value;
    untracked(() => {
      if (at === settled) return;
      settled = at;
      picked = managers.value[at] as string;
    });
  });
  return index;
};

const tape = 'var(--w-accent, #C4161C)';
const letters = 'var(--w-on-accent, #FFF7F0)';
const ink = 'var(--w-fg, #1C1A17)';

const face = `var(--w-font, '${fontFamily('archivo-black')}', 'Archivo Black', 'Arial Black', sans-serif)`;

/** The face of the button: the one of the card, then the glyph that a Mac draws the check of the board with. */
const checkFace = face.replace("'Archivo Black', ", "'Archivo Black', 'Lucida Grande', ");

/** The two cut ends of a strip of tape, a little uneven, as a hand cuts it. */
const cut =
  'polygon(0 6%, 2.5% 0, 100% 0, 97.5% 34%, 100% 67%, 97.5% 100%, 0 100%, 2.5% 66%, 0 40%)';

/** The raised letters of a label maker: a light edge above and a shade below. */
const emboss = '0 -1px 0 #ffffffb3, 0 2px 1px #00000073';

/** A label maker (D269): the line is punched into a strip of red tape, the managers are short pieces of tape. */
const css = `
  .card { gap: 0; background: var(--w-bg, #D6D0C2); background-image: repeating-linear-gradient(115deg, #0000 0 5px, #0000000a 5px 6px); color: ${ink}; box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); font-family: ${face}; line-height: normal; }
  .card .label { padding: 0; font-size: 14px; font-weight: 400; letter-spacing: 0.02em; line-height: normal; }
  .body { display: contents; }
  .slot { display: contents; }
  .c-tabs { display: contents; }
  .card .c-tabs [role='tablist'] { flex: none; flex-wrap: nowrap; gap: 8px; margin: -4px 0; }
  .card .c-tabs [role='tab'] { position: relative; z-index: 0; flex: 1 1 0; min-width: 0; height: 44px; padding: 0 2px; border: 0; border-radius: 0; background: none; color: ${ink}; font: 400 13px/1 ${face}; }
  .card .c-tabs [role='tab']::before { content: ''; position: absolute; inset: 7px 0; z-index: -1; clip-path: ${cut}; background: #fffdf7; }
  .card .c-tabs [aria-selected='true'] { color: ${letters}; text-shadow: ${emboss}; }
  .card .c-tabs [aria-selected='true']::before { background: ${tape}; }
  .card [role='tabpanel'] { flex: none; }
  .box { flex: none; display: flex; gap: 0.6ch; align-items: center; box-sizing: border-box; margin: 0 -26px; padding: 22px 24px 22px 30px; transform: rotate(-3deg); clip-path: ${cut}; background: linear-gradient(#ffffff38, #0000 35%, #00000024), ${tape}; color: ${letters}; font: 400 17px/1.4 ${face}; text-shadow: ${emboss}; }
  .prompt { flex: none; opacity: 0.6; }
  .card .c-line { flex: 1 1 0; width: 0; min-width: 0; height: 46px; min-height: 0; margin: -11px 0; padding: 0; border: 0; border-radius: 0; background: none; color: inherit; font: inherit; letter-spacing: 0.01em; text-shadow: inherit; }
  .card .c-line:focus-visible { outline: none; }
  .box:has(.c-line:focus-visible) { box-shadow: inset 0 0 0 3px var(--w-focus, ${letters}); }
  .card .c-tabs [role='tab']:focus-visible, .card .c-btn:focus-visible { outline: 3px solid var(--w-focus, ${ink}); outline-offset: 2px; }
  .act { flex: none; display: flex; flex-direction: column; gap: 8px; }
  .card .c-btn { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; width: 100%; min-height: 52px; border: 0; border-radius: var(--w-control-radius, 999px); background: ${ink}; color: var(--w-bg, #D6D0C2); box-shadow: 0 5px 0 #00000040; font: 400 14px/1 ${checkFace}; letter-spacing: 0.2em; }
  .card .c-btn:active { translate: 0 3px; box-shadow: 0 2px 0 #00000040; }
  .c-hint { margin: 0; text-align: center; font-size: 12px; line-height: 1.3; }
  .c-hint:not([data-state='hand']) { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  @media (forced-colors: active) { .card .c-tabs [aria-selected='true']::before { border: 3px solid CanvasText; } }
`;

/**
 * Registers `<copy-command>`: a card with an own look, a label maker, with the install line of a package punched into a
 * strip of tape and a button that copies it. The managers are tabs with one panel: the arrows, Home and End move and choose. When
 * the clipboard refuses or is missing, the line takes the focus with its text selected and one line says to copy it by
 * hand (C16). With one manager there is no list of tabs.
 * Attributes: `package` (the name of the package, default `ecmact`; anything that is no npm name shows the default),
 * `managers` (names separated by commas from `npm`, `pnpm`, `yarn` and `bun`; default `npm,pnpm,bun`), `manager` (the
 * chosen one; default `npm`, or the first when the list has no such name) and the words of the table of defaults (`top-label`, `copy-label`, `copied-label`,
 * `manual-text`, `managers-name`, `line-name`).
 * Events: `copy`, with `{ manager, command }`, after the command was put on the clipboard.
 * Custom properties: `--w-bg`, `--w-fg` (the label and the button), `--w-accent` (the tape), `--w-on-accent` (the
 * punched letters), `--w-font`, `--w-radius`, `--w-shadow`, `--w-focus`.
 *
 * @returns The registered element class.
 */
export const defineCopyCommand = () =>
  defineWidget(
    'copy-command',
    // deck:code
    ({ props, emit }) => {
      useFonts(['archivo-black']);
      const managers = computed(() => readManagers(props.managers));
      const index = choice(managers, () => props.manager.trim().toLowerCase());
      const command = computed(() => {
        // a shorter list can be read before the index follows it.
        const manager = managers.value[
          Math.min(index.value, managers.value.length - 1)
        ] as keyof typeof installers;
        return `${installers[manager]} ${readPackage(props.package) ?? usual.package}`;
      });
      const action = copyAction({
        text: command,
        lineName: computed(() => props.lineName),
        label: computed(() => props.copyLabel),
        copiedText: computed(() => props.copiedLabel),
        handText: computed(() => props.manualText),
        /**
         * Tells the page which command was copied.
         *
         * @param copied - The command.
         */
        oncopied: (copied) => {
          emit('copy', { manager: copied.split(' ')[0], command: copied });
        },
      });
      const [line, press, hint] = [...action.children] as [Element, Element, Element];
      const box = div(
        { class: 'box' },
        span({ class: 'prompt', 'aria-hidden': 'true' }, '❯'),
        line,
      );
      /**
       * Draws the tabs of the managers around the line, or the line alone when there is one manager.
       *
       * @returns The nodes.
       */
      const picker = () => {
        const names = managers.value;
        if (names.length === 1) return box;
        const list = tabs({
          name: computed(() => props.managersName),
          tabs: names.map((name) => ({ label: name, panel: box })),
          index,
        });
        // the line takes the focus, so the panel is no second stop.
        (list.lastElementChild as HTMLElement).tabIndex = -1;
        return list;
      };
      const face = card(
        () => props.topLabel,
        [div({ class: 'slot' }, picker), div({ class: 'act' }, press, hint)],
      );
      // the `copy` of the browser is composed and would reach the listeners of the `copy` of the widget.
      face.addEventListener('copy', (event) => event.stopPropagation());
      return face;
    },
    // deck:end
    {
      attributes: {
        package: usual.package,
        managers: usual.managers,
        manager: 'npm',
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(cardCss + controlsCss + css),
    },
  );
