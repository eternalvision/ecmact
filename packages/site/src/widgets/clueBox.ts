import { batch, computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { announcer, fontFamily, useFonts, widgetCss } from '@site/widgets/kit';

const { button, div, input, p, span } = tags;

const css = `
  :host {
    display: block;
    max-width: 21.25rem;
    font-family: var(--w-font, '${fontFamily('baskervville')}', Baskerville, 'Baskerville Old Face', Georgia, serif);
    font-size: 15px;
    line-height: 1.5;
  }
  .box {
    --muted: color-mix(in srgb, var(--w-fg, #0f4633) 80%, var(--w-bg, #e3efd9));
    --ring: color-mix(in srgb, var(--w-fg, #0f4633) 55%, var(--w-bg, #e3efd9));
    --leaf: var(--w-accent, #2f7a58);
    position: relative;
    box-sizing: border-box;
    padding: 20px 22px 20px;
    border-radius: 28px 4px 28px 4px;
    background: var(--w-bg, #e3efd9);
    color: var(--w-fg, #0f4633);
    overflow: hidden;
  }
  .box::before {
    content: ''; position: absolute; top: 0; right: 0; width: 150px; height: 120px; pointer-events: none; opacity: 0.16;
    background:
      linear-gradient(var(--w-fg, #0f4633), var(--w-fg, #0f4633)) 18px 18px / 18px 18px no-repeat,
      linear-gradient(var(--w-fg, #0f4633), var(--w-fg, #0f4633)) 72px 36px / 18px 18px no-repeat,
      linear-gradient(var(--w-fg, #0f4633), var(--w-fg, #0f4633)) 108px 0 / 18px 18px no-repeat,
      linear-gradient(var(--w-fg, #0f4633), var(--w-fg, #0f4633)) 126px 72px / 18px 18px no-repeat,
      repeating-linear-gradient(90deg, color-mix(in srgb, var(--w-fg, #0f4633) 30%, transparent) 0 1px, transparent 1px 18px),
      repeating-linear-gradient(0deg, color-mix(in srgb, var(--w-fg, #0f4633) 30%, transparent) 0 1px, transparent 1px 18px);
  }
  .box > * { position: relative; }
  .kicker { font-style: italic; color: var(--muted); }
  .clue { margin: 10px 0 22px; max-width: 15ch; font-size: 29px; font-style: italic; font-weight: 400; line-height: 1.08; letter-spacing: -0.01em; }
  .clue span { color: var(--muted); }
  .cells { container-type: inline-size; display: grid; grid-template-columns: repeat(var(--n), minmax(0, 60px)); gap: 8px; }
  .cells input {
    box-sizing: border-box; width: 100%; aspect-ratio: 1; min-width: 0; padding: 0; border: 1.5px solid var(--w-fg, #0f4633); border-radius: 16px 3px 16px 3px;
    background: var(--w-cell, #f4f9ef); color: var(--w-fg, #0f4633); font: inherit; font-weight: 600; text-align: center;
    font-size: min(24px, calc(100cqw / var(--n) * 0.5)); caret-color: var(--leaf);
  }
  .cells input.good { background: var(--leaf); border-color: var(--leaf); color: var(--w-on-accent, #f4f9ef); }
  .cells input.wrong { color: var(--w-wrong, #b4233f); border-color: var(--w-wrong, #b4233f); box-shadow: 0 0 0 2px var(--w-wrong, #b4233f); }
  .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin-top: 18px; }
  .acts button {
    min-height: 44px; padding: 0 22px; border: 0; border-radius: 18px 3px 18px 3px; background: var(--w-fg, #0f4633); color: var(--w-bg, #e3efd9);
    font: inherit; font-weight: 600; cursor: pointer;
  }
  .acts button.reveal {
    padding: 0 2px; background: none; color: var(--w-fg, #0f4633); font-weight: 400; text-decoration: underline; text-underline-offset: 4px;
    text-decoration-color: color-mix(in srgb, var(--w-fg, #0f4633) 40%, transparent);
  }
  .line { margin: 14px 0 0; }
  .by { margin: 0; font-size: 14px; font-style: italic; color: var(--muted); }
  input:focus-visible { outline: none; border-color: var(--leaf); box-shadow: 0 0 0 3px color-mix(in srgb, var(--leaf) 45%, transparent); }
  button:focus-visible { outline: 2px solid var(--leaf); outline-offset: 3px; }
  @media (prefers-reduced-motion: no-preference) {
    .cells input.good { animation: flip 0.45s ease-out both; animation-delay: calc(var(--i) * 90ms); }
    @keyframes flip { from { transform: rotateY(-180deg); } }
    .cells input.wrong { animation: shake 0.32s ease-in-out; }
    @keyframes shake { 25% { transform: translateX(-5px); } 75% { transform: translateX(5px); } }
  }
`;

/** The answer when the attribute holds no letter. */
const defaultAnswer = 'PEAR';
/** The most letters of an answer: more would leave cells under 24 px at 360 px. */
const mostLetters = 8;
/** The scripts whose letters are typed through an input method. */
const imeScripts = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
/** What the line under the buttons says until something has happened. */
const idle = 'Set by the host page through two attributes.';

/** How a cell stands after a check. */
type Mark = '' | 'good' | 'wrong';

/**
 * Tells whether a character is a letter.
 *
 * @param char - The character.
 * @returns `true` for a letter of any script.
 */
const isLetter = (char: string) => /^\p{L}$/u.test(char);

/**
 * Reads the answer: its letters in capitals, whatever the script, with spaces, digits and marks left out.
 *
 * @param value - The attribute value.
 * @returns At most eight letters; `PEAR` when the value has none.
 */
export const parseAnswer = (value: string | null | undefined) => {
  const found = [...(value ?? '')].filter((char) => isLetter(char)).join('');
  return found === ''
    ? defaultAnswer
    : [...found.toLocaleUpperCase()].slice(0, mostLetters).join('');
};

/**
 * Registers `<clue-box>`: one crossword clue with a cell for each letter. A letter goes into the cell in capitals and
 * the focus moves on; the arrows, Home and End move between the cells and Backspace clears one, and from an empty cell
 * goes back. Anything that is no letter is ignored. The right word solves it as soon as it is typed. Check marks each
 * letter that is typed as right (yellow) or wrong (rose, with a text for a screen reader); it never shows the right
 * letter of a wrong one. Reveal fills the answer in and locks the cells; that is not a solution.
 * Attributes: `clue` (the text of the clue), `answer` (its letters; at most eight, anything else is dropped; `PEAR`
 * when none is left). A change of either starts again. A message that repeats, such as the same result of Check twice, is announced again.
 * Event: `solved` with `{ answer }`, when the typed word becomes the answer; again only if it stops being right and
 * becomes right again.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-on-accent`, `--w-cell`, `--w-wrong`, `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineClueBox = () =>
  defineWidget(
    'clue-box',
    ({ props, emit }) => {
      useFonts(['baskervville']);
      const answer = computed(() => parseAnswer(props.answer));
      const typed = signal<string[]>([]);
      const marks = signal<Mark[]>([]);
      const note = signal('');
      const solved = signal(false);
      const shown = signal(false);
      const speech = announcer(note);
      /**
       * Names what the cells are set against: a change of the answer or of the clue starts again.
       *
       * @returns The text.
       */
      const snapshot = () => `${props.clue}|${answer.value}`;
      effect(() => {
        snapshot();
        untracked(() => {
          const letters = answer.peek().length;
          batch(() => {
            typed.value = Array.from({ length: letters }, () => '');
            marks.value = Array.from({ length: letters }, (): Mark => '');
            solved.value = false;
            shown.value = false;
          });
          speech.say('');
        });
      });
      effect(() =>
        untracked(() => () => {
          speech.stop();
        }),
      );
      /**
       * Lists the letters of the answer, one for each cell.
       *
       * @returns The letters.
       */
      const wanted = () => [...answer.peek()];
      /**
       * Tells whether the answer is typed through an input method, which composes a letter over several events: only
       * Han, Hiragana, Katakana and Hangul are. Keyboards that compose Latin letters keep moving cell to cell.
       *
       * @returns True when the keys and the input wait for the end of the composition.
       */
      const needsIme = () => imeScripts.test(answer.peek());
      /**
       * Moves the focus to a cell of the same row.
       *
       * @param from - A cell.
       * @param to - The place to go to; a place outside the row is the nearest end.
       */
      const go = (from: HTMLElement, to: number) => {
        const cells = [...(from.parentElement as HTMLElement).children] as HTMLElement[];
        cells[Math.max(0, Math.min(cells.length - 1, to))]?.focus();
      };
      /**
       * Writes a letter, or none, in a cell. A word that is right solves it; one that stops being right takes the
       * marks and the solution back.
       *
       * @param index - The cell.
       * @param letter - The letter in capitals, or an empty text to clear the cell.
       */
      const put = (index: number, letter: string) => {
        const next = typed.peek().map((old, place) => (place === index ? letter : old));
        const right = next.join('') === answer.peek();
        const was = solved.peek();
        batch(() => {
          typed.value = next;
          solved.value = right;
          marks.value = right
            ? next.map((): Mark => 'good')
            : marks.peek().map((old, place): Mark => (was || place === index ? '' : old));
        });
        speech.say(right ? 'Solved.' : '');
        if (right && !was) emit('solved', { answer: answer.peek() });
      };
      /**
       * Takes the keys of a cell: letters, Backspace and the keys that move.
       *
       * @param index - The cell.
       * @returns The handler.
       */
      const keys = (index: number) => (event: KeyboardEvent) => {
        const cell = event.currentTarget as HTMLInputElement;
        const { key } = event;
        if ((event.isComposing || event.keyCode === 229) && needsIme()) return;
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        const moves: Record<string, number> = {
          ArrowLeft: index - 1,
          ArrowRight: index + 1,
          Home: 0,
          End: typed.peek().length - 1,
        };
        if (key in moves) {
          event.preventDefault();
          go(cell, moves[key] as number);
        } else if (key === 'Backspace') {
          event.preventDefault();
          if (shown.peek()) return;
          if (typed.peek()[index]) {
            put(index, '');
          } else if (index > 0) {
            put(index - 1, '');
            go(cell, index - 1);
          }
        } else if ([...key].length === 1) {
          event.preventDefault();
          if (shown.peek() || !isLetter(key)) return;
          put(index, key.toLocaleUpperCase());
          go(cell, index + 1);
        }
      };
      /**
       * Takes the last letter of a text that came into a cell, and shows in the cell only what is kept. An empty text
       * clears the cell.
       *
       * @param index - The cell.
       * @param cell - Its input.
       * @param text - What came in.
       * @param focus - Whether the focus moves on to the next cell; false when the visitor already left this cell.
       */
      const take = (index: number, cell: HTMLInputElement, text: string, focus = true) => {
        const letter = [...text].reverse().find((char) => isLetter(char));
        if (!shown.peek() && (letter !== undefined || text === '')) {
          put(index, letter === undefined ? '' : letter.toLocaleUpperCase());
          if (letter !== undefined && focus) go(cell, index + 1);
        }
        cell.value = typed.peek()[index] as string;
      };
      /**
       * Takes a letter that came in as text, as a phone keyboard or a paste sends it. Text that an input method is
       * still composing is left alone until the composition ends.
       *
       * @param index - The cell.
       * @returns The handler.
       */
      const typedIn = (index: number) => (event: Event) => {
        if ((event as InputEvent).isComposing && needsIme()) return;
        const cell = event.currentTarget as HTMLInputElement;
        take(index, cell, cell.value);
      };
      /**
       * Takes the letter that an input method has composed, when the composition ends; a cancelled one changes nothing.
       *
       * @param index - The cell.
       * @returns The handler.
       */
      const composed = (index: number) => (event: Event) => {
        const cell = event.currentTarget as HTMLInputElement;
        const { data } = event as CompositionEvent;
        if (data === '') cell.value = typed.peek()[index] as string;
        else take(index, cell, data, (cell.getRootNode() as ShadowRoot).activeElement === cell);
      };
      /** Marks each typed letter as right or wrong, and says which are wrong and not what they should be. */
      const check = () => {
        if (solved.peek()) {
          speech.say('Solved.');
          return;
        }
        const want = wanted();
        const next = typed.peek().map((letter, place): Mark => {
          if (letter === '') return '';
          return letter === want[place] ? 'good' : 'wrong';
        });
        const wrong = next.flatMap((mark, place) => (mark === 'wrong' ? [place + 1] : []));
        const filled = typed.peek().filter((letter) => letter !== '').length;
        marks.value = next;
        if (filled === 0) speech.say('Type a letter first.');
        else if (wrong.length === 1) speech.say(`Letter ${wrong[0]} is wrong.`);
        else if (wrong.length > 1) speech.say(`Letters ${wrong.join(', ')} are wrong.`);
        else speech.say(`${filled} of ${want.length} letters filled, none wrong so far.`);
      };
      /**
       * Fills the answer in and locks the cells. The buttons go away, so the focus moves to the first cell.
       *
       * @param event - The press of the Reveal button.
       */
      const showAnswer = (event: Event) => {
        const root = (event.currentTarget as HTMLElement).getRootNode() as ShadowRoot;
        batch(() => {
          typed.value = wanted();
          marks.value = wanted().map((): Mark => 'good');
          shown.value = true;
        });
        speech.say('The answer is shown.');
        root.querySelector<HTMLInputElement>('.cells input')?.focus();
      };
      /**
       * Makes the cell of a letter.
       *
       * @param _ - Nothing; the places only count the cells.
       * @param index - The place.
       * @returns The input.
       */
      const cell = (_: unknown, index: number) =>
        input({
          type: 'text',
          autocomplete: 'off',
          autocapitalize: 'characters',
          spellcheck: false,
          maxlength: 2,
          readonly: shown,
          class: computed(() => marks.value[index] as Mark),
          value: computed(() => typed.value[index] as string),
          'aria-label': computed(() => {
            const mark = marks.value[index];
            const tail = mark === 'good' ? ', right' : mark === 'wrong' ? ', wrong' : '';
            return `Letter ${index + 1} of ${answer.value.length}${tail}`;
          }),
          'aria-invalid': computed(() => (marks.value[index] === 'wrong' ? 'true' : undefined)),
          style: { '--i': index },
          onkeydown: keys(index),
          oninput: typedIn(index),
          oncompositionend: composed(index),
        });
      const count = computed(() => answer.value.length);
      const kicker = computed(
        () => `Crossword clue · ${count.value} ${count.value === 1 ? 'letter' : 'letters'}`,
      );

      return div(
        { class: 'box' },
        div({ class: 'kicker' }, kicker),
        p(
          { class: 'clue' },
          () => props.clue,
          ' ',
          span(() => `(${count.value})`),
        ),
        () =>
          div(
            {
              class: 'cells',
              role: 'group',
              'aria-label': `Answer, ${count.value} letters`,
              style: { '--n': count.value },
            },
            Array.from({ length: count.value }, cell),
          ),
        () =>
          !shown.value &&
          div(
            { class: 'acts' },
            button({ type: 'button', onclick: check }, 'Check'),
            button({ type: 'button', class: 'reveal', onclick: showAnswer }, 'Reveal'),
          ),
        div(
          { class: 'line' },
          p({ class: 'by', role: 'status' }, () => note.value),
          p({ class: 'by idle', hidden: computed(() => note.value !== '') }, idle),
        ),
      );
    },
    {
      attributes: { clue: 'Fruit that sounds like a couple', answer: defaultAnswer },
      css: widgetCss(css),
    },
  );
