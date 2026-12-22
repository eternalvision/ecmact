import { batch, computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { controlsCss } from '@site/widgets/controls';
import { sharedWords } from '@site/widgets/hostData';
import { widgetCss } from '@site/widgets/kit';
import { organicCss, organicFace, useOrganic } from '@site/widgets/organic';
import { say, wordAttributes } from '@site/widgets/words';

const { button, div, li, p, span, ul } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'poll',
  'votes-text': '{n} vote|{n} votes',
  'thanks-text': 'thanks',
  'mine-name': 'your vote',
};

/**
 * The template state of the widget (D202): the question, the options and the votes that show while the host page
 * gives none. They are invented, and the caption says so (PL19).
 */
const sampleData = {
  question: 'Tabs or spaces?',
  options: ['Tabs', 'Spaces', 'Linter decides'],
  votes: [14, 9, 3, 2],
};

/** The fewest and the most options of a poll. */
export const optionRange = { least: 2, most: 4 } as const;

/** The largest vote count that the card shows. */
const mostVotes = 999_999;

/**
 * Parses a JSON text that holds a list.
 *
 * @param value - The value of an attribute.
 * @returns The list, or `undefined` for an empty text, a malformed one or another shape.
 */
const readList = (value: string) => {
  if (value.trim() === '') return undefined;
  try {
    const data: unknown = JSON.parse(value);
    return Array.isArray(data) ? (data as unknown[]) : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Reads the attribute `options` (AC-06): a JSON list of two to four texts that are not empty. Anything else is no
 * list, and the card shows its sample options.
 *
 * @param value - The value of the attribute.
 * @returns The options with no space around them, or `undefined`.
 */
export const readOptions = (value: string) => {
  const list = readList(value);
  if (!list || list.length < optionRange.least || list.length > optionRange.most) return undefined;
  const texts = list.map((item) => (typeof item === 'string' ? item.trim() : ''));
  return texts.every((text) => text !== '') ? texts : undefined;
};

/**
 * Reads the attribute `votes`: a JSON list of whole counts, as many as there are options. A list of another length
 * or with another kind of item is no list (AC-06), and the card shows its sample counts.
 *
 * @param value - The value of the attribute.
 * @param count - The number of options.
 * @returns The counts, or `undefined`.
 */
export const readVotes = (value: string, count: number) => {
  const list = readList(value);
  if (!list || list.length !== count) return undefined;
  const whole = list.every(
    (item) => typeof item === 'number' && Number.isInteger(item) && item >= 0 && item <= mostVotes,
  );
  return whole ? (list as number[]) : undefined;
};

/**
 * Reads the attribute `voted`: the index of the option that the visitor chose before, as the host page knows it.
 *
 * @param value - The value of the attribute.
 * @param count - The number of options.
 * @returns The index, or `undefined`.
 */
export const readVoted = (value: string, count: number) => {
  const text = value.trim();
  const at = text === '' ? Number.NaN : Number(text);
  return Number.isInteger(at) && at >= 0 && at < count ? at : undefined;
};

/**
 * Works out the share of each count, in whole percent of the total; no votes is 0 each.
 *
 * @param counts - The counts.
 * @returns The shares.
 */
export const sharesOf = (counts: number[]) => {
  const total = counts.reduce((sum, count) => sum + count, 0);
  return counts.map((count) => (total === 0 ? 0 : Math.round((count / total) * 100)));
};

/**
 * Makes the options before the vote: one button each, which is the press that votes.
 *
 * @param question - The question, which names the group.
 * @param options - The texts.
 * @param vote - Called with the index of the option that was pressed.
 * @returns The group.
 */
const choices = (question: string, options: string[], vote: (at: number) => void) =>
  div(
    { class: options.length > 3 ? 'opts four' : 'opts', role: 'group', 'aria-label': question },
    options.map((text, at) =>
      button(
        {
          type: 'button',
          class: 'opt',
          title: text,
          /**
           * Votes for this option.
           */
          onclick: () => {
            vote(at);
          },
        },
        span({ class: 'name clamp', title: text }, text),
      ),
    ),
  );

/**
 * Makes the result after the vote: a list with the share and the count of every option. The option of the visitor is
 * marked with a tick, a heavier border and the words "your vote" for assistive technology, so no colour stands alone.
 *
 * @param question - The question, which names the list.
 * @param options - The texts.
 * @param counts - The counts, with the visitor's vote in.
 * @param mine - The index of the visitor's option.
 * @param mineName - The words that name the visitor's option.
 * @returns The list.
 */
const results = (
  question: string,
  options: string[],
  counts: number[],
  mine: number,
  mineName: string,
) => {
  const shares = sharesOf(counts);
  return ul(
    { class: 'opts results', role: 'list', tabindex: -1, 'aria-label': question },
    options.map((text, at) =>
      li(
        { class: at === mine ? 'opt mine' : 'opt', title: text },
        span({ class: 'bar', 'aria-hidden': 'true', style: { width: `${shares[at]}%` } }),
        span(
          { class: 'row' },
          span(
            { class: 'name clamp', title: text },
            at === mine ? span({ 'aria-hidden': 'true' }, '✓ ') : null,
            text,
            at === mine ? span({ class: 'c-vh' }, ` ${mineName}`) : null,
          ),
          span({ class: 'num' }, `${counts[at]} · ${shares[at]}%`),
        ),
      ),
    ),
  );
};

const css = `
  .card { padding: 38px 28px 28px; font-family: var(--w-font, ${organicFace}); }
  .body { align-items: stretch; justify-content: space-between; gap: 8px; }
  .question { margin: 0; font-family: var(--w-display, ${organicFace}); font-size: 22px; font-style: italic; font-weight: 400; line-height: 1.1; text-align: center; }
  .question.clamp { -webkit-line-clamp: 2; line-clamp: 2; }
  .opts { display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; list-style: none; }
  .opts.four { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  button.opt { padding: 4px 12px; }
  li.opt { min-height: 34px; padding: 2px 14px; }
  .opt { position: relative; overflow: hidden; box-sizing: border-box; display: flex; align-items: center; width: 100%; min-height: 44px; padding: 4px 16px; border: 2px solid transparent; background: #F1F4E8; color: var(--w-fg, #2F4A2A); font: inherit; font-size: 16px; line-height: 1.2; text-align: start; }
  button.opt { cursor: pointer; border-color: var(--w-accent, #587A3B); }
  .opt:nth-child(1) { border-radius: 18px 26px 16px 22px / 16px 22px 14px 18px; }
  .opt:nth-child(2) { border-radius: 24px 16px 22px 14px / 20px 14px 18px 12px; }
  .opt:nth-child(3) { border-radius: 16px 22px 26px 18px / 14px 18px 22px 16px; }
  .opt:nth-child(4) { border-radius: 22px 18px 16px 26px / 18px 16px 14px 22px; }
  .bar { position: absolute; inset: 0 auto 0 0; background: #C5D3AE; }
  .mine { border-color: var(--w-fg, #2F4A2A); font-weight: 700; }
  .mine .bar { background: #A8C08C; }
  .row { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; }
  .name.clamp { flex: 0 1 auto; min-width: 0; -webkit-line-clamp: 2; line-clamp: 2; }
  .row .name.clamp { flex: 1 1 0; -webkit-line-clamp: 1; line-clamp: 1; }
  .num { flex: none; font-size: 14px; font-variant-numeric: tabular-nums; }
  .opt:focus-visible, .results:focus-visible { outline: 3px solid var(--w-focus, #2F4A2A); outline-offset: 2px; }
  .caption { text-align: center; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;

/**
 * Registers `<poll-card>`: a card of the organic family that asks one question. Each option is a button, and a press
 * is the vote: one per page view. After it the options become a list with the share and the count of each, the
 * visitor's option marked by a tick, a heavier border and a spoken "your vote". The vote is counted on the card until
 * the page sets `votes` again. Nothing is stored or sent: the vote leaves in the event only.
 * Attributes: `question` (the text; empty shows the sample question), `options` (a JSON list of two to four texts;
 * anything else shows the sample options), `votes` (a JSON list of whole counts, one for each option; empty or of
 * another length shows sample counts, and the caption says so), `voted` (the index of the option the visitor chose
 * before; the card then starts with the result), `sample-text` (the word of the sample, which follows the language of
 * the page) and the words of the table of defaults (`top-label`, `votes-text`, `thanks-text`, `mine-name`).
 * Events: `vote`, with `{ index, option }`, when the visitor presses an option.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-font`, `--w-display`, `--w-radius`, `--w-shadow`.
 *
 * @returns The registered element class.
 */
export const definePollCard = () =>
  defineWidget(
    'poll-card',
    // deck:code
    ({ host, props, emit }) => {
      useOrganic();
      const mine = signal(-1);
      const bonus = signal(0);
      const options = computed(() => readOptions(props.options) ?? sampleData.options);
      const given = computed(() => readVotes(props.votes, options.value.length));
      const counts = computed(() => {
        const base = given.value ?? sampleData.votes.slice(0, options.value.length);
        return base.map((count, at) => count + (at === mine.value ? bonus.value : 0));
      });
      const question = computed(() => props.question.trim() || sampleData.question);
      // a vote that the page knew of before, and a new tally from the page, which already holds the visitor's vote.
      effect(() => {
        // a new question or new options, or a `voted` that went away, is a poll the visitor has not voted in.
        void props.question;
        const at = readVoted(props.voted, options.value.length);
        untracked(() => {
          mine.value = at ?? -1;
          bonus.value = 0;
        });
      });
      effect(() => {
        void props.votes;
        untracked(() => (bonus.value = 0));
      });
      /**
       * Takes the vote of the visitor, once, and tells the page.
       *
       * @param at - The index of the option.
       */
      const vote = (at: number) => {
        if (mine.peek() >= 0) return;
        batch(() => {
          mine.value = at;
          bonus.value = 1;
        });
        emit('vote', { index: at, option: options.peek()[at] });
        // the buttons are gone, so the focus goes to the result.
        queueMicrotask(() => host.shadowRoot?.querySelector<HTMLElement>('.results')?.focus());
      };
      const caption = computed(() =>
        [
          say(props.votesText, { n: counts.value.reduce((sum, count) => sum + count, 0) }),
          given.value === undefined
            ? sharedWords({ sampleText: props.sampleText, unavailableText: '', retryLabel: '' })
                .sample
            : '',
          mine.value >= 0 ? props.thanksText : '',
        ]
          .filter((part) => part !== '')
          .join(' · '),
      );
      return card(
        () => props.topLabel,
        [
          div({ class: 'question clamp', title: question }, question),
          div({ class: 'stage' }, () => {
            if (mine.value < 0) return choices(question.value, options.value, vote);
            const list = results(
              question.value,
              options.value,
              counts.value,
              mine.value,
              props.mineName,
            );
            // a new tally rebuilds the list: the focus it held goes to the new one.
            if (host.shadowRoot?.activeElement?.classList.contains('results'))
              queueMicrotask(() => list.focus());
            return list;
          }),
          p({ class: 'caption clamp', 'aria-live': 'polite', title: caption }, caption),
        ],
      );
    },
    // deck:end
    {
      attributes: {
        question: '',
        options: '',
        votes: '',
        voted: '',
        sampleText: '',
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(cardCss + organicCss + controlsCss + css),
    },
  );
