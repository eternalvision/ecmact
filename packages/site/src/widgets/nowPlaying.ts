import { computed, defineWidget, effect, tags, untracked } from 'ecmact';
import { fontFamily, useFonts, widgetCss } from '@site/widgets/kit';
import {
  NetError,
  createFeed,
  netWords,
  origins,
  requestLimitMs,
  setFrame,
} from '@site/widgets/net';

const { b, button, div, header, i, small, span } = tags;

/**
 * The grants of the frame of the player: the smallest set that lets the page ask its own API (US0.1). Without
 * `allow-same-origin` the page never asks it, and with it the page keeps the origin of the owner's service, which is
 * not the origin of the site. No grant for pop-ups: the idle state needs none.
 */
export const playerSandbox = 'allow-scripts allow-same-origin';

const css = `
  :host { display: block; width: max-content; max-width: 100%; }
  .wg {
    --night: #0d1230;
    --dusk: #231a4f;
    --moon: #e9e4ff;
    --lilac: #b3a8f4;
    --glass: #ffffff12;
    --edge: #ffffff26;
    position: relative;
    isolation: isolate;
    box-sizing: border-box;
    width: max-content;
    max-width: 100%;
    padding: 18px 16px 14px;
    border-radius: 28px;
    color: var(--moon);
    font-family: '${fontFamily('jost')}', 'Futura', system-ui, sans-serif;
    background:
      radial-gradient(circle at calc(100% - 46px) 128px, #c9bdffb0 0, #7d6be080 58px, #7d6be000 112px),
      linear-gradient(165deg, var(--dusk) 0%, var(--night) 62%);
    box-shadow: 0 0 0 1px #ffffff14 inset, 0 24px 50px -24px #0d1230cc;
  }
  header { display: flex; align-items: center; gap: 12px; padding: 0 4px 14px; }
  .badge {
    flex: none; display: flex; align-items: center; justify-content: center; gap: 3px;
    width: 42px; height: 42px; border-radius: 50%;
    background: var(--glass); border: 1px solid var(--edge); backdrop-filter: blur(8px);
  }
  .badge i {
    width: 3px; height: 14px; border-radius: 2px; background: var(--moon);
    transform: scaleY(var(--h, 0.4)); transform-origin: 50% 50%; opacity: 0.55;
  }
  .badge i:nth-child(2) { --h: 0.7; }
  .badge i:nth-child(3) { --h: 0.5; }
  .badge i:nth-child(4) { --h: 0.3; }
  .is-live .badge i { opacity: 0.95; }
  .hd { display: grid; gap: 2px; }
  .hd b { font-size: 19px; font-weight: 500; letter-spacing: 0.005em; }
  .hd small { font-size: 13px; color: var(--lilac); }
  .bezel {
    box-sizing: border-box; width: max-content; max-width: 100%; padding: 8px; border-radius: 24px;
    background: var(--glass); border: 1px solid var(--edge);
    backdrop-filter: blur(18px) saturate(140%); box-shadow: 0 1px 0 #ffffff1f inset;
  }
  .stage { position: relative; width: 320px; max-width: 100%; height: 506px; }
  .stage:focus { outline: none; }
  .idle {
    position: absolute; inset: 0 0 auto 0; box-sizing: border-box; height: 60px;
    display: flex; align-items: center; justify-content: space-between; padding: 0 18px;
    border-radius: 20px; background: #111111; border: 1px solid #ffffff1c; color: #c8c8c8;
    font: 600 16px/1.2 system-ui, sans-serif;
  }
  .idle i { width: 18px; height: 18px; border-radius: 50%; background: #8a8a8a; }
  iframe { position: absolute; inset: 0; display: block; width: 100%; height: 100%; border: 0; background: transparent; visibility: hidden; }
  .is-live iframe { visibility: visible; }
  .flag, .down { margin: 12px 4px 0; font: 500 12px/1.3 system-ui, sans-serif; }
  .flag { display: inline-block; padding: 2px 9px; border-radius: 999px; border: 1px solid currentColor; color: var(--lilac); }
  .flag.on { background: #1a7a43; border-color: #1a7a43; color: #ffffff; }
  .down { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 6px 8px; border-radius: 10px; background: #ffffff14; font-size: 13px; }
  .down button {
    min-height: 32px; padding: 0 12px; border: 1px solid currentColor; border-radius: 8px;
    background: none; color: inherit; font: inherit; font-weight: 600; cursor: pointer;
  }
  button:focus-visible { outline: 2px solid var(--moon); outline-offset: 2px; }
  @media (prefers-reduced-motion: no-preference) {
    .is-live .badge i { animation: np-eq 1.6s ease-in-out infinite alternate; }
    .is-live .badge i:nth-child(2) { animation-duration: 1.2s; animation-delay: -0.4s; }
    .is-live .badge i:nth-child(3) { animation-duration: 1.9s; animation-delay: -0.9s; }
    .is-live .badge i:nth-child(4) { animation-duration: 1.4s; animation-delay: -0.2s; }
    @keyframes np-eq { from { transform: scaleY(0.3); } to { transform: scaleY(0.85); } }
  }
`;

