import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { announcer, fontFamily, moveIndex, useFonts, widgetCss } from '@site/widgets/kit';

const { button, div, i, pre, span } = tags;

const css = `
  :host {
    display: block;
    width: min(344px, 100%);
    font-family: var(--w-font, ${fontFamily('spline-sans-mono')}, ui-monospace, 'SF Mono', Menlo, Consolas, monospace);
  }
  .wg {
    --back: #0e1430;
    --mid: #131b3d;
    --front: #19234d;
    --ice: #9cc0ff;
    --text: #dbe5ff;
    color: var(--text);
  }
  .wg *, .wg *::before, .wg *::after { box-sizing: border-box; }
  .stack { position: relative; padding: calc(28px + 10px * (var(--n) - 1)) calc(10px * (var(--n) - 1)) 0 0; }
  .sheet { display: block; border: 1px solid #9cc0ff33; }
  .s1, .s2 { position: absolute; }
  .s1 { top: calc(10px * (var(--n) - 2) + 28px); left: 10px; right: calc(10px * (var(--n) - 2)); bottom: calc(10px * (var(--n) - 2)); background: var(--mid); }
  .s2 { top: 28px; left: 20px; right: 0; bottom: 20px; background: var(--back); }
  .stack[data-n='1'] .s1, .stack[data-n='1'] .s2, .stack[data-n='2'] .s2 { display: none; }
  .s0 { position: relative; z-index: 2; background: var(--front); border-color: #9cc0ff59; box-shadow: 0 26px 40px -26px #000; }
  .tabs { position: absolute; top: 0; left: 0; right: 0; height: 0; }
  button { font: inherit; font-size: 11px; letter-spacing: -0.01em; cursor: pointer; }
  .tab {
    position: absolute; z-index: 3; height: 29px; top: calc((var(--n) - 1 - var(--d)) * 10px); padding: 0 12px;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border: 1px solid #9cc0ff33; border-bottom: 0; border-radius: 0;
    background: var(--back); color: #b4cfff;
  }
  .tab[data-slot='0'] { left: 0; max-width: 104px; }
  .tab[data-slot='1'] { left: 108px; max-width: 88px; }
  .tab[data-slot='2'] { left: 200px; max-width: 100px; }
  .tab[data-d='1'] { background: var(--mid); }
  .tab:hover { color: var(--ice); }
  .tab[aria-selected='true'] { background: var(--front); color: var(--text); border-color: #9cc0ff59; box-shadow: inset 0 2px 0 var(--ice); }
  .tab[aria-selected='true']::after { content: ''; position: absolute; left: 0; right: 0; bottom: -2px; height: 3px; background: var(--front); }
  button:focus-visible, pre:focus-visible { outline: 1px solid var(--ice); outline-offset: -4px; }
  .copy:focus-visible { outline: 2px solid var(--back); outline-offset: -4px; }
  pre { margin: 0; padding: 18px 12px 16px 0; overflow-x: auto; font: inherit; font-size: 11px; font-weight: 300; line-height: 1.9; white-space: pre; }
  .line { display: block; }
  .ln { display: inline-block; width: 32px; padding-right: 12px; text-align: right; color: #9cc0ffb8; user-select: none; }
  .k { color: var(--ice); font-weight: 500; }
  .f { color: #cfe0ff; font-weight: 400; }
  .s { color: #8fadee; }
  .p { color: #9cc0ffc2; }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 8px 8px 14px; border-top: 1px solid #9cc0ff26; font-size: 11px; color: #9cc0ffc2; }
  .copy { flex: none; padding: 7px 14px; border: 0; border-radius: 0; color: var(--back); background: var(--ice); font-weight: 600; }
  .copy:hover { background: #cfe0ff; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  @media (prefers-reduced-motion: no-preference) {
    .type { display: inline-block; vertical-align: top; animation: type 1.8s steps(30, end) 0.8s backwards; }
    .type::after { content: ''; display: inline-block; width: 0.55em; height: 1.3em; margin-left: 2px; vertical-align: -0.3em; background: var(--ice); animation: caret 1.1s steps(1) 2.6s infinite; }
    @keyframes type { from { clip-path: inset(0 100% 0 0); } }
    @keyframes caret { 50% { opacity: 0; } }
  }
`;

/** A file of the sheet. */
export interface SheetFile {
  /** The name on the tab. */
  name: string;
  /** The code, as plain text. */
  code: string;
}

/** A piece of a line of code. */
export interface Token {
  /** What it is: `k` a keyword, `f` a call, `s` a string or a number, `p` punctuation or a comment, or empty for the rest. */
  kind: '' | 'k' | 'f' | 's' | 'p';
  /** The text. */
  text: string;
}

/** The most files that a sheet shows, one for each sheet of the stack. */
const mostFiles = 3;

/** How long the button says that the code is copied. */
const copiedMs = 1500;

