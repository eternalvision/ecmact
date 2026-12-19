import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { loadFeed, type FeedError } from '@site/widgets/api';
import { fontFamily, moveIndex, readNumber, useFonts, widgetCss } from '@site/widgets/kit';

const { button, div } = tags;

const css = `
  :host {
    display: block;
    max-width: 24rem;
    font: 400 14px/1.35 var(--w-font, '${fontFamily('barlow')}', 'Barlow', 'Segoe UI', system-ui, sans-serif);
  }
  .plate {
    --mist: color-mix(in srgb, var(--w-fg, #e9eefb) 68%, var(--w-bg, #0d1222));
    --line: color-mix(in srgb, var(--w-fg, #e9eefb) 14%, transparent);
    --disp: var(--w-font, '${fontFamily('barlow-semi-condensed')}', 'Barlow', 'Segoe UI', system-ui, sans-serif);
    position: relative;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    padding: 6px 20px 18px;
    border-radius: var(--w-radius, 6px);
    color: var(--w-fg, #e9eefb);
    background:
      radial-gradient(220px 160px at 64px 118px, color-mix(in srgb, var(--l) 16%, transparent), transparent 70%),
      linear-gradient(180deg, var(--w-bg, #0d1222), color-mix(in srgb, var(--w-bg, #0d1222) 86%, #000000));
    border: 1px solid color-mix(in srgb, var(--l) 18%, #1a2238);
    box-shadow: 0 0 0 1px #000, 0 24px 60px -24px color-mix(in srgb, var(--l) 35%, transparent);
  }
  .plate[data-lamp='ok'] { --l: #3cf2b4; }
  .plate[data-lamp='wait'] { --l: #ffb648; }
  .plate[data-lamp='fail'] { --l: #ff7a7a; }
  .plate[data-lamp='odd'] { --l: #e07bff; }
  .plate[data-lamp='idle'] { --l: #9aa6c4; }
  .tabs { display: flex; gap: 18px; min-height: 44px; padding-inline-end: 130px; border-bottom: 1px solid var(--line); }
  .tabs button {
    position: relative; min-height: 44px; padding: 12px 0 10px; border: 0; background: none; color: var(--mist);
    font: 500 14px/1 var(--disp); letter-spacing: 0.02em; cursor: pointer;
  }
  .tabs button[aria-selected='true'] { color: var(--w-fg, #e9eefb); font-weight: 700; }
  .tabs button[aria-selected='true']::after {
    content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; border-radius: 1px; background: var(--l); box-shadow: 0 0 10px var(--l);
  }
  .body { display: flex; align-items: center; gap: 18px; padding: 22px 0 6px; }
  .lamp {
    flex: none; width: 88px; height: 88px; border-radius: 6px;
    background: repeating-linear-gradient(90deg, #ffffff1f 0 1px, transparent 1px 6px), radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--l) 18%, #ffffff) 0 12%, var(--l) 46%, color-mix(in srgb, var(--l) 45%, #000000) 100%);
    box-shadow: 0 0 0 1px #0007 inset, 0 0 22px var(--l), 0 0 64px color-mix(in srgb, var(--l) 55%, transparent);
  }
  .state { font: 600 30px/1 var(--disp); letter-spacing: -0.01em; color: var(--w-fg, #e9eefb); }
  .meta { margin-top: 6px; color: var(--mist); overflow-wrap: anywhere; }
  .refresh {
    position: absolute; top: 6px; inset-inline-end: 20px; min-width: 44px; min-height: 44px; padding: 0; border: 0; background: none; color: var(--w-fg, #e9eefb);
    font-family: inherit; font-size: 20px; font-weight: 600; line-height: 1; cursor: pointer;
  }
  .refresh:hover { text-shadow: 0 0 14px var(--l); }
  button:focus-visible { outline: 2px solid var(--w-fg, #e9eefb); outline-offset: 2px; }
  @media (prefers-reduced-motion: no-preference) {
    .plate:not([data-lamp='fail'], [data-lamp='idle']) .lamp { animation: breathe 3.4s ease-in-out infinite; }
    @keyframes breathe { 50% { filter: brightness(0.72) saturate(0.9); } }
  }
`;

/** One of the sample feeds that the tabs offer. */
interface Sample {
  /** The name on the tab. */
  name: string;
  /** The address of the feed. */
  url: string;
}

