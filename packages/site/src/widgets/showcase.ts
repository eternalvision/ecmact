import { defineWidget, resource, signal, tags, type Signal } from 'ecmact';

const {
  a,
  article,
  button,
  code,
  details,
  div,
  fieldset,
  form,
  h2,
  img,
  input,
  label,
  legend,
  output,
  p,
  pre,
  small,
  span,
  strong,
  summary,
  video,
} = tags;

/** The live Spotify widget from its own deployment. */
export const spotifyEmbed =
  'https://spotify-widget.eternalvision.cc/embed?theme=dark&layout=horizontal';

const spotifyOrigin = new URL(spotifyEmbed).origin;
const feedProfile = 'esa.int';
const feedLink = `https://bsky.app/profile/${feedProfile}`;
const project = 'https://github.com/eternalvision/ecmact';
const portfolio = 'https://portfolio.eternalvision.cc/';
const author = 'https://github.com/eternalvision';
const videoSample = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';

/** The configurable values shared by the showcase elements. */
interface ShowcaseProps {
  /** The widget shown inside the element. */
  kind: string;
  /** Plain source text for the code panel. */
  code: string;
  /** The code panel's visible name. */
  filename: string;
}

const css = `
  :host {
    display: block;
    min-width: 0;
    color-scheme: dark;
    color: #f2f2f5;
    font: 400 .9rem/1.5 -apple-system, BlinkMacSystemFont, 'Helvetica Neue', system-ui, sans-serif;
    --glass-level: rgba(232, 236, 250, .06);
    --glass-tint: #a4acbd;
    --quiet: #b6b9c3;
    --line: #d7ddf22c;
    scrollbar-width: thin;
    scrollbar-color: #727581 #1a1b20;
  }
  :host([hidden]) { display: none; }
  *, *::before, *::after { box-sizing: border-box; }
  article {
    min-width: 0; padding: 1.15rem; border: 1px solid var(--line); border-radius: 1.2rem;
    background:
      radial-gradient(ellipse at 98% 0, color-mix(in srgb, var(--glass-tint) 20%, transparent), transparent 66%),
      linear-gradient(145deg, #24262d, #1a1b21 77%);
    box-shadow: inset 0 1px #fff3, 0 18px 38px -25px #000e;
    backdrop-filter: blur(18px) saturate(1.15);
  }
  :host([kind='weather']) { --glass-tint: #adc2ef; }
  :host([kind='crypto']), :host([kind='conversion']) { --glass-tint: #b7c8b3; }
  :host([kind='newsletter']), :host([kind='news']) { --glass-tint: #c9b8a7; }
  :host([kind='badge']), :host([kind='video']) { --glass-tint: #c1b6d2; }
  h2, p { margin: 0; }
  h2 { font-size: 1.1rem; line-height: 1.18; letter-spacing: -.025em; font-weight: 650; }
  .name { color: #edf0f7; margin-bottom: .85rem; }
  .muted, small { color: var(--quiet); }
  small { font-size: .75rem; }
  small { display: block; margin-top: .65rem; }
  .row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .55rem; }
  .stack { display: grid; gap: .7rem; }
  .value { display: block; font-size: clamp(2.4rem, 8vw, 3.8rem); line-height: .96; letter-spacing: -.075em; font-weight: 570; font-variant-numeric: tabular-nums; }
  .pills { display: flex; flex-wrap: wrap; gap: .275rem; }
  a, button, input { font: inherit; }
  button, input, .action {
    border: 1px solid var(--line); border-radius: .6rem; padding: .48rem .7rem;
    background: var(--glass-level); color: inherit;
  }
  button, summary { cursor: pointer; }
  button, .action { font-weight: 560; }
  .action { display: inline-flex; align-items: center; gap: .35rem; text-decoration: none; }
  button:hover, .action:hover, button[aria-pressed='true'] { background: #d9deef29; border-color: #e4e9f45e; }
  .primary { color: #22252d; background: #ebeef6; border-color: transparent; }
  .primary:hover { color: #11131a; background: #fff; }
  :is(a, button, input, summary):focus-visible { outline: 2px solid #dfe7ff; outline-offset: 3px; }
  a { color: #e0e6f4; text-underline-offset: .2em; }
  label { display: grid; gap: .28rem; color: var(--quiet); min-width: 0; }
  input { width: 100%; min-width: 0; }
  .duo { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: .55rem; }
  .plot { min-height: 9.5rem; aspect-ratio: 4 / 1; position: relative; background: repeating-linear-gradient(0deg, #ecf4ff15 0 1px, transparent 1px 25%); margin: .7rem 0; }
  .plot svg { display: block; position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
  .plot-empty { display: grid; place-items: center; position: absolute; inset: 0; color: var(--quiet); }
  .quote-up { color: #b7d3b9; }
  .quote-down { color: #e0ada5; }
  .field { min-width: 0; border: 0; padding: 0; margin: 0; }
  legend { color: var(--quiet); margin-bottom: .3rem; padding: 0; }
  .segments { display: flex; padding: .2rem; gap: .15rem; background: #11121980; border: 1px solid var(--line); border-radius: .7rem; }
  .segment { position: relative; flex: 1; text-align: center; color: var(--quiet); font-size: .79rem; white-space: nowrap; }
  .segment span { padding: .42rem .18rem; border-radius: .5rem; }
  .segment input { position: absolute; inset: 0; margin: 0; opacity: 0; height: 100%; cursor: pointer; }
  .segment:hover span { background: #fff1; }
  .segment input:checked + span { background: #e5e9f122; box-shadow: inset 0 1px #fff3; color: #f5f6fb; }
  .segment input:focus-visible + span { outline: 2px solid #dfe7ff; outline-offset: -2px; }
  input[type='number'] { appearance: textfield; }
  input[type='number']::-webkit-inner-spin-button, input[type='number']::-webkit-outer-spin-button { appearance: none; }
  .post { border: 1px solid var(--line); border-radius: .95rem; overflow: hidden; background: #191a20; }
  .post-head, .post-body { padding: .75rem; }
  .post-head { display: flex; align-items: center; gap: .65rem; }
  .post-head .avatar { width: 2rem; height: 2rem; object-fit: cover; }
  .post-head small { margin: 0; }
  .post-image { display: block; width: 100%; aspect-ratio: 5 / 4; object-fit: cover; background: #131418; }
  .caption { white-space: pre-line; overflow-wrap: anywhere; }
  .post-meta { display: flex; align-items: center; flex-wrap: wrap; gap: .6rem; margin-bottom: .55rem; }
  .post-meta small { margin: 0; }
  .feed-tabs { display: flex; gap: .25rem; }
  .feed-tabs[hidden] { display: none; }
  spotify-widget { display: block; max-width: 100%; }
  .video-controls { display: flex; align-items: center; gap: .45rem; }
  .video-controls input { flex: 1; appearance: none; min-width: 2rem; height: .3rem; padding: 0; background: #c6cada44; border: 0; cursor: pointer; }
  .video-controls input::-webkit-slider-thumb { appearance: none; width: .8rem; height: .8rem; border-radius: 50%; background: #e6ecf9; }
  .video-controls input::-moz-range-thumb { width: .8rem; height: .8rem; border: 0; border-radius: 50%; background: #e6ecf9; }
  summary { display: flex; align-items: center; justify-content: space-between; gap: .5rem; list-style: none; }
  summary::-webkit-details-marker { display: none; }
  summary::after { content: ''; width: .42rem; height: .42rem; flex: none; border: solid var(--quiet); border-width: 0 1px 1px 0; transform: rotate(45deg); }
  details[open] > summary::after { transform: rotate(225deg); }
  .weather { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; margin: .9rem 0; }
  .weather > div { min-width: 0; padding: .55rem .65rem; border-radius: .55rem; background: #f0f3ff0b; }
  .pin { position: relative; }
  .pin input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: text; }
  .pin:focus-within .cells { outline: 2px solid #dfe7ff; outline-offset: 4px; }
  .cells { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: .45rem; border-radius: .6rem; }
  .cells span { min-height: 3.1rem; display: grid; place-items: center; border: 1px solid var(--line); border-radius: .6rem; background: var(--glass-level); font-size: 1.25rem; }
  .avatar { display: grid; place-items: center; width: 3rem; height: 3rem; flex: none; border-radius: 50%; border: 1px solid var(--line); background: linear-gradient(145deg,#454a5d,#25272d); font-size: .9rem; }
  .identity { display: flex; align-items: center; gap: .65rem; }
  .identity p { color: var(--quiet); }
  video { display: block; max-width: 100%; width: 100%; border: 0; border-radius: .7rem; background: #15161a; }
  video { aspect-ratio: 16 / 9; }
  pre { margin: 0; padding: .65rem; max-height: 10rem; overflow: auto; background: #121319; border-radius: .55rem; border: 1px solid var(--line); white-space: pre; }
  code { font: .78rem/1.6 ui-monospace, Menlo, Consolas, monospace; }
  summary { font-weight: 625; }
  details p { padding-top: .55rem; }
  @media (max-width: 420px) { .duo { grid-template-columns: minmax(0, 1fr); } }
  @media (prefers-reduced-motion: no-preference) {
    :is(button, .action, input) { transition: background-color 140ms ease, border-color 140ms ease; }
  }
`;

