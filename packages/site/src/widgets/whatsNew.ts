import { computed, defineWidget, effect, signal, tags, untracked, type Signal } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { action, controlsCss } from '@site/widgets/controls';
import { hiTechBoardFrame, hiTechCss, hiTechFace, useHiTech } from '@site/widgets/hiTech';
import { hostData, sharedWordAttributes, sharedWords } from '@site/widgets/hostData';
import { announcer, widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { div, li, p, span, ul } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'WHATS-NEW',
  'new-text': '{n} update since your last visit|{n} updates since your last visit',
  'none-text': 'You are up to date',
  cta: 'MARK AS READ',
};

/** The three titles of the board card, which show while the page gives no list. They are invented. */
const sampleData = [
  { id: 'sample-3', title: 'Dark theme for the docs' },
  { id: 'sample-2', title: 'Paste a whole code at once' },
  { id: 'sample-1', title: 'Faster first paint' },
];

/** The most items that are read from a list, and how many of them the card shows. */
const most = { read: 20, shown: 3 };

/** What the key of the storage starts with (B06). */
const storagePrefix = 'ecmact-whats-new:';

/** One item of the list. */
export interface Update {
  /** Its id, which is what the storage keeps. */
  id: string;
  /** Its title. */
  title: string;
}

/**
 * Reads the list of section 7.5: `[{ "id": text, "title": text }]`, newest first. An item of another shape is left
 * out, and at most twenty are read. A list that has items and no readable one is another shape.
 *
 * @param raw - The parsed JSON.
 * @returns The items, or `undefined` for another shape.
 */
export const readUpdates = (raw: unknown) => {
  if (!Array.isArray(raw)) return undefined;
  const read: Update[] = [];
  for (const item of raw as unknown[]) {
    if (read.length === most.read) break;
    const { id, title } = (item ?? {}) as { id?: unknown; title?: unknown };
    if (typeof id === 'string' && id.trim() && typeof title === 'string' && title.trim())
      read.push({ id, title });
  }
  return raw.length > 0 && read.length === 0 ? undefined : read;
};

/**
 * Counts the items that are new (B11): those above the one whose id is stored, and all of them when the id is not in
 * the list or there is none.
 *
 * @param items - The items, newest first.
 * @param read - The id of the newest item read.
 * @returns The number.
 */
export const newCount = (items: Update[], read: string | undefined) => {
  const at = items.findIndex((item) => item.id === read);
  return at < 0 ? items.length : at;
};

/**
 * Reads the stored id. A storage that is blocked reads as nothing stored, in silence (B08).
 *
 * @param key - The `storage-key`.
 * @returns The id, or `undefined`.
 */
const readStored = (key: string) => {
  try {
    return localStorage.getItem(storagePrefix + key) ?? undefined;
  } catch {
    return undefined;
  }
};

/**
 * Stores the id. A storage that is blocked or full keeps nothing, in silence: the mark then holds for the view of
 * the page (B11).
 *
 * @param key - The `storage-key`.
 * @param id - The id of the newest item read.
 */
const writeStored = (key: string, id: string) => {
  try {
    localStorage.setItem(storagePrefix + key, id);
  } catch {
    // the signal keeps the mark for this view.
  }
};

/** The mark of each key in this view of the page, which the instances of one key share. */
const marks = new Map<string, Signal<string | undefined>>();

/**
 * Finds the mark of a key, read from the storage the first time.
 *
 * @param key - The `storage-key`.
 * @returns The signal that holds the id of the newest item read.
 */
const markOf = (key: string) => {
  let mark = marks.get(key);
  if (!mark) {
    mark = signal(readStored(key));
    marks.set(key, mark);
  }
  return mark;
};