/** What the lamp tells now. */
interface Reading {
  /** The lamp: `idle`, `wait`, `ok`, `fail` or `odd`. */
  lamp: 'idle' | 'wait' | 'ok' | 'fail' | 'odd';
  /** The state, in a sentence. */
  state: string;
  /** The line under it. */
  note: string;
}

const lampNames = { idle: 'grey', wait: 'amber', ok: 'green', fail: 'red', odd: 'magenta' };

/**
 * Reads the `feeds` attribute: `ok=data/kiln.json, missing=data/none.json`. An entry with no `=` or no address is
 * left out.
 *
 * @param value - The attribute value.
 * @returns The samples, in order.
 */
export const parseFeeds = (value: string | null | undefined): Sample[] =>
  (value ?? '').split(',').flatMap((entry) => {
    const cut = entry.indexOf('=');
    const name = entry.slice(0, cut).trim();
    const url = entry.slice(cut + 1).trim();
    return cut > 0 && name && url ? [{ name, url }] : [];
  });

/**
 * Registers `<feed-lamp>`: a lamp that shows the state of a JSON feed, `{ "title": "Kiln is done", "detail": "..." }`.
 * It waits with an amber lamp, says when an answer is slow, shows a missing file, a timeout, a failing server and a
 * body that is not a feed each in its own words, keeps the last good reading, asks again after a failure as many
 * times as `retries` says, and cancels its request when `src` changes or the widget leaves the page. A `#lag=1500`
 * at the end of `src` makes it wait that long before asking, so a static file can show a slow answer.
 * Attributes: `src` (the address of the feed, which decides what is shown), `feeds` (sample feeds as tabs, `ok=a.json,
 * missing=b.json`; the first is shown when `src` is empty, and a change of `src` takes the tab off), `retries` (how
 * many more attempts a network failure, a timeout or a 5xx status gets, default `2`, at most `5`), `slow` (milliseconds
 * until the lamp says that the answer is slow, default `1500`), `timeout` (milliseconds until an attempt is given
 * up, default `8000`). A missing or malformed number gives its default.
 * Event: `loaded` with `{ src, title }`, when a feed has been read.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-font`, `--w-radius`.
 *
 * @returns The registered element class.
 */
