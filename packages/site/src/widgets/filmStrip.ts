import { computed, defineWidget, effect, signal, tags } from 'ecmact';
import { fontFamily, useFonts, widgetCss } from '@site/widgets/kit';
import { netWords, origins, requestBlob } from '@site/widgets/net';

const { b, button, div, h4, header, i, p, small, span, video } = tags;

/** The path of the one sample film on the host of the film (a CC0 clip of the MDN interactive examples). */
export const filmPath = '/media/cc0-videos/flower.mp4';

/** The length of the film in seconds, shown until the media element reports the real one. */
const sampleLength = 5;

/** How far an arrow key moves the film, in seconds. */
const step = 1;

const css = `
  :host { display: block; width: 340px; max-width: 100%; }
  .wg {
    --green: #0f4236;
    --deep: #072a22;
    --pink: #ff4fa8;
    --blush: #ffc2df;
    box-sizing: border-box;
    width: 100%;
    padding: 18px 18px 16px;
    border-radius: 14px;
    color: var(--blush);
    font-family: '${fontFamily('big-shoulders-text')}', 'Arial Narrow', sans-serif;
    background:
      linear-gradient(180deg, #ffffff1f 0%, #ffffff08 34%, #ffffff00 35%),
      linear-gradient(170deg, var(--green), var(--deep));
    box-shadow: 0 1px 0 #ffffff40 inset, 0 -1px 0 #00000040 inset, 0 18px 36px -18px #072a22aa;
  }
  header { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
  h4 {
    margin: 0; font: 800 58px/0.86 '${fontFamily('big-shoulders-display')}', 'Arial Narrow', sans-serif;
    letter-spacing: -0.01em; color: var(--pink);
  }
  .tc { display: grid; justify-items: end; padding-bottom: 3px; }
  .tc b {
    font: 600 30px/0.9 '${fontFamily('big-shoulders-display')}', 'Arial Narrow', sans-serif;
    font-variant-numeric: tabular-nums; color: var(--blush);
  }
  .tc small { margin-top: 3px; font-size: 14px; font-weight: 500; opacity: 0.85; }
  .screen { position: relative; aspect-ratio: 16 / 9; border-radius: 10px; background: var(--deep); box-shadow: 0 0 0 1px #ff4fa833; }
  video, .poster { display: block; width: 100%; height: 100%; border-radius: 10px; object-fit: cover; }
  .poster {
    position: relative; overflow: hidden;
    background: radial-gradient(circle at 62% 50%, #1b5c4b, var(--deep) 70%);
  }
  .poster i { position: absolute; display: block; }
  .petal {
    left: 62.5%; top: 51%; width: 13.75%; height: 51%; margin: -25.5% 0 0 -6.875%; border-radius: 50%;
    background: var(--pink); opacity: 0.85; transform: rotate(var(--a)) translateY(-43.5%);
  }
  .heart { left: 62.5%; top: 51%; width: 11.25%; height: 20%; margin: -10% 0 0 -5.625%; border-radius: 50%; background: var(--blush); }
  .stem { left: 55.5%; top: 62%; width: 1.4%; height: 45%; border-radius: 2px; background: var(--pink); opacity: 0.6; transform: rotate(14deg); transform-origin: 50% 0; }
  .leaf { left: 42%; top: 80%; width: 17%; height: 13%; border-radius: 100% 0; background: var(--pink); opacity: 0.45; transform: rotate(-12deg); }
  .big, .mute {
    display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; color: var(--deep);
    background: linear-gradient(180deg, #ffffff80 0%, #ffffff10 48%, #ffffff00 50%), var(--pink);
    box-shadow: 0 1px 0 #ffffffa0 inset, 0 -2px 0 #b8136a inset, 0 4px 10px -4px #000000a0;
    cursor: pointer;
  }
  .big[aria-disabled='true'] { cursor: progress; opacity: 0.75; }
  button:focus-visible, .scrub:focus-visible { outline: 2px solid var(--blush); outline-offset: 3px; }
  .big { position: absolute; left: 16px; bottom: 14px; width: 52px; height: 52px; }
  .big .play { margin-left: 3px; }
  .ctl { display: grid; grid-template-columns: 1fr 36px; padding-left: 4px; align-items: center; gap: 12px; margin-top: 14px; }
  .mute {
    width: 36px; height: 36px; color: var(--blush);
    background: linear-gradient(180deg, #ffffff40 0%, #ffffff08 48%, #ffffff00 50%), #1d5a4a;
    box-shadow: 0 1px 0 #ffffff50 inset, 0 -2px 0 #052019 inset, 0 4px 10px -4px #000000a0;
  }
  .ic, .sp, .cone { display: block; background: currentColor; }
  .ic { width: 26px; height: 26px; }
  .play { clip-path: polygon(22% 8%, 96% 50%, 22% 92%); }
  .pause { width: 22px; height: 22px; background: linear-gradient(90deg, currentColor 0 34%, transparent 34% 66%, currentColor 66%); }
  .sp { position: relative; width: 22px; height: 22px; background: none; }
  .cone { width: 100%; height: 100%; clip-path: polygon(0 34%, 26% 34%, 62% 6%, 62% 94%, 26% 66%, 0 66%); }
  .x {
    position: absolute; right: -3px; top: 28%; width: 38%; height: 44%; background:
      linear-gradient(45deg, transparent 43%, currentColor 43% 57%, transparent 57%),
      linear-gradient(-45deg, transparent 43%, currentColor 43% 57%, transparent 57%);
  }
  .scrub {
    position: relative; height: 12px; border-radius: 6px; cursor: pointer;
    background: linear-gradient(180deg, #00000066, #ffffff14); box-shadow: 0 1px 0 #ffffff1f;
  }
  .scrub[aria-disabled='true'] { cursor: default; }
  .fill {
    position: absolute; left: 0; top: 0; bottom: 0; border-radius: 6px;
    background: linear-gradient(180deg, #ffffff70 0%, #ffffff10 50%, #ffffff00 51%), var(--pink);
  }
  .fill::after {
    content: ''; position: absolute; right: -9px; top: 50%; width: 18px; height: 18px; margin-top: -9px; border-radius: 50%;
    background: radial-gradient(circle at 50% 30%, #fff, var(--blush) 60%); box-shadow: 0 2px 6px #00000080;
  }
  .src { margin: 12px 0 0; font-size: 14px; font-weight: 500; line-height: 1.3; opacity: 0.9; }
  .flag { display: inline-block; margin-top: 8px; padding: 2px 9px; border-radius: 999px; border: 1px solid currentColor; font-size: 12px; }
  .flag.on { background: var(--pink); border-color: var(--pink); color: var(--deep); font-weight: 700; }
  .down {
    display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; padding: 6px 8px;
    border-radius: 8px; background: #0000002e; font-size: 14px;
  }
  .down button {
    min-height: 32px; padding: 0 12px; border: 1px solid currentColor; border-radius: 6px;
    background: none; color: inherit; font: inherit; font-weight: 700; cursor: pointer;
  }
  @media (prefers-reduced-motion: no-preference) {
    .big, .mute { transition: transform 0.15s; }
    .big:hover, .mute:hover { transform: translateY(-1px); }
    .big:active, .mute:active { transform: translateY(1px); }
    .fill { transition: width 0.2s linear; }
  }
`;