/**
 * Makes the function that puts the player into the stage. The frame is created with its `sandbox` and without a
 * referrer, set to the `/embed` page of the owner's service, and the promise settles when the frame has loaded, when
 * the time limit passes (the frame is taken out) or when the caller aborts (the frame is taken out).
 *
 * @param stage - The element the frame goes into.
 * @returns A loader for `createFeed`.
 */
const framePlayer = (stage: Element) => (signal: AbortSignal) =>
  new Promise<true>((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.title = 'Spotify player';
    frame.style.setProperty('color-scheme', 'light');
    // The address is the listed origin of the player, so `setFrame` always accepts it (a test lists it).
    setFrame(frame, `${origins.player}/embed`, playerSandbox);
    /**
     * Ends the wait.
     *
     * @param reason - What went wrong, or `undefined` when the frame loaded.
     */
    const finish = (reason?: NetError) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      if (reason) {
        frame.remove();
        reject(reason);
      } else {
        resolve(true);
      }
    };
    /** Takes the frame out when the widget stops asking. */
    const abort = () => {
      finish(new NetError('aborted'));
    };
    const timer = setTimeout(() => {
      finish(new NetError('timeout'));
    }, requestLimitMs);
    signal.addEventListener('abort', abort, { once: true });
    frame.addEventListener(
      'load',
      () => {
        finish();
      },
      { once: true },
    );
    stage.append(frame);
  });

/**
 * Registers `<now-playing>`: the owner's own player page in a sandboxed frame, in a glass bezel under a night sky. It
 * shows its sample state, an idle panel as large as the idle bar of the player, from the first frame; the frame goes
 * in only when the widget is near the window, and the page of the player is the only thing it contacts.
 * No attributes, no events. The look is fixed.
 *
 * @returns The registered element class.
 */
export const defineNowPlaying = () =>
  defineWidget(
    'now-playing',
    ({ host }) => {
      useFonts(['jost']);
      const words = netWords();
      const stage = div(
        { class: 'stage', tabindex: -1 },
        div({ class: 'idle' }, span('Not playing'), i({ 'aria-hidden': 'true' })),
      );
      const feed = createFeed<true>(host, framePlayer(stage));
      effect(() => {
        untracked(feed.start);
        return feed.stop;
      });
      /** Asks again, and keeps the focus of a keyboard visitor on the player, since the button goes away. */
      const again = () => {
        feed.retry();
        stage.focus();
      };
      const live = computed(() => feed.state.value === 'live');
      const down = computed(() => feed.state.value === 'unavailable');
      return div(
        { class: computed(() => (live.value ? 'wg is-live' : 'wg')) },
        header(
          span({ class: 'badge', 'aria-hidden': 'true' }, i(), i(), i(), i()),
          span(
            { class: 'hd' },
            b('Now playing'),
            small(() => (live.value ? 'Live from Spotify' : 'Sample until the player loads')),
          ),
        ),
        div({ class: 'bezel' }, stage),
        () =>
          down.value
            ? div(
                { class: 'down', role: 'status' },
                span(words.unavailable),
                button({ type: 'button', onclick: again }, words.retry),
              )
            : span({ class: computed(() => (live.value ? 'flag on' : 'flag')) }, () =>
                live.value ? 'Live' : words.sample,
              ),
      );
    },
    { css: widgetCss(css) },
  );