export const defineFeedLamp = () =>
  defineWidget(
    'feed-lamp',
    ({ props, emit }) => {
      useFonts(['barlow', 'barlow-semi-condensed']);
      const chosen = signal<number | null>(null);
      const reading = signal<Reading>({
        lamp: 'idle',
        state: 'No feed',
        note: 'Set the src attribute.',
      });
      const refresh = signal(0);
      let good: { address: string; title: string } | undefined;
      /**
       * Lists the sample feeds.
       *
       * @returns The samples.
       */
      const samples = () => parseFeeds(props.feeds);
      /**
       * Finds the tab that is shown: the one chosen, or the first when there is no `src`, or none.
       *
       * @returns The index of the sample, or -1.
       */
      const selected = () => {
        return chosen.value ?? (props.src.trim() === '' && samples().length > 0 ? 0 : -1);
      };
      /**
       * Finds the address to read: the tab that is shown, or `src`.
       *
       * @returns The address, or an empty text.
       */
      const source = () => {
        const index = selected();
        return index >= 0 ? (samples()[index] as Sample).url : props.src.trim();
      };
      /**
       * Reads how many more attempts a failure gets: a whole number from 0 to 5.
       *
       * @returns The number of retries.
       */
      const retries = () => Math.min(5, Math.floor(readNumber(props.retries, 2)));
      effect(() => {
        void props.src;
        void props.feeds;
        untracked(() => {
          chosen.value = null;
        });
      });

      effect(() => {
        const address = source();
        void refresh.value;
        const wait = readNumber(props.slow, 1500);
        const limit = readNumber(props.timeout, 8000, 1);
        const tries = retries();
        return untracked(() => {
          if (address === '') {
            reading.value = { lamp: 'idle', state: 'No feed', note: 'Set the src attribute.' };
            return undefined;
          }
          const shown = address.split('#')[0] as string;
          const controller = new AbortController();
          let attempt = 1;
          let slow = false;
          /**
           * Writes the line that says the answer is awaited.
           */
          const waiting = () => {
            reading.value = {
              lamp: 'wait',
              state: slow ? 'Slow answer' : 'Waiting',
              note: `${shown} · attempt ${attempt} of ${tries + 1}`,
            };
          };
          waiting();
          const timer = setTimeout(() => {
            slow = true;
            waiting();
          }, wait);
          loadFeed(address, {
            retries: tries,
            timeout: limit,
            signal: controller.signal,
            /**
             * Notes the new attempt after a failure.
             *
             * @param next - The number of the attempt.
             */
            onAttempt: (next) => {
              attempt = next;
              waiting();
            },
          })
            .then((feed) => {
              if (controller.signal.aborted) return;
              good = { address: shown, title: feed.title };
              reading.value = {
                lamp: 'ok',
                state: feed.title,
                note: `${feed.detail ? `${feed.detail} · ` : ''}${feed.status} · attempt ${attempt} of ${tries + 1}`,
              };
              emit('loaded', { src: shown, title: feed.title });
            })
            .catch((error: unknown) => {
              if (controller.signal.aborted) return;
              const failure = error as FeedError;
              const kind = failure.failure;
              const states = {
                missing: ['fail', 'Not found'],
                timeout: ['fail', 'No answer in time'],
                offline: ['fail', 'No connection'],
                server: ['fail', `The server answered ${failure.status}`],
                malformed: ['odd', 'Not a feed'],
              } as const;
              const [lamp, state] = states[kind];
              reading.value = {
                lamp,
                state,
                note: `${shown}${failure.status ? ` · ${failure.status}` : ''}${good?.address === shown ? ` · last good: ${good.title}` : ''}`,
              };
            })
            .finally(() => clearTimeout(timer));
          return () => {
            controller.abort();
            clearTimeout(timer);
          };
        });
      });
      const lampOf = computed(() => reading.value.lamp);
      const lampLabel = computed(() => `Lamp: ${lampNames[reading.value.lamp]}`);
      const stateText = computed(() => reading.value.state);
      const noteText = computed(() => reading.value.note);
      /** Reads the feed again. */
      const reload = () => {
        refresh.value++;
      };
      /**
       * Moves to another sample, from a tab.
       *
       * @param index - The sample.
       */
      const pick = (index: number) => {
        chosen.value = index;
      };
      /**
       * Makes the handler that shows a sample feed.
       *
       * @param index - The sample.
       * @returns The handler.
       */
      const chooser = (index: number) => () => {
        pick(index);
      };
      /**
       * Moves the tabs with the arrow keys, Home and End, and gives the new tab the focus.
       *
       * @param event - The key press.
       */
      const steer = (event: KeyboardEvent) => {
        const next = moveIndex(event.key, Math.max(0, selected()), samples().length);
        if (next === undefined) return;
        event.preventDefault();
        pick(next);
        (event.currentTarget as HTMLElement)
          .querySelectorAll<HTMLElement>('[role="tab"]')
          [next]?.focus();
      };
      /**
       * Makes the tab of a sample feed.
       *
       * @param sample - The sample.
       * @param index - Its place.
       * @returns The tab.
       */
      const tab = (sample: Sample, index: number) =>
        button(
          {
            type: 'button',
            role: 'tab',
            'aria-selected': computed(() => String(selected() === index)),
            'aria-controls': 'panel',
            tabindex: computed(() =>
              selected() === index || (selected() < 0 && index === 0) ? 0 : -1,
            ),
            onclick: chooser(index),
          },
          sample.name,
        );

      return div(
        { class: 'plate', 'data-lamp': lampOf },
        () =>
          samples().length > 0 &&
          div(
            { class: 'tabs', role: 'tablist', 'aria-label': 'Feed', onkeydown: steer },
            samples().map(tab),
          ),
        div(
          { class: 'body', id: 'panel', role: 'tabpanel' },
          div({ class: 'lamp', role: 'img', 'aria-label': lampLabel }),
          div(div({ class: 'state', role: 'status' }, stateText), div({ class: 'meta' }, noteText)),
        ),
        button({ type: 'button', class: 'refresh', 'aria-label': 'Refresh', onclick: reload }, '↻'),
      );
    },
    {
      attributes: { src: '', feeds: '', retries: '2', slow: '1500', timeout: '8000' },
      css: widgetCss(css),
    },
  );
