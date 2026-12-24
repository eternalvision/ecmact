import { computed, defineWidget, effect, tags, untracked } from 'ecmact';
import {
  brutalCss,
  brutalFace,
  brutalInk,
  brutalLoud,
  brutalMono,
  useBrutal,
} from '@site/widgets/brutal';
import { card, cardCss } from '@site/widgets/card';
import { fontFamily, plain, widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { div, p, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'CONTRAST-CHECK',
  'on-text': '{fg} ON {bg}',
  'pass-name': 'passes',
  'fail-name': 'fails',
};

/** The pair of the board card, which also stands for a colour that is not a colour. */
const usual = { fg: '#000000', bg: '#FFE500' };

/** The least ratios of the two levels of WCAG 2 for normal text. AA and AAA are names of the standard. */
const levels = [
  ['AA', 4.5],
  ['AAA', 7],
] as const;

/** A colour: red, green and blue from 0 to 255 and how much of what is under it it hides. */
interface Colour {
  /** Red, green and blue. */
  rgb: number[];
  /** The opacity from 0 to 1. */
  opacity: number;
}

/**
 * Reads a hex colour of three, four, six or eight digits.
 *
 * @param value - The value of an attribute.
 * @returns The red, green and blue from 0 to 255 and the opacity from 0 to 1, or `undefined`.
 */
export const readColour = (value: string) => {
  const match = /^#(?:([\da-f]{3,4})|([\da-f]{6}|[\da-f]{8}))$/i.exec(value.trim());
  if (!match) return undefined;
  const long = match[2] ?? [...(match[1] as string)].map((digit) => digit + digit).join('');
  const [red, green, blue, opacity] = [0, 2, 4, 6].map((at) =>
    Number.parseInt(long.slice(at, at + 2) || 'ff', 16),
  ) as [number, number, number, number];
  return { rgb: [red, green, blue], opacity: opacity / 255 };
};

/**
 * Lays a colour that lets light through over an opaque one.
 *
 * @param colour - The colour and its opacity.
 * @param under - The red, green and blue under it.
 * @returns The red, green and blue that are seen.
 */
const over = (colour: Colour, under: number[]) =>
  colour.rgb.map(
    (part, at) => part * colour.opacity + (under[at] as number) * (1 - colour.opacity),
  );

/**
 * Works out the relative luminance of a colour as WCAG 2 does.
 *
 * @param rgb - Red, green and blue from 0 to 255.
 * @returns The luminance from 0 to 1.
 */
const luminance = (rgb: number[]) => {
  const [red, green, blue] = rgb.map((part) => {
    const share = part / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/**
 * Reads the pair of the attributes `fg` and `bg`; when one of them is not a colour, both are the default. A colour that
 * lets light through is laid over white, and the text over that ground.
 *
 * @param fg - The colour of the text.
 * @param bg - The colour of the ground.
 * @returns The two colours as they are written, the two that are seen and their contrast ratio.
 */
export const readPair = (fg: string, bg: string) => {
  const front = readColour(fg);
  const back = readColour(bg);
  const written = front && back ? { fg: fg.trim(), bg: bg.trim() } : usual;
  const ground = over(readColour(written.bg) as Colour, [255, 255, 255]);
  const text = over(readColour(written.fg) as Colour, ground);
  const [dark, light] = [luminance(ground), luminance(text)].sort((a, b) => a - b) as [
    number,
    number,
  ];
  /**
   * Writes seen colours for a style.
   *
   * @param rgb - Red, green and blue.
   * @returns The CSS colour.
   */
  const css = (rgb: number[]) => `rgb(${rgb.map(Math.round).join(', ')})`;
  return {
    fg: written.fg.toUpperCase(),
    bg: written.bg.toUpperCase(),
    text: css(text),
    ground: css(ground),
    ratio: (light + 0.05) / (dark + 0.05),
  };
};

/**
 * Writes a ratio with one decimal, as the board does, and cuts it down instead when rounding would reach a level that
 * the pair misses.
 *
 * @param ratio - The ratio.
 * @returns The ratio in the numbers of the language of the page, such as `16.5:1`.
 */
export const writeRatio = (ratio: number) => {
  const near = Math.round(ratio * 10) / 10;
  const shown = levels.some(([, least]) => ratio < least && near >= least)
    ? Math.floor(ratio * 10) / 10
    : near;
  return `${plain(shown, Number.isInteger(shown) ? 0 : 1)}:1`;
};

/** The face of the marks: the one of the board, then the glyphs that a Mac draws it with where the face has none. */
const markFace = `'${fontFamily('archivo-black')}', 'Lucida Grande', sans-serif`;

const ink = `var(--w-fg, ${brutalInk})`;
const loud = `var(--w-accent, ${brutalLoud})`;

const css = `
  .card { gap: 0; padding: 0; line-height: normal; }
  .label { padding: 14px 22px; border-bottom: 3px solid ${ink}; background: var(--w-bg, #FFFFFF); color: ${ink}; font-size: 16px; letter-spacing: normal; line-height: 1; }
  .body { display: contents; }
  .result { flex: none; padding: 0 22px; }
  .ratio { font-family: var(--w-display, ${brutalFace}); font-size: 42px; line-height: 0.9; letter-spacing: -0.04em; }
  .colours { margin: 6px 0 0; font-family: var(--w-font, ${brutalMono}); font-size: 12px; font-weight: 700; overflow-wrap: anywhere; }
  .verdicts { flex: none; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; padding: 0; border-top: 3px solid ${ink}; }
  .verdict { padding: 14px 22px; font-size: 16px; line-height: 1; white-space: nowrap; }
  .verdict:first-child { border-right: 3px solid ${ink}; background: ${loud}; color: ${ink}; }
  .verdict:last-child { background: ${ink}; color: ${loud}; }
  .mark { font-family: ${markFace}; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  @media (forced-colors: active) { .result, .verdict { forced-color-adjust: auto; } .verdict { border-top: 1px solid CanvasText; } }
`;

/**
 * Registers `<contrast-check>`: a card of the brutal family with the contrast ratio of two colours, drawn in them, and
 * the verdicts of AA and AAA for normal text, as the board card draws it. The two verdicts have their own two colours,
 * so a pair that fails stays readable; each says passes or fails in words and with a mark.
 * Attributes: `fg` (default `#000000`) and `bg` (`#FFE500`) as hex colours of three to eight digits; when one is not a
 * colour, both are the default, and the words of the table of defaults (`top-label`, `on-text` with `{fg}` and `{bg}`,
 * `pass-name`, `fail-name`).
 * Events: `result`, with `{ ratio, aa, aaa }`, for the first pair and for every other one.
 * Custom properties: `--w-bg` (the strip of the label), `--w-fg` (the frame and the ink of the label and the
 * verdicts), `--w-accent` (the loud colour of the verdicts), `--w-font`, `--w-display`, `--w-radius`, `--w-shadow`.
 *
 * @returns The registered element class.
 */
export const defineContrastCheck = () =>
  defineWidget(
    'contrast-check',
    // deck:code
    ({ props, emit }) => {
      useBrutal();
      const pair = computed(() => readPair(props.fg, props.bg));
      let sent = '';
      effect(() => {
        const { ratio, fg, bg } = pair.value;
        untracked(() => {
          if (sent === `${fg} ${bg}`) return;
          sent = `${fg} ${bg}`;
          emit('result', {
            ratio: Math.floor(ratio * 100) / 100,
            aa: ratio >= levels[0][1],
            aaa: ratio >= levels[1][1],
          });
        });
      });
      const written = computed(() => say(props.onText, { fg: pair.value.fg, bg: pair.value.bg }));
      const shell = card(
        () => props.topLabel,
        [
          div(
            { class: 'result' },
            div(
              { class: 'ratio' },
              computed(() => writeRatio(pair.value.ratio)),
            ),
            p({ class: 'colours', title: written }, written),
          ),
          div(
            { class: 'verdicts' },
            levels.map(([level, least]) => {
              const passes = computed(() => pair.value.ratio >= least);
              return span(
                { class: 'verdict' },
                `${level} `,
                span(
                  { class: 'mark', 'aria-hidden': 'true' },
                  computed(() => (passes.value ? '✓' : '✗')),
                ),
                span(
                  { class: 'c-vh' },
                  computed(() => (passes.value ? props.passName : props.failName)),
                ),
              );
            }),
          ),
        ],
      );
      effect(() => {
        shell.style.background = pair.value.ground;
        shell.style.color = pair.value.text;
      });
      return shell;
    },
    // deck:end
    {
      attributes: { fg: usual.fg, bg: usual.bg, ...wordAttributes(wordDefaults) },
      css: widgetCss(cardCss + brutalCss + css),
    },
  );
