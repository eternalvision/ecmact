import {
  batch,
  computed,
  defineWidget,
  effect,
  signal,
  tags,
  untracked,
  type ReadonlySignal,
} from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { controlsCss } from '@site/widgets/controls';
import { widgetCss } from '@site/widgets/kit';
import { organicCss, organicFace, useOrganic } from '@site/widgets/organic';
import { say, wordAttributes } from '@site/widgets/words';

const { button, div, p, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'poll',
  'votes-text': '{n} vote|{n} votes',
  'thanks-text': 'thanks',
  'mine-name': 'your vote',
  'sample-text': 'sample',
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
 * Makes the options, one button each, as the board draws them before and after the vote: a bar of the share behind the
 * text and the percentage on the right. A press is the vote; after it the buttons are unavailable, the bar of the
 * visitor's option is darker and a reader of the page hears which one it is.
 *
 * @param question - The question, which names the group.
 * @param options - The texts.
 * @param shares - The shares in percent.
 * @param mine - The index of the visitor's option, or -1.
 * @param mineName - The words that name the visitor's option.
 * @param vote - Called with the index of the option that was pressed.
 * @returns The group.
 */
const choices = (
  question: string,
  options: string[],
  shares: ReadonlySignal<number[]>,
  mine: ReadonlySignal<number>,
  mineName: () => string,
  vote: (at: number) => void,
) =>
  div(
    { class: options.length > 3 ? 'opts four' : 'opts', role: 'group', 'aria-label': question },
    options.map((text, at) =>
      button(
        {
          type: 'button',
          class: computed(() => (mine.value === at ? 'opt mine' : 'opt')),
          'aria-disabled': computed(() => (mine.value < 0 ? null : 'true')),
          title: text,
          /**
           * Votes for this option.
           */
          onclick: () => {
            vote(at);
          },
        },
        span({
          class: 'bar',
          'aria-hidden': 'true',
          style: computed(() => ({ width: `${shares.value[at]}%` })),
        }),
        span(
          { class: 'row' },
          span({ class: 'name', title: text }, text),
          () => (mine.value === at ? span({ class: 'c-vh' }, ` ${mineName()}`) : null),
          span(
            { class: 'num' },
            computed(() => `${shares.value[at]}%`),
          ),
        ),
      ),
    ),
  );

const css = `
  .card { gap: 0; padding: 44px 30px 32px; border-radius: var(--w-radius, 44% 56% 50% 50% / 28% 30% 32% 34%); background: var(--w-bg, #EADFC3); color: var(--w-fg, #3A2E14); box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); font-family: var(--w-font, ${organicFace}); line-height: normal; }
  .label { padding: 0; font-size: 15px; line-height: normal; }
  .body { display: contents; }
  .question { margin: 0; font-family: var(--w-display, ${organicFace}); font-size: 28px; font-style: italic; font-weight: 400; line-height: 1.05; text-align: center; }
  .question.clamp { -webkit-line-clamp: 2; line-clamp: 2; padding: 3px 2px; margin: -3px -2px; }
  .stage { flex: none; width: 100%; }
  .opts { display: flex; flex-direction: column; gap: 8px; }
  .opts.four { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .opts.four .opt { padding: 0 8px; }
  .opts.four .row { flex-direction: column; align-items: flex-start; gap: 4px; }
  .opts.four .name { max-width: 100%; padding: 3px 2px; margin: -3px -2px; }
  .opts.four .num { font-size: 12px; }
  .opt { position: relative; overflow: hidden; box-sizing: border-box; display: flex; align-items: center; width: 100%; min-height: 44px; margin: 0; padding: 0 16px; border: 0; background: #F6F0DE; color: var(--w-fg, #3A2E14); cursor: pointer; font: inherit; font-size: 16px; line-height: 1; text-align: start; }
  .opt[aria-disabled='true'] { cursor: default; }
  .opt:nth-child(1) { border-radius: 18px 26px 16px 22px / 16px 22px 14px 18px; }
  .opt:nth-child(2) { border-radius: 24px 16px 22px 14px / 20px 14px 18px 12px; }
  .opt:nth-child(3) { border-radius: 16px 22px 26px 18px / 14px 18px 22px 16px; }
  .opt:nth-child(4) { border-radius: 22px 18px 16px 26px / 18px 16px 14px 22px; }
  .bar { position: absolute; inset: 0 auto 0 0; background: #E3D3AC; }
  .mine .bar { background: var(--w-accent, #C9A66B); }
  .row { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; }
  .name { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 6px 2px; margin: -6px -2px; }
  .num { flex: none; font-variant-numeric: tabular-nums; }
  .opt:focus-visible { outline: 3px solid var(--w-focus, #3A2E14); outline-offset: 2px; }
  @media (forced-colors: active) { .opt { border: 1px solid ButtonText; } .opt.mine { border-width: 3px; } }
  .caption { font-size: 14px; line-height: normal; text-align: center; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;

/**
 * Registers `<poll-card>`: a card of the organic family that asks one question, as the board card draws it (D232). Each
 * option is a button with its share, and a press is the vote: one per page view. After it the shares hold the vote, the
 * bar of the visitor's option is darker and a reader of the page hears "your vote". The vote is counted on the card
 * until the page sets `votes` again. Nothing is stored or sent: the vote leaves in the event only.
 * Attributes: `question` (the text; empty shows the sample question), `options` (a JSON list of two to four texts;
 * anything else shows the sample options), `votes` (a JSON list of whole counts, one for each option; empty or of
 * another length shows sample counts, and the caption says so, also after a vote), `voted` (the index of the option the visitor chose
 * before; the card then starts with it marked) and the words of the table of defaults (`top-label`, `votes-text`,
 * `thanks-text`, `mine-name`, `sample-text`, which the caption shows for sample counts; on the board's own sample the
 * caption drops it after a vote, and only a screen reader still hears it).
 * Events: `vote`, with `{ index, option }`, when the visitor presses an option.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-font`, `--w-display`, `--w-radius`, `--w-shadow`.
 *
 * @returns The registered element class.
 */
export const definePollCard = () =>
  defineWidget(
    'poll-card',
    // deck:code
    ({ props, emit }) => {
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
      };
      const shares = computed(() => sharesOf(counts.value));
      // the board's own card after a press: its caption says thanks in the place of the word of the sample (D232).
      const boardVote = computed(
        () =>
          mine.value >= 0 &&
          given.value === undefined &&
          props.question.trim() === '' &&
          readOptions(props.options) === undefined &&
          readVoted(props.voted, options.value.length) === undefined,
      );
      const caption = computed(() => {
        const total = counts.value.reduce((sum, count) => sum + count, 0);
        // invented counts are named as a sample wherever they show (B03).
        const sample = given.value === undefined && !boardVote.value ? props.sampleText : '';
        return [say(props.votesText, { n: total }), sample, mine.value >= 0 ? props.thanksText : '']
          .filter((part) => part !== '')
          .join(' · ');
      });
      const shell = card(
        () => props.topLabel,
        [
          div({ class: 'question clamp', title: question }, question),
          div({ class: 'stage' }, () =>
            choices(question.value, options.value, shares, mine, () => props.mineName, vote),
          ),
          p({ class: 'caption clamp', 'aria-live': 'polite', title: caption }, caption),
        ],
      );
      shell.append(span({ class: 'c-vh' }, () => (boardVote.value ? props.sampleText : '')));
      return shell;
    },
    // deck:end
    {
      attributes: {
        question: '',
        options: '',
        votes: '',
        voted: '',
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(cardCss + organicCss + controlsCss + css),
    },
  );