/**
 * Writes a time as minutes and two digits of seconds.
 *
 * @param seconds - The time; a negative or a malformed number counts as zero.
 * @returns The text, such as `0:05`.
 */
export const formatTime = (seconds: number) => {
  const whole = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

/**
 * Makes the still poster of the sample state: a flower of six petals and a leaf, drawn with shapes of CSS, so that no
 * file, no image and no network is needed.
 *
 * @returns The picture.
 */
const poster = () =>
  div(
    { class: 'poster', 'aria-hidden': 'true' },
    ...[15, 75, 135, 195, 255, 315].map((angle) =>
      i({ class: 'petal', style: { '--a': `${angle}deg` } }),
    ),
    i({ class: 'heart' }),
    i({ class: 'stem' }),
    i({ class: 'leaf' }),
  );

/** Where the film is: not asked for, on its way, playable, or not to be had. */
type Phase = 'sample' | 'loading' | 'live' | 'unavailable';

/**
 * Registers `<film-strip>`: a short CC0 film with play, a scrubber and mute, in a pink-on-green duotone. It shows a
 * still poster drawn without the network and asks nothing of the host of the film until the visitor presses Play;
 * then it fetches the film without credentials and without a referrer and plays it from a blob address, which it
 * releases when the widget leaves the page. A hidden tab pauses the film.
 * No attributes, no events. The look is fixed.
 *
 * @returns The registered element class.
 */
export const defineFilmStrip = () =>
  defineWidget(
    'film-strip',
    () => {
      useFonts(['big-shoulders-display', 'big-shoulders-text']);
      const words = netWords();
      const phase = signal<Phase>('sample');
      const playing = signal(false);
      const muted = signal(true);
      const current = signal(0);
      const length = signal(sampleLength);
      const film = video({ playsinline: true, preload: 'metadata', hidden: true });
      film.muted = true;
      let controller: AbortController | undefined;
      let address: string | undefined;

      /** Lets go of the blob address of the film, if there is one. */
      const release = () => {
        if (address !== undefined) URL.revokeObjectURL(address);
        address = undefined;
      };
      /** Takes the film out of the screen and back to the sample. */
      const fail = () => {
        film.pause();
        release();
        film.removeAttribute('src');
        playing.value = false;
        phase.value = 'unavailable';
      };
      /** Starts the film; a browser that refuses leaves it paused, and the button says so. */
      const playFilm = () => {
        film.play().catch(() => undefined);
      };
      /** Asks for the film, once, on the action of the visitor, and plays it when it arrives. */
      const fetchFilm = async () => {
        phase.value = 'loading';
        const mine = new AbortController();
        controller = mine;
        try {
          const blob = await requestBlob(`${origins.film}${filmPath}`, mine.signal);
          address = URL.createObjectURL(blob);
          film.src = address;
          phase.value = 'live';
          if (document.visibilityState === 'visible') playFilm();
        } catch {
          if (!mine.signal.aborted) phase.value = 'unavailable';
        }
      };
      /** Plays or pauses the film, and fetches it first when it is not there yet; the button is off while it is on its way. */
      const toggle = () => {
        if (phase.value === 'loading') return;
        if (phase.value !== 'live') {
          void fetchFilm();
        } else if (playing.value) {
          film.pause();
        } else {
          playFilm();
        }
      };
      /**
       * Moves the film to a time and shows it at once.
       *
       * @param seconds - The time; it is kept inside the film.
       */
      const seek = (seconds: number) => {
        const time = Math.min(Math.max(seconds, 0), length.value);
        film.currentTime = time;
        current.value = time;
      };

      film.addEventListener('play', () => {
        playing.value = true;
      });
      film.addEventListener('pause', () => {
        playing.value = false;
      });
      film.addEventListener('ended', () => {
        playing.value = false;
      });
      film.addEventListener('timeupdate', () => {
        current.value = film.currentTime;
      });
      film.addEventListener('durationchange', () => {
        if (Number.isFinite(film.duration) && film.duration > 0) length.value = film.duration;
      });
      film.addEventListener('error', fail);

      /** Pauses the film when the tab is hidden. */
      const onVisibility = () => {
        if (document.visibilityState === 'hidden') film.pause();
      };
      effect(() => {
        document.addEventListener('visibilitychange', onVisibility);
        return () => {
          document.removeEventListener('visibilitychange', onVisibility);
          controller?.abort();
          film.pause();
          release();
        };
      });

      const live = computed(() => phase.value === 'live');
      const wait = computed(() => phase.value === 'loading');
      const label = computed(() => {
        if (wait.value) return 'Loading';
        return live.value && playing.value ? 'Pause' : 'Play';
      });
      const paused = computed(() => !(live.value && playing.value));
      const playIcon = i({ class: 'ic play', hidden: computed(() => !paused.value) });
      const pauseIcon = i({ class: 'ic pause', hidden: paused });
      const soundIcon = span(
        { class: 'sp' },
        i({ class: 'cone' }),
        i({ class: 'x', hidden: computed(() => !muted.value) }),
      );
      const fill = computed(() => `${Math.min((current.value / length.value) * 100, 100)}%`);
      const line = computed(() => {
        if (live.value) return 'CC0 clip from MDN interactive examples';
        return wait.value
          ? 'Loading the clip…'
          : 'Sample poster. The clip loads when you press Play.';
      });

      /**
       * Moves the film by the arrow keys, Home and End, once it is there.
       *
       * @param event - The key.
       */
      const onKey = (event: KeyboardEvent) => {
        if (!live.value) return;
        const moves: Record<string, number> = {
          ArrowRight: film.currentTime + step,
          ArrowUp: film.currentTime + step,
          ArrowLeft: film.currentTime - step,
          ArrowDown: film.currentTime - step,
          Home: 0,
          End: length.value,
        };
        if (!(event.key in moves)) return;
        event.preventDefault();
        seek(moves[event.key] as number);
      };
      /**
       * Moves the film to the place of the scrubber that was clicked, once it is there.
       *
       * @param event - The click.
       */
      const onSeekClick = (event: MouseEvent) => {
        const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
        if (!live.value || box.width <= 0) return;
        seek(((event.clientX - box.left) / box.width) * length.value);
      };

      const scrub = span({
        class: 'scrub',
        role: 'slider',
        tabindex: 0,
        'aria-label': 'Seek',
        'aria-valuemin': '0',
        'aria-valuemax': computed(() => String(Math.round(length.value))),
        'aria-valuenow': computed(() => String(Math.floor(current.value))),
        'aria-valuetext': computed(
          () => `${formatTime(current.value)} of ${formatTime(length.value)}`,
        ),
        'aria-disabled': computed(() => String(!live.value)),
        onkeydown: onKey,
        onclick: onSeekClick,
      });
      scrub.append(span({ class: 'fill', style: { width: fill } }));

      /** Turns the sound off or on. */
      const flip = () => {
        muted.value = !muted.value;
        film.muted = muted.value;
      };
      const still = poster();
      effect(() => {
        still.toggleAttribute('hidden', live.value);
        film.hidden = !live.value;
      });
      const bigButton = button(
        {
          type: 'button',
          class: 'big',
          'aria-label': label,
          'aria-disabled': computed(() => String(wait.value)),
          onclick: toggle,
        },
        playIcon,
        pauseIcon,
      );
      /** Asks for the film again, on "Try again". */
      const retry = () => {
        void fetchFilm();
        bigButton.focus();
      };

      return div(
        { class: 'wg' },
        header(
          h4('Flower'),
          span(
            { class: 'tc' },
            b(() => formatTime(current.value)),
            small(() => `of ${formatTime(length.value)}`),
          ),
        ),
        div({ class: 'screen' }, still, film, bigButton),
        div(
          { class: 'ctl' },
          scrub,
          button(
            {
              type: 'button',
              class: 'mute',
              'aria-label': computed(() => (muted.value ? 'Unmute' : 'Mute')),
              'aria-pressed': computed(() => String(muted.value)),
              onclick: flip,
            },
            soundIcon,
          ),
        ),
        p({ class: 'src' }, line),
        () =>
          phase.value === 'unavailable'
            ? div(
                { class: 'down', role: 'status' },
                span(words.unavailable),
                button({ type: 'button', onclick: retry }, words.retry),
              )
            : span({ class: computed(() => (live.value ? 'flag on' : 'flag')) }, () =>
                live.value ? 'Live' : words.sample,
              ),
      );
    },
    { css: widgetCss(css) },
  );