const css = `
  .card { gap: 0; border-radius: var(--w-radius, 8px); background: var(--w-bg, linear-gradient(170deg, #1D2420, #0D0F0E)); color: var(--w-accent, #9FE3C1); box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); line-height: normal; }
  .body { display: contents; }
  .label { font-size: 15px; line-height: normal; letter-spacing: 0.1em; }
  .news { flex: none; display: flex; align-items: center; gap: 16px; }
  .dot { box-sizing: border-box; flex: none; width: 56px; height: 56px; border-radius: 50%; display: grid; place-items: center; font-size: 22px; font-weight: 700; line-height: 1; border: 1px solid var(--w-accent, #9FE3C1); }
  .dot.on { border: 0; background: var(--w-accent, #9FE3C1); color: var(--w-on-accent, #0D0F0E); box-shadow: 0 0 30px 4px #9FE3C166; }
  @media (prefers-reduced-motion: no-preference) {
    @keyframes glow { from { box-shadow: 0 0 30px 4px #9FE3C166; } to { box-shadow: 0 0 56px 14px #9FE3C166; } }
    .dot.on { animation: glow 2s ease-in-out 2 alternate; }
  }
  .headline.clamp { flex: 1 1 0; min-width: 0; font-size: 18px; font-weight: 700; line-height: 1.15; color: var(--w-fg, #E4F7EC); -webkit-line-clamp: 3; line-clamp: 3; }
  .list { flex: none; display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; list-style: none; font-size: 14px; font-weight: 500; line-height: 1.3; color: #C5E9D5; }
  .list li { flex: none; }
  .mark, .again .c-btn { width: 100%; min-height: 44px; padding: 0 8px; border: 1px solid var(--w-accent, #9FE3C1); border-radius: 2px; background: transparent; color: var(--w-accent, #9FE3C1); font-size: 13px; font-weight: 700; line-height: 1; letter-spacing: 0.18em; overflow: hidden; }
  .card .mark[aria-disabled='true'] { border-style: solid; }
  .card .c-btn:focus-visible { outline: 3px solid var(--w-focus, var(--w-accent, #9FE3C1)); outline-offset: 2px; }
  .word { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-block: 0.3em; margin-block: -0.3em; }
  .slot { display: contents; }
  .fail { display: flex; flex-direction: column; gap: 6px; }
  .fail p { margin: 0; font-size: 13px; line-height: 1.3; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); }
`;

/**
 * Registers `<whats-new>`: a card of the hi-tech family that shows the three newest of the items of a list (at most
 * twenty are read), how many are new since the last visit, and a button that marks them read. Without `items` and
 * `src` it shows the sample of the board and tells a screen reader so; where the page asked for data and the sample
 * stands in for it, while loading and after a failure, the label says the sample word to everyone. Marking as read sends `read` for data of the page; with `storage-key` the
 * id of the newest item read is kept under `ecmact-whats-new:<key>` in `localStorage`, and nothing else is kept
 * anywhere. A storage that is blocked or full says nothing: the mark holds for the view of the page. When the data
 * cannot be read the card keeps the sample, says so in one line and offers a retry.
 * Attributes: `items` (a JSON list of `{ id, title }`, newest first, which wins over `src`), `src` (the address of
 * such a list), `storage-key`, the words of the table of defaults (`top-label`, `new-text`, `none-text`, `cta`) and
 * the shared words `sample-text`, `unavailable-text` and `retry-label`.
 * Events: `read` (`{ id }`), the id of the newest item.
 * Custom properties: `--w-bg`, `--w-fg` (the headline), `--w-accent`, `--w-on-accent`, `--w-font`, `--w-radius`,
 * `--w-shadow`, `--w-focus`.
 *
 * @returns The registered element class.
 */