/** The sample that the sheet shows when it is given no files. */
const sampleFiles: SheetFile[] = [
  {
    name: 'main.ts',
    code: [
      'import { mount, signal, tags }',
      "  from 'ecmact';",
      '',
      'const count = signal(0);',
      '',
      "mount('#app', tags.button(",
      '  { onclick: () => count.value++ },',
      '  () => `Clicked ${count.value}`,',
      '));',
    ].join('\n'),
  },
  {
    name: 'app.ts',
    code: [
      "import { computed, signal } from 'ecmact';",
      '',
      'export const count = signal(0);',
      'export const double = computed(() => count.value * 2);',
      '',
      '// Reads both signals, so it follows them.',
      'export const label = () => `${count.value} x 2 = ${double.value}`;',
    ].join('\n'),
  },
  {
    name: 'index.html',
    code: [
      '<!doctype html>',
      '<html lang="en">',
      '  <head><title>Counter</title></head>',
      '  <body>',
      '    <div id="app"></div>',
      '    <script type="module" src="/main.ts"></script>',
      '  </body>',
      '</html>',
    ].join('\n'),
  },
];

/** The words that are marked as keywords. */
const keywords = new Set(
  'import export from const let var function return if else for while class new type interface async await default extends as of in true false null undefined'.split(
    ' ',
  ),
);

/** The languages that the footer names, by the extension of the file. */
const languages: Record<string, string> = {
  ts: 'TypeScript',
  js: 'JavaScript',
  html: 'HTML',
  css: 'CSS',
  json: 'JSON',
};

/**
 * Reads the `files` attribute: a JSON list of `{ "name": "main.ts", "code": "..." }`. A text that is not such a list
 * gives none, an entry without a name or a text of code is left out, and only the first three are kept.
 *
 * @param value - The attribute value.
 * @returns The files, in order.
 */
export const parseFiles = (value: string): SheetFile[] => {
  try {
    const data: unknown = JSON.parse(value);
    if (!Array.isArray(data)) return [];
    return data
      .flatMap((entry: { name?: unknown; code?: unknown } | null) =>
        typeof entry?.name === 'string' &&
        entry.name.trim() !== '' &&
        typeof entry.code === 'string'
          ? [{ name: entry.name.trim(), code: entry.code }]
          : [],
      )
      .slice(0, mostFiles);
  } catch {
    return [];
  }
};

/** Finds the pieces of a line: a comment, a string, a number, a word, punctuation, a run of space, or one other letter. */
const piece =
  /(\/\/.*|<!--.*?(?:-->|$))|('(?:[^'\\]|\\.)*'?|"(?:[^"\\]|\\.)*"?|`(?:[^`\\]|\\.)*`?)|(\d[\d_.]*)|([A-Za-z_$][\w$]*)|((?:(?!\/\/|<!--)[{}()[\];,.:<>=+\-*/!?&|])+)|(\s+)|([\s\S])/gu;

/**
 * Cuts a line of code into pieces to colour. It knows no language: it marks what most of them share, and it never
 * reads a string over more than one line.
 *
 * @param line - One line of code.
 * @returns The pieces, which together make the line.
 */
export const tokens = (line: string): Token[] =>
  [...line.matchAll(piece)].map((match) => {
    const text = match[0];
    if (match[1] !== undefined) return { kind: 'p', text };
    if (match[2] !== undefined || match[3] !== undefined) return { kind: 's', text };
    if (match[4] !== undefined) {
      if (keywords.has(text)) return { kind: 'k', text };
      return { kind: line[(match.index as number) + text.length] === '(' ? 'f' : '', text };
    }
    return { kind: match[5] !== undefined ? 'p' : '', text };
  });

/**
 * Names the language of a file for the footer.
 *
 * @param name - The name of the file.
 * @returns The language, or `Text`.
 */
const language = (name: string) => languages[name.slice(name.lastIndexOf('.') + 1)] ?? 'Text';