const marketRanges = { '1D': [300, 86400], '1W': [3600, 604800], '1M': [21600, 2592000] } as const;
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** A timestamp and closing price from a Coinbase candle. */
type Close = [time: number, price: number];

/**
 * Fetches JSON from a public data endpoint.
 *
 * @param url - The public endpoint.
 * @param signal - Cancels the request when it is superseded or the widget is removed.
 * @returns The decoded payload.
 */
const getJson = async <T>(url: string, signal: AbortSignal): Promise<T> => {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
};

/**
 * Charts the real Coinbase BTC–USD close prices in the selected window.
 *
 * @returns The chart and its range controls.
 */
const cryptoChart = () => {
  const range = signal<keyof typeof marketRanges>('1D');
  const candles = resource(async ({ signal: aborted }) => {
    const selected = range.value;
    const [granularity, seconds] = marketRanges[selected];
    const end = Date.now();
    const params = new URLSearchParams({
      granularity: String(granularity),
      start: new Date(end - seconds * 1000).toISOString(),
      end: new Date(end).toISOString(),
    });
    const data = await getJson<number[][]>(
      `https://api.exchange.coinbase.com/products/BTC-USD/candles?${params}`,
      aborted,
    );
    const prices = data
      .filter(([time, , , , close]) => Number.isFinite(time) && Number.isFinite(close) && close > 0)
      .map(([time, , , , close]): Close => [time, close])
      .sort(([a], [b]) => a - b);
    if (prices.length < 2) throw new Error('Empty price history');
    return { prices, range: selected };
  });

  /**
   * Renders the chart from the last successful response.
   *
   * @returns The chart or its status.
   */
  const plot = () => {
    const data = candles.data;
    if (!data)
      return span(
        { class: 'plot-empty', role: 'status' },
        candles.loading ? 'Loading BTC prices…' : 'Market data unavailable',
      );
    const prices = data.prices.map(([, price]) => price);
    const low = Math.min(...prices);
    const high = Math.max(...prices);
    const first = data.prices[0][0];
    const last = data.prices[data.prices.length - 1][0];
    const points = data.prices.map(
      ([time, price]) =>
        `${((time - first) / Math.max(1, last - first)) * 600},${92 - ((price - low) / Math.max(Number.EPSILON, high - low)) * 84}`,
    );
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const area = document.createElementNS(svg.namespaceURI, 'polygon');
    const line = document.createElementNS(svg.namespaceURI, 'polyline');
    svg.setAttribute('viewBox', '0 0 600 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `BTC–USD price history, ${data.range}`);
    area.setAttribute('points', `0,100 ${points.join(' ')} 600,100`);
    area.setAttribute('fill', '#a7c7ae18');
    line.setAttribute('fill', 'none');
    line.setAttribute('stroke', '#c4dfca');
    line.setAttribute('stroke-width', '2');
    line.setAttribute('vector-effect', 'non-scaling-stroke');
    line.setAttribute('points', points.join(' '));
    svg.append(area, line);
    return svg;
  };

  return div(
    { class: 'stack' },
    div(
      { class: 'row' },
      span('BTC / USD'),
      choice('Price history range', range, ['1D', '1W', '1M']),
    ),
    div({ class: 'row' }, () => {
      const prices = candles.data?.prices;
      if (!prices) return strong({ class: 'value' }, '—');
      const latest = prices[prices.length - 1][1];
      const change = (latest / prices[0][1] - 1) * 100;
      return [
        strong({ class: 'value' }, usd.format(latest)),
        span(
          { class: change < 0 ? 'quote-down' : 'quote-up' },
          `${change >= 0 ? '+' : ''}${change.toFixed(2)}% · ${candles.data?.range}`,
        ),
      ];
    }),
    div({ class: 'plot' }, plot),
    div(
      { class: 'row' },
      small({ role: 'status' }, () => {
        if (candles.error)
          return candles.data
            ? 'Update unavailable · showing last retrieved history'
            : 'Coinbase Exchange data unavailable';
        const history = candles.data;
        if (!history) return 'Loading Coinbase Exchange data…';
        const [latest] = history.prices[history.prices.length - 1];
        return `Coinbase Exchange · latest candle ${new Date(latest * 1000).toLocaleString()}`;
      }),
      button(
        {
          type: 'button',
          /** Requests updated candle data. */
          onclick: () => {
            void candles.refetch();
          },
        },
        'Refresh',
      ),
    ),
  );
};

let choiceId = 0;

/**
 * Provides a segmented control that keeps radio keyboard behavior and draws its own interface.
 *
 * @param name - The accessible name of the control.
 * @param selected - The selected value.
 * @param options - The possible values.
 * @returns The control.
 */
const choice = <T extends string>(name: string, selected: Signal<T>, options: readonly T[]) => {
  const group = `showcase-choice-${++choiceId}`;
  return fieldset(
    { class: 'field' },
    legend(name),
    div(
      { class: 'segments' },
      options.map((item) =>
        label(
          { class: 'segment' },
          input({
            type: 'radio',
            name: group,
            value: item,
            /**
             * Reports the selection.
             *
             * @returns Whether this option is selected.
             */
            checked: () => item === selected.value,
            /** Selects this option. */
            onchange: () => {
              selected.value = item;
            },
          }),
          span(item),
        ),
      ),
    ),
  );
};

/**
 * Shows four masked positions driven by one accessible input.
 *
 * @returns The four-position code input.
 */
const pinEntry = () => {
  const pin = signal('');
  return div(
    { class: 'stack' },
    div(
      { class: 'pin' },
      div(
        { class: 'cells', 'aria-hidden': 'true' },
        Array.from({ length: 4 }, (_, index) => span(() => (index < pin.value.length ? '●' : '–'))),
      ),
      input({
        type: 'password',
        inputmode: 'numeric',
        maxlength: 4,
        autocomplete: 'off',
        'aria-label': 'Four-digit demo code',
        /**
         * Normalizes the entered digits without storing them outside the demo.
         *
         * @param event - The input event.
         */
        oninput: (event) => {
          const field = event.currentTarget as HTMLInputElement;
          pin.value = field.value.replace(/\D/g, '').slice(0, 4);
          field.value = pin.value;
        },
      }),
    ),
    output({ role: 'status' }, () =>
      pin.value.length === 4 ? 'Code entered' : `${pin.value.length} of 4 digits`,
    ),
    small('Demo input. No verification or storage.'),
  );
};

const forecast = {
  Prague: { value: '2°', summary: 'Overcast', high: '4°', low: '−1°' },
  Helsinki: { value: '−5°', summary: 'Light snow', high: '−2°', low: '−8°' },
  Lisbon: { value: '14°', summary: 'Partly cloudy', high: '17°', low: '10°' },
};

/**
 * Shows a selectable city and its illustrative forecast.
 *
 * @returns The city selector and forecast.
 */
const weather = () => {
  const city = signal<keyof typeof forecast>('Prague');
  return div(
    choice('City', city, ['Prague', 'Helsinki', 'Lisbon']),
    div(
      { class: 'weather' },
      div(
        strong({ class: 'value' }, () => forecast[city.value].value),
        p(() => forecast[city.value].summary),
      ),
      div(
        p(() => `High ${forecast[city.value].high}`),
        p(() => `Low ${forecast[city.value].low}`),
      ),
    ),
    small('Illustrative forecast · °C'),
  );
};

const rates = { EUR: 1, USD: 1.16, CZK: 24.3, GBP: 0.86 };

/**
 * Converts an amount using the sample cross-rates.
 *
 * @returns The currency controls and computed result.
 */
const conversion = () => {
  const amount = signal(100);
  const from = signal<keyof typeof rates>('EUR');
  const to = signal<keyof typeof rates>('CZK');
  const units = ['EUR', 'USD', 'CZK', 'GBP'] as const;
  return div(
    { class: 'stack' },
    label(
      'Amount',
      input({
        type: 'number',
        min: 0,
        value: '100',
        /**
         * Updates the amount.
         *
         * @param event - The amount input event.
         */
        oninput: (event) => {
          amount.value = Math.max(0, Number((event.currentTarget as HTMLInputElement).value) || 0);
        },
      }),
    ),
    div({ class: 'duo' }, choice('From', from, units), choice('To', to, units)),
    output(() =>
      new Intl.NumberFormat('en', { style: 'currency', currency: to.value }).format(
        (amount.value * rates[to.value]) / rates[from.value],
      ),
    ),
    small('Sample rates · no live quote'),
  );
};

/**
 * Shows a local subscription form without sending email.
 *
 * @returns The newsletter preview form.
 */
const subscription = () => {
  const submitted = signal(false);
  return form(
    {
      class: 'stack',
      /**
       * Records a successful preview submission on this card only.
       *
       * @param event - The form submission event.
       */
      onsubmit: (event) => {
        event.preventDefault();
        submitted.value = true;
      },
    },
    p('Get a short update when a new release lands.'),
    label(
      'Email address',
      input({ type: 'email', name: 'email', placeholder: 'you@example.com', required: true }),
    ),
    button({ type: 'submit', class: 'primary' }, 'Subscribe'),
    output({ role: 'status', class: 'muted' }, () =>
      submitted.value ? 'Preview submitted. No email was sent.' : 'Demo only. No email is sent.',
    ),
  );
};

/** The fields read from a public Bluesky post. */
interface FeedEntry {
  /** The original post. */
  post: {
    uri: string;
    author: { handle: string; displayName?: string; avatar?: string };
    record: { text: string; createdAt: string };
    embed?: { images?: { thumb: string; alt: string }[] };
    likeCount: number;
    replyCount: number;
  };
}

/**
 * Displays media posts from the European Space Agency's public Bluesky feed.
 *
 * @returns A photo-first feed with post navigation.
 */
const socialFeed = () => {
  const page = signal(0);
  const photos = resource(async ({ signal: aborted }) => {
    const params = new URLSearchParams({
      actor: feedProfile,
      filter: 'posts_with_media',
      limit: '30',
    });
    const data = await getJson<{ feed: FeedEntry[] }>(
      `https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?${params}`,
      aborted,
    );
    return data.feed
      .flatMap(({ post }) => {
        if (post.author.handle !== feedProfile) return [];
        const photo = post.embed?.images?.[0];
        return photo ? [{ post, photo }] : [];
      })
      .slice(0, 6);
  });
  return div(
    { class: 'stack' },
    () => {
      const entry = photos.data?.[page.value];
      if (!entry) {
        return p(
          { class: 'muted', role: 'status' },
          photos.loading
            ? 'Loading photo posts…'
            : photos.error
              ? 'The feed is temporarily unavailable.'
              : 'No photo posts are available.',
        );
      }
      const { post, photo } = entry;
      const href = `${feedLink}/post/${encodeURIComponent(post.uri.slice(post.uri.lastIndexOf('/') + 1))}`;
      return div(
        { class: 'stack' },
        div(
          { class: 'post' },
          div(
            { class: 'post-head' },
            img({ class: 'avatar', src: post.author.avatar, alt: '' }),
            div(
              strong(post.author.displayName || post.author.handle),
              small(`@${post.author.handle}`),
            ),
          ),
          a(
            { href, 'aria-label': 'Open photo post on Bluesky' },
            img({ class: 'post-image', src: photo.thumb, alt: photo.alt }),
          ),
          div(
            { class: 'post-body' },
            div(
              { class: 'post-meta' },
              small(`${post.likeCount} likes`),
              small(`${post.replyCount} replies`),
              small(new Date(post.record.createdAt).toLocaleDateString()),
            ),
            p({ class: 'caption' }, post.record.text),
          ),
        ),
        a({ href }, 'Open post ↗'),
      );
    },
    div(
      {
        class: 'feed-tabs',
        /**
         * Hides navigation when there are no posts.
         *
         * @returns Whether the feed has no photos.
         */
        hidden: () => !photos.data?.length,
      },
      button(
        {
          type: 'button',
          'aria-label': 'Previous post',
          /**
           * Reports whether this is the first photo.
           *
           * @returns Whether navigation is disabled.
           */
          disabled: () => page.value === 0,
          /** Shows the previous photo. */
          onclick: () => {
            page.value--;
          },
        },
        '←',
      ),
      button(
        {
          type: 'button',
          'aria-label': 'Next post',
          /**
           * Reports whether there is a later photo.
           *
           * @returns Whether navigation is disabled.
           */
          disabled: () => page.value + 1 >= (photos.data?.length ?? 0),
          /** Shows the next photo. */
          onclick: () => {
            page.value++;
          },
        },
        '→',
      ),
    ),
    a({ href: feedLink, class: 'muted' }, 'ESA on Bluesky ↗'),
  );
};

/**
 * Uses the live project's script embed, so the player has no iframe background.
 *
 * @returns The Spotify card and a link to the source.
 */
const spotify = () => {
  const url = `${spotifyOrigin}/widget.js`;
  if (!document.querySelector(`script[src="${url}"]`) && !customElements.get('spotify-widget')) {
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    document.head.append(script);
  }
  const player = document.createElement('spotify-widget');
  player.setAttribute('api', spotifyOrigin);
  player.setAttribute('theme', 'dark');
  player.setAttribute('layout', 'horizontal');
  return div(
    { class: 'stack' },
    player,
    a({ href: `${author}/em-spotify-widget` }, 'em-spotify-widget on GitHub ↗'),
  );
};

/**
 * Provides local styled playback controls for the sample video.
 *
 * @returns The video and its controls.
 */
const videoPlayer = () => {
  const playing = signal(false);
  const muted = signal(false);
  const duration = signal(0);
  const progress = signal(0);
  const clip = video({
    src: videoSample,
    preload: 'metadata',
    playsinline: true,
    'aria-label': 'Sample video of a flower',
    /** Reads the duration when the source has loaded. */
    onloadedmetadata: () => {
      duration.value = Number.isFinite(clip.duration) ? clip.duration : 0;
    },
    /** Synchronizes the seek control. */
    ontimeupdate: () => {
      progress.value = clip.currentTime;
    },
    /** Marks playback as active. */
    onplay: () => {
      playing.value = true;
    },
    /** Marks playback as inactive. */
    onpause: () => {
      playing.value = false;
    },
    /** Resets playback state after the clip finishes. */
    onended: () => {
      playing.value = false;
    },
  });
  const playbackError = signal('');
  return div(
    { class: 'stack' },
    clip,
    div(
      { class: 'video-controls' },
      button(
        {
          type: 'button',
          /** Toggles playback. */
          onclick: async () => {
            playbackError.value = '';
            if (!clip.paused) {
              clip.pause();
              return;
            }
            try {
              await clip.play();
            } catch {
              playbackError.value = 'Video unavailable';
            }
          },
        },
        () => (playing.value ? 'Pause' : 'Play'),
      ),
      input({
        type: 'range',
        min: 0,
        step: 0.05,
        'aria-label': 'Video position',
        /**
         * Sets the seek limit from the clip duration.
         *
         * @returns The loaded duration in seconds.
         */
        max: () => String(duration.value),
        /**
         * Reflects the current playback time.
         *
         * @returns The position in seconds.
         */
        value: () => String(progress.value),
        /**
         * Disables seeking until metadata is ready.
         *
         * @returns Whether the duration is unknown.
         */
        disabled: () => duration.value === 0,
        /**
         * Seeks to the requested point.
         *
         * @param event - The slider input event.
         */
        oninput: (event) => {
          clip.currentTime = (event.currentTarget as HTMLInputElement).valueAsNumber;
        },
      }),
      button(
        {
          type: 'button',
          /** Toggles the mute state. */
          onclick: () => {
            clip.muted = !clip.muted;
            muted.value = clip.muted;
          },
        },
        () => (muted.value ? 'Unmute' : 'Mute'),
      ),
    ),
    small({ role: 'status' }, () => playbackError.value || 'Sample video · CC0'),
  );
};

/**
 * Shows an embeddable code panel and copies the original code.
 *
 * @param props - The source text and filename.
 * @returns The code panel.
 */
const codePanel = (props: ShowcaseProps) => {
  const status = signal('Copy code');
  return div(
    { class: 'stack' },
    div(
      { class: 'row' },
      span({ class: 'muted' }, () => props.filename),
      button(
        {
          type: 'button',
          /** Copies the original text, or leaves a manual copy instruction. */
          onclick: async () => {
            try {
              await navigator.clipboard.writeText(props.code);
              status.value = 'Copied';
            } catch {
              status.value = 'Select the code to copy';
            }
          },
        },
        status,
      ),
    ),
    pre(
      { tabindex: 0 },
      code(() => props.code),
    ),
  );
};

/** Describes a widget that can be used on its own or in the gallery. */
interface ShowcaseItem {
  /** The value of the element's kind attribute. */
  kind: string;
  /** The heading shown in the widget. */
  title: string;
  /** Builds the contents of the widget. */
  render: (props: ShowcaseProps) => Node;
}

const market: ShowcaseItem = { kind: 'crypto', title: 'Market chart', render: cryptoChart };

/** All the kinds rendered on the independent showcase pages. */
export const showcase: ShowcaseItem[] = [
  market,
  { kind: 'conversion', title: 'Currency converter', render: conversion },
  {
    kind: 'sponsor',
    title: 'Featured project',
    /**
     * Renders the sponsor panel.
     *
     * @returns The panel content.
     */
    render: () =>
      div(
        { class: 'stack' },
        h2('Build with ECMact'),
        p('A reactive UI library for plain TypeScript and native Web Components.'),
        a({ class: 'action', href: project }, 'Explore ECMact →'),
        small('House promotion'),
      ),
  },
  { kind: 'pin', title: 'Four-digit code', render: pinEntry },
  { kind: 'weather', title: 'Weather', render: weather },
  { kind: 'code', title: 'Code panel', render: codePanel },
  { kind: 'newsletter', title: 'Newsletter', render: subscription },
  { kind: 'feed', title: 'Social feed', render: socialFeed },
  {
    kind: 'blog',
    title: 'Blog',
    /**
     * Renders the blog panel.
     *
     * @returns The panel content.
     */
    render: () =>
      details(
        summary('Working with native Web Components'),
        p('A custom element carries its own interface across different hosts.'),
        a({ href: project }, 'Read the project documentation →'),
      ),
  },
  {
    kind: 'news',
    title: 'Project news',
    /**
     * Renders the news panel.
     *
     * @returns The panel content.
     */
    render: () =>
      div(
        { class: 'stack' },
        small('Release notes'),
        h2('ECMact updates'),
        p('Follow the project’s published changes and release notes.'),
        a({ class: 'action', href: `${project}/releases` }, 'View releases →'),
      ),
  },
  { kind: 'spotify', title: 'Now playing', render: spotify },
  { kind: 'video', title: 'Video', render: videoPlayer },
  {
    kind: 'badge',
    title: 'Personal badge',
    /**
     * Renders the badge panel.
     *
     * @returns The panel content.
     */
    render: () =>
      div(
        { class: 'stack' },
        div(
          { class: 'identity' },
          span({ class: 'avatar', 'aria-hidden': 'true' }, 'AP'),
          div(h2('Alexander Priadchenko'), p('Full-Stack & DevOps Engineer')),
        ),
        a({ class: 'action', href: portfolio }, 'View portfolio ↗'),
      ),
  },
  {
    kind: 'socials',
    title: 'Social links',
    /**
     * Renders the socials panel.
     *
     * @returns The panel content.
     */
    render: () =>
      div(
        { class: 'pills' },
        a({ class: 'action', href: author }, 'GitHub ↗'),
        a({ class: 'action', href: portfolio }, 'Portfolio ↗'),
        a({ class: 'action', href: spotifyEmbed }, 'Spotify ↗'),
      ),
  },
];

/** Registers the portable showcase element once per page. */
export const defineShowcase = () => {
  if (customElements.get('ecmact-showcase')) return;
  defineWidget(
    'ecmact-showcase',
    ({ props }) =>
      () => {
        const item = showcase.find((entry) => entry.kind === props.kind) ?? market;
        return article(h2({ class: 'name' }, item.title), item.render(props));
      },
    {
      attributes: {
        kind: 'crypto',
        code: 'import { signal } from "ecmact";\n\nconst count = signal(0);',
        filename: 'main.ts',
      },
      css,
    },
  );
};