export const defineWhatsNew = () =>
  defineWidget(
    'whats-new',
    ({ host, props, emit }) => {
      useHiTech();
      const feed = hostData(
        host,
        () => props.items,
        () => props.src,
        readUpdates,
      );
      /** The mark of an instance with no key, which lives with it and is stored nowhere. */
      const own = signal<string | undefined>(undefined);
      const key = computed(() => props.storageKey.trim());
      const mark = computed(() => (key.value ? markOf(key.value) : own));
      /** The mark of the sample, which is never stored and never shared. */
      const sampleMark = signal<string | undefined>(undefined);
      const sample = computed(() => feed.data.value === undefined);
      const items = computed(() => feed.data.value ?? sampleData);
      const count = computed(() =>
        newCount(items.value, sample.value ? sampleMark.value : mark.value.value),
      );
      const words = computed(() => sharedWords(props));
      const headline = computed(() =>
        count.value > 0 ? say(props.newText, { n: count.value }) : props.noneText,
      );
      const said = signal('');
      const voice = announcer(said);
      effect(() => voice.stop);
      // the line says only what is true now: a failure when it comes, nothing once something is new again.
      effect(() => {
        const line = feed.state.value === 'unavailable' ? words.value.unavailable : '';
        untracked(() => voice.say(line));
      });
      effect(() => {
        if (count.value > 0 && feed.state.peek() !== 'unavailable') untracked(() => voice.say(''));
      });
      /** Whether the page asked for data and the sample stands in for it, which every visitor is told. */
      const standIn = computed(
        () => sample.value && (props.items.trim() !== '' || props.src.trim() !== ''),
      );
      /** Marks every item read: nothing happens when none is new. */
      const markRead = () => {
        if (count.value === 0) return;
        const newest = (items.value[0] as Update).id;
        if (sample.value) sampleMark.value = newest;
        else {
          mark.value.value = newest;
          if (key.value) writeStored(key.value, newest);
          emit('read', { id: newest });
        }
        voice.say(props.noneText);
      };
      const button = action({ label: '', onpress: markRead });
      button.classList.add('mark');
      button.append(span({ class: 'word' }, () => props.cta));
      effect(() => {
        button.title = props.cta;
        button.setAttribute('aria-disabled', String(count.value === 0));
      });
      const label = computed(() =>
        standIn.value ? `${props.topLabel} · ${words.value.sample}` : props.topLabel,
      );
      /** Asks the address again and keeps the focus on the card. */
      const again = () => {
        voice.say('');
        feed.retry();
        button.focus();
      };
      /**
       * Makes the retry button.
       *
       * @returns The button.
       */
      const retryButton = () => {
        const retry = action({ label: '', onpress: again });
        retry.append(span({ class: 'word' }, words.value.retry));
        retry.title = words.value.retry;
        return retry;
      };
      return card(
        () => label.value,
        [
          div(
            { class: 'news' },
            span(
              {
                class: computed(() => (count.value > 0 ? 'dot on' : 'dot')),
                'aria-hidden': 'true',
              },
              () => String(count.value),
            ),
            span({ class: 'headline clamp', title: headline }, headline),
          ),
          ul({ class: 'list' }, () =>
            items.value.slice(0, most.shown).map((item) =>
              li(
                { class: 'clamp', title: item.title },
                // one text node, so that the mark and the title are shaped as on the board.
                span({ 'aria-hidden': 'true' }, `›\u00a0${item.title}`),
                span({ class: 'c-vh' }, item.title),
              ),
            ),
          ),
          div({ class: 'slot' }, () =>
            feed.state.value === 'unavailable'
              ? div(
                  { class: 'fail' },
                  p({ class: 'clamp', title: words.value.unavailable }, words.value.unavailable),
                  props.items.trim() === '' ? div({ class: 'again' }, retryButton()) : null,
                )
              : null,
          ),
          button,
          span({ class: 'c-vh' }, () => (sample.value && !standIn.value ? words.value.sample : '')),
          span({ class: 'c-vh', role: 'status' }, said),
        ],
      );
    },
    {
      attributes: {
        items: '',
        src: '',
        storageKey: '',
        ...wordAttributes(wordDefaults),
        ...sharedWordAttributes,
      },
      css: widgetCss(
        cardCss +
          hiTechCss +
          hiTechBoardFrame +
          controlsCss +
          css +
          `.card { font-family: var(--w-font, ${hiTechFace}); }`,
      ),
    },
  );