/**
 * Registers `<code-sheet>`: files as a stack of sharp index sheets, each with its tab cut at another place along the
 * top; the open file is the front sheet and the others step back behind it. One ice-blue hue in four strengths does
 * the colouring, the last line types itself on once, and a button copies the code. The code is set as text, never as
 * markup, and a line that is too long scrolls inside the sheet.
 * Attributes: `files` (a JSON list of `{ "name", "code" }`, at most three; a text that is empty or malformed shows
 * three sample files), `file` (the name of the file to open first; the first when it is missing or unknown). A
 * change of either takes back the choice of the visitor.
 * Events: `change` with `{ file }`, when the visitor opens another file; `copy` with `{ file }`, when the code of a
 * file has been copied.
 * Custom properties: `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineCodeSheet = () =>
  defineWidget(
    'code-sheet',
    ({ props, emit }) => {
      useFonts(['spline-sans-mono']);
      const chosen = signal<number | null>(null);
      const copyState = signal<'' | 'Copied' | 'Not copied'>('');
      const spoken = signal('');
      const speech = announcer(spoken);
      let timer: ReturnType<typeof setTimeout> | undefined;
      effect(() =>
        untracked(() => () => {
          clearTimeout(timer);
          speech.stop();
        }),
      );
      effect(() => {
        void props.files;
        void props.file;
        untracked(() => {
          chosen.value = null;
        });
      });
      const files = computed(() => {
        const given = parseFiles(props.files);
        return given.length > 0 ? given : sampleFiles;
      });
      const open = computed(() => {
        if (chosen.value !== null && chosen.value < files.value.length) return chosen.value;
        const named = files.value.findIndex((file) => file.name === props.file.trim());
        return Math.max(named, 0);
      });
      const current = computed(() => files.value[open.value] as SheetFile);
      const rows = computed(() => current.value.code.split('\n'));
      const typed = computed(() => {
        const list = rows.value;
        for (let at = list.length - 1; at >= 0; at--)
          if (
            tokens(list[at] as string).some(
              (token) => /^(k|f|s|)$/.test(token.kind) && token.text.trim() !== '',
            )
          )
            return at;
        return -1;
      });
      const touched = signal(false);
      /**
       * Opens a file and says so, when it is not the open one.
       *
       * @param index - The place of the file.
       */
      const choose = (index: number) => {
        if (index === open.value) return;
        chosen.value = index;
        touched.value = true;
        emit('change', { file: current.value.name });
      };
      /**
       * Makes the tab of a file.
       *
       * @param file - The file.
       * @param index - Its place.
       * @returns The tab.
       */
      const tab = (file: SheetFile, index: number) => {
        /**
         * Finds how far behind the front sheet this tab's sheet is: 0 for the open file, then the others in order.
         *
         * @returns The depth.
         */
        const depth = () => (index === open.value ? 0 : index < open.value ? index + 1 : index);
        /** Opens this file. */
        const pick = () => {
          choose(index);
        };
        /**
         * Moves to the file that an arrow key, Home or End names, and puts the focus on its tab.
         *
         * @param event - The key event.
         */
        const move = (event: KeyboardEvent) => {
          const next = moveIndex(event.key, index, files.value.length);
          if (next === undefined) return;
          event.preventDefault();
          choose(next);
          const sibling = (event.currentTarget as HTMLElement).parentElement?.children[next];
          (sibling as HTMLElement).focus();
        };
        return button(
          {
            type: 'button',
            class: 'tab',
            role: 'tab',
            id: `cs-tab-${index}`,
            'data-slot': index,
            'data-d': computed(() => depth()),
            style: computed(() => ({ '--d': depth() })),
            'aria-selected': computed(() => String(index === open.value)),
            tabindex: computed(() => (index === open.value ? 0 : -1)),
            onclick: pick,
            onkeydown: move,
          },
          file.name,
        );
      };
      /** Copies the code of the open file and says what happened, for a short while. */
      const copy = async () => {
        clearTimeout(timer);
        const { name, code } = untracked(() => current.value);
        try {
          await navigator.clipboard.writeText(code);
          copyState.value = 'Copied';
          speech.say('Copied');
          emit('copy', { file: name });
        } catch {
          copyState.value = 'Not copied';
          speech.say('Not copied');
        }
        timer = setTimeout(() => {
          copyState.value = '';
          speech.say('');
        }, copiedMs);
      };
      /**
       * Makes a line of the code: its number and its coloured pieces. While the code has not been changed by the
       * visitor, the last line with code in it types itself on.
       *
       * @param line - The text of the line.
       * @param index - The place of the line.
       * @returns The line.
       */
      const row = (line: string, index: number) => {
        const pieces = tokens(line).map((token) =>
          token.kind === '' ? token.text : span({ class: token.kind }, token.text),
        );
        const typing = !touched.value && index === typed.value;
        const indent = typing && /^\s+$/.test((tokens(line)[0] as Token).text) ? 1 : 0;
        return span(
          { class: 'line' },
          span({ class: 'ln', 'aria-hidden': 'true' }, String(index + 1)),
          typing
            ? [...pieces.slice(0, indent), span({ class: 'type' }, ...pieces.slice(indent))]
            : pieces,
          '\n',
        );
      };

      return div(
        { class: 'wg' },
        div(
          {
            class: 'stack',
            'data-n': computed(() => files.value.length),
            style: computed(() => ({ '--n': files.value.length })),
          },
          div({ class: 'tabs', role: 'tablist', 'aria-label': 'Files' }, () =>
            files.value.map(tab),
          ),
          i({ class: 'sheet s2', 'aria-hidden': 'true' }),
          i({ class: 'sheet s1', 'aria-hidden': 'true' }),
          div(
            {
              class: 'sheet s0',
              role: 'tabpanel',
              'aria-labelledby': computed(() => `cs-tab-${open.value}`),
            },
            pre(
              {
                tabindex: 0,
                role: 'region',
                'aria-label': computed(() => `${current.value.name} code`),
              },
              () => rows.value.map(row),
            ),
            div(
              { class: 'foot' },
              span(() => {
                const count = rows.value.length;
                return `${language(current.value.name)}, ${count} ${count === 1 ? 'line' : 'lines'}`;
              }),
              button({ type: 'button', class: 'copy', onclick: copy }, () =>
                copyState.value === '' ? 'Copy' : copyState.value,
              ),
              span({ class: 'sr', role: 'status' }, spoken),
            ),
          ),
        ),
      );
    },
    { attributes: { files: '', file: '' }, css: widgetCss(css) },
  );
