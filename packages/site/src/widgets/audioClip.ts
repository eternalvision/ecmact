import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { controlsCss, scrub, slider } from '@site/widgets/controls';
import { fontFamily, safeHref, svg, useFonts, widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { audio: media, button, div, p, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'audio-clip',
  'clip-text': '{time} clip',
  'play-name': 'Play the clip',
  'pause-name': 'Pause the clip',
  'failed-text': 'clip unavailable',
  'seek-name': 'Position in the clip',
  'time-text': '{time} of {length}',
};

/** The template state of the board card (D202): what it shows while the page gives no clip. */
const sampleData = {
  label: '[EPISODE]',
  seconds: 42,
  speed: '1x',
  lit: 13,
};

/** The number of bars, the height of the highest and of the lowest one, and of a bar of a clip without peaks. */
const bars = { count: 32, high: 90, low: 4, even: 45 };

/** The most peaks that are read from `peaks`. */
const mostPeaks = 64;

/** What stands for a time that is not known: the clip is not read before the first press. */
const unknown = '–:––';

/**
 * Writes a number of seconds as minutes and seconds.
 *
 * @param seconds - The seconds.
 * @returns Such as `0:42`.
 */
export const formatTime = (seconds: number) => {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

/**
 * Reads the attribute `peaks`: a JSON list of numbers from 0 to 1, of which the first sixty-four are read and spread
 * over the thirty-two bars. A number outside the range is held to it.
 *
 * @param value - The value of the attribute.
 * @returns A height from 0 to 1 for each bar, or `undefined` for anything else.
 */
export const readPeaks = (value: string) => {
  let list: unknown;
  try {
    list = JSON.parse(value);
  } catch {
    return undefined;
  }
  if (!Array.isArray(list) || list.length === 0) return undefined;
  const taken: unknown[] = list.slice(0, mostPeaks);
  if (!taken.every((peak) => typeof peak === 'number')) return undefined;
  return Array.from({ length: bars.count }, (_, index) =>
    Math.min(1, Math.max(0, taken[Math.floor((index * taken.length) / bars.count)] as number)),
  );
};

/**
 * Gives the height of a bar of the board card, whose shape is drawn and is not a clip's.
 *
 * @param index - The bar.
 * @returns The height in pixels.
 */
const boardHeight = (index: number) =>
  Math.round(18 + Math.abs(Math.sin(index * 0.8) * 50 + Math.cos(index * 1.9) * 18));

const face = `var(--w-font, '${fontFamily('space-grotesk')}', 'Space Grotesk', ui-sans-serif, system-ui, sans-serif)`;
const ink = 'var(--w-fg, #FFB8E0)';

const css = `
  .card { gap: 0; padding: 26px; border-radius: var(--w-radius, 34px); background: var(--w-bg, #3B0A45); color: ${ink}; box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); font-family: ${face}; line-height: normal; }
  .label { padding: 0; font-size: 15px; font-weight: 700; letter-spacing: normal; line-height: normal; text-transform: none; opacity: 1; }
  .body { display: contents; }
  .wave { position: relative; flex: none; display: flex; align-items: center; gap: 3px; height: 90px; direction: ltr; border-radius: 3px; touch-action: pan-y; cursor: pointer; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
  .wave:focus-within { outline: 3px solid var(--w-focus, var(--w-accent, #FFB8E0)); outline-offset: 3px; }
  .bar { flex: 1 1 0; min-width: 0; border-radius: 3px; background: color-mix(in srgb, ${ink} 33.3%, transparent); pointer-events: none; }
  .bar.on { background: var(--w-accent, #FFB8E0); }
  .wave .c-slider { position: absolute; inset: 0; min-height: 0; pointer-events: none; }
  .wave .c-slider::before, .wave .c-slider i { display: none; }
  .wave .c-range { opacity: 0; pointer-events: none; outline: none; }
  .row { flex: none; display: flex; align-items: center; gap: 14px; }
  .play { flex: none; display: grid; place-items: center; width: 52px; height: 52px; margin: 0; padding: 0; border: 0; border-radius: 50%; background: var(--w-accent, #FFB8E0); color: var(--w-on-accent, #3B0A45); cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .play[aria-disabled='true'] { cursor: default; }
  .play:focus-visible { outline: 3px solid var(--w-focus, var(--w-accent, #FFB8E0)); outline-offset: 3px; }
  .info { flex: 1 1 0; min-width: 0; }
  .info p { margin: 0; font-size: 14px; line-height: normal; }
  .info .name { font-weight: 700; }
  .info .length { opacity: 0.85; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); }
  @media (forced-colors: active) { .bar { forced-color-adjust: none; background: GrayText; } .bar.on { background: CanvasText; } .play { border: 1px solid ButtonText; } }
`;

/**
 * Registers `<audio-clip>`: a card with an own look that plays one clip on a press, with its length and a row of
 * thirty-two bars that is the seek bar. The bars come from `peaks` or are even, never from the clip. The clip is not
 * read before the first press, nothing plays by itself and no control of the browser shows. A clip that cannot be
 * loaded or played puts the button back to play and says so in one line, and a new press tries again. Without `src` it
 * draws the template of the board, whose button and bars do nothing.
 * Attributes: `src` (an `https:` address or a path of the host; empty is the template), `label` (the name of the
 * clip), `peaks` (a JSON list of numbers from 0 to 1) and the words of the table of defaults (`top-label`,
 * `clip-text`, `play-name`, `pause-name`, `failed-text`, `seek-name`, `time-text`).
 * Events: `play` when the clip starts to sound, `pause` when it is stopped before its end, `ended` at its end.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent` (the lit bars and the button), `--w-on-accent` (the sign of the
 * button), `--w-font`, `--w-radius`, `--w-shadow`, `--w-focus`.
 *
 * @returns The registered element class.
 */
export const defineAudioClip = () =>
  defineWidget(
    'audio-clip',
    ({ props, emit }) => {
      useFonts(['space-grotesk']);
      const template = computed(() => props.src.trim() === '');
      const playing = signal(false);
      const failed = signal(false);
      const length = signal(0);
      /** The bar that the clip has come to, which the range holds too. */
      const at = signal(0);
      // the bar that was last set by the widget itself: another value of `at` was asked for by the visitor.
      let settled = 0;
      // whether `play` was sent and not yet answered by `pause` or `ended`.
      let sounding = false;
      let attempt = 0;
      const sound = media({ preload: 'none' });

      /**
       * Puts the bars at a place without taking it for a wish of the visitor.
       *
       * @param bar - The bar.
       */
      const show = (bar: number) => {
        settled = bar;
        at.value = bar;
      };

      /** Sends `pause` for a clip that was said to play. */
      const silence = () => {
        if (!sounding) return;
        sounding = false;
        emit('pause');
      };

      /** Puts the button back and says that the clip is unavailable (B12). */
      const fail = () => {
        attempt++;
        playing.value = false;
        failed.value = true;
        // last: a `pause` listener of the page may set another `src`, which starts from a clean state.
        silence();
      };

      /** Plays the clip, or pauses it. */
      const press = () => {
        if (template.value) return;
        if (playing.value) {
          attempt++;
          playing.value = false;
          sound.pause();
          return;
        }
        const address = safeHref(props.src);
        if (address === undefined) {
          fail();
          return;
        }
        // a new press after a failure sets the address again, which makes the element ask anew.
        if (failed.value || sound.getAttribute('src') !== address) {
          // the length of the last load is not that of this one: the bars keep their place until it is read again.
          length.value = 0;
          sound.setAttribute('src', address);
        }
        failed.value = false;
        playing.value = true;
        const mine = ++attempt;
        sound.play().catch((error: unknown) => {
          if (mine === attempt && (error as Error).name !== 'AbortError') fail();
        });
      };

      /** Takes the length of the clip, once the browser knows it. */
      const measure = () => {
        length.value = Number.isFinite(sound.duration) && sound.duration > 0 ? sound.duration : 0;
      };
      sound.addEventListener('durationchange', measure);
      sound.addEventListener('loadedmetadata', () => {
        measure();
        const share = at.peek() / bars.count;
        if (length.peek() > 0 && share > 0 && share < 1) sound.currentTime = share * length.peek();
      });
      sound.addEventListener('playing', () => {
        playing.value = true;
        if (sounding) return;
        sounding = true;
        emit('play');
      });
      sound.addEventListener('pause', () => {
        // the end of a clip pauses it too, and `ended` says that.
        if (sound.ended) return;
        playing.value = false;
        silence();
      });
      sound.addEventListener('ended', () => {
        playing.value = false;
        show(bars.count);
        // a paused clip that is sought to its end also sends `ended`, and nothing came to its end.
        if (!sounding) return;
        sounding = false;
        emit('ended');
      });
      sound.addEventListener('timeupdate', () => {
        if (length.peek() > 0) show(Math.round((sound.currentTime / length.peek()) * bars.count));
      });
      sound.addEventListener('error', () => {
        if (sound.hasAttribute('src')) fail();
      });

      // a change of `src` and the removal of the element both stop the clip and drop its address.
      effect(() => {
        void props.src;
        untracked(() => {
          failed.value = false;
          length.value = 0;
          show(template.value ? sampleData.lit : 0);
        });
        return () => {
          attempt++;
          silence();
          playing.value = false;
          if (!sound.hasAttribute('src')) return;
          sound.pause();
          sound.removeAttribute('src');
          sound.load();
        };
      });

      effect(() => {
        const bar = at.value;
        untracked(() => {
          if (bar === settled) return;
          if (template.value) {
            at.value = settled;
            return;
          }
          settled = bar;
          if (length.value > 0) sound.currentTime = (bar / bars.count) * length.value;
        });
      });

      const range = slider({
        name: computed(() => props.seekName),
        value: at,
        min: 0,
        max: bars.count,
        /**
         * Says the time of a bar, of the length as it is written.
         *
         * @param bar - The bar.
         * @returns Such as "0:08 of 0:32".
         */
        spoken: (bar) => {
          const read = template.value ? sampleData.seconds : length.value;
          const whole = Math.round(read);
          return say(props.timeText, {
            time: read > 0 ? formatTime((bar / bars.count) * whole) : unknown,
            length: read > 0 ? formatTime(whole) : unknown,
          });
        },
      });
      const input = range.querySelector('input') as HTMLInputElement;
      effect(() => {
        input.setAttribute('aria-disabled', String(template.value));
      });

      const columns = Array.from({ length: bars.count }, () => span({ class: 'bar' }));
      const peaks = computed(() => readPeaks(props.peaks));
      effect(() => {
        const given = peaks.value;
        columns.forEach((column, index) => {
          const drawn = template.value ? boardHeight(index) : bars.even;
          const height = given
            ? Math.max(bars.low, Math.round((given[index] as number) * bars.high))
            : drawn;
          column.style.height = `${height}px`;
        });
      });
      effect(() => {
        const reached = at.value;
        columns.forEach((column, index) => column.classList.toggle('on', index < reached));
      });

      const sign = svg('path', { fill: 'currentColor' });
      effect(() => {
        sign.setAttribute('d', playing.value ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5v14l11-7z');
      });
      const icon = svg(
        'svg',
        { viewBox: '0 0 24 24', width: '20', height: '20', 'aria-hidden': 'true' },
        sign,
      );
      const name = computed(() =>
        template.value ? sampleData.label : (props.label as string).trim(),
      );
      const line = computed(() => {
        if (failed.value) return props.failedText;
        if (template.value) {
          const clip = say(props.clipText, { time: formatTime(sampleData.seconds) });
          return `${clip} · ${sampleData.speed}`;
        }
        const time = length.value > 0 ? formatTime(Math.round(length.value)) : unknown;
        return say(props.clipText, { time });
      });
      const spokenFailure = computed(() => (failed.value ? props.failedText : ''));

      return card(
        () => props.topLabel,
        [
          div(
            {
              class: 'wave',
              ...scrub({
                /**
                 * Gives the range that takes the focus.
                 *
                 * @returns The range.
                 */
                range: () => input,
                /**
                 * Seeks to the bar under the pointer.
                 *
                 * @param share - Where the pointer is, from 0 to 1.
                 */
                follow: (share) => {
                  at.value = Math.round(share * bars.count);
                },
                /**
                 * Remembers the place in the clip before a drag: its time, which is finer than its bar.
                 *
                 * @returns What puts it back there.
                 */
                hold: () => {
                  const from = at.peek();
                  const time = length.peek() > 0 ? sound.currentTime : undefined;
                  return () => {
                    show(from);
                    if (length.peek() > 0)
                      sound.currentTime = time ?? (from / bars.count) * length.peek();
                  };
                },
              }),
            },
            columns,
            range,
          ),
          div(
            { class: 'row' },
            button(
              {
                class: 'play',
                type: 'button',
                'aria-label': computed(() => (playing.value ? props.pauseName : props.playName)),
                'aria-disabled': computed(() => String(template.value)),
                onclick: press,
              },
              icon,
            ),
            div(
              { class: 'info' },
              () => (name.value === '' ? null : p({ class: 'name clamp', title: name }, name)),
              p({ class: 'length clamp', title: line }, line),
            ),
          ),
          div({ class: 'c-vh', role: 'status' }, spokenFailure),
          sound,
        ],
      );
    },
    {
      attributes: { src: '', label: '', peaks: '', ...wordAttributes(wordDefaults) },
      css: widgetCss(cardCss + controlsCss + css),
    },
  );
