import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { fontFamily, svg, useFonts, widgetCss } from '@site/widgets/kit';
import {
  createFeed,
  httpsAddress,
  isListed,
  netWords,
  origins,
  requestJson,
  setPicture,
} from '@site/widgets/net';

const { article, b, button, div, footer, header, i, p, span } = tags;

const css = `
  :host {
    display: block;
    max-width: 21.25rem;
    font-family: var(--w-font, '${fontFamily('schibsted-grotesk')}', 'Schibsted Grotesk', 'Helvetica Neue', system-ui, sans-serif);
  }
  .frame {
    --sun: var(--w-accent, #ffd400);
    --pink: #ff5fae;
    --ink: var(--w-fg, #1a0b66);
    --violet: var(--w-bg, #4a1dff);
    box-sizing: border-box;
    padding: 14px 14px 16px;
    border-radius: 40px;
    corner-shape: squircle;
    background: var(--violet);
    color: #fff;
  }
  .stack { position: relative; padding-right: 16px; }
  .stack::before, .stack::after { content: ''; position: absolute; top: 18px; bottom: 18px; right: 0; width: 60%; border-radius: 30px; corner-shape: squircle; background: var(--pink); }
  .stack::after { top: 9px; bottom: 9px; right: 8px; background: var(--sun); }
  .post { position: relative; z-index: 1; box-sizing: border-box; margin: 0; padding: 14px; border-radius: 32px; corner-shape: squircle; background: #fff; color: var(--ink); }
  header { display: flex; align-items: center; gap: 10px; padding: 0 4px; }
  .av { flex: none; display: grid; place-items: center; box-sizing: border-box; width: 38px; height: 38px; border-radius: 14px; corner-shape: squircle; background: var(--sun); object-fit: cover; }
  .av i { width: 16px; height: 16px; border-radius: 50%; background: var(--violet); box-shadow: 0 0 0 3px var(--sun), 0 0 0 5px var(--violet); transform: scaleY(0.9); }
  .who { display: grid; min-width: 0; line-height: 1.2; }
  .who b { overflow: hidden; font-size: 15px; font-weight: 700; letter-spacing: -0.01em; text-overflow: ellipsis; white-space: nowrap; }
  .who span { overflow: hidden; color: #1a0b66a6; font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
  .pic { display: block; width: 100%; aspect-ratio: 16 / 10; margin: 12px 0 0; border-radius: 24px; corner-shape: squircle; background: var(--violet); object-fit: cover; }
  .drawn { position: relative; background: radial-gradient(1.4px 1.4px at 18% 30%, #fff 50%, transparent), radial-gradient(1px 1px at 80% 20%, #fff 50%, transparent), radial-gradient(1.2px 1.2px at 70% 78%, #fff 50%, transparent), radial-gradient(1px 1px at 30% 82%, #fff 50%, transparent), #2a0fa8; }
  .drawn i { position: absolute; left: 50%; top: 50%; }
  .planet { width: 78px; height: 78px; margin: -39px 0 0 -39px; border-radius: 50%; background: linear-gradient(160deg, var(--sun) 0 45%, var(--pink) 45% 70%, #ff8a3d 70%); }
  .ring { width: 150px; height: 34px; margin: -17px 0 0 -75px; border: 5px solid #fff; border-radius: 50%; transform: rotate(-14deg); }
  .ring.front { z-index: 1; clip-path: inset(50% 0 0 0); }
  .txt { margin: 12px 4px 0; font-size: 15px; line-height: 1.4; letter-spacing: -0.005em; overflow-wrap: anywhere; }
  footer { display: flex; align-items: center; gap: 10px; margin: 12px 0 0 4px; color: #1a0b66a6; font-size: 13px; }
  .count { margin-left: auto; color: var(--ink); font-weight: 600; }
  .arrows { display: flex; gap: 6px; }
  .arrows button { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 15px; corner-shape: squircle; background: var(--violet); color: #fff; cursor: pointer; }
  .arrows button:hover { background: var(--ink); }
  .arrows button[aria-disabled='true'] { background: #4a1dff26; color: #4a1dff; cursor: default; }
  .retry:focus-visible { outline: 3px solid var(--sun); outline-offset: 2px; }
  .arrows button:focus-visible { outline: 3px solid var(--ink); outline-offset: 2px; }
  .arrows svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
  .flag { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin: 12px 6px 0; font-size: 13px; font-weight: 600; }
  .flag b { padding: 3px 9px; border-radius: 10px; background: var(--sun); color: var(--ink); }
  .retry { padding: 8px 12px; border: 2px solid #fff; border-radius: 12px; corner-shape: squircle; background: none; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
  @media (prefers-reduced-motion: no-preference) {
    .post { animation: over 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
    @keyframes over { from { transform: translateX(26px); } }
  }
`;

/** One post of the feed, as the widget keeps it from an answer. */
export interface Post {
  /** The name of the author. */
  name: string;
  /** The handle, with the `@`. */
  handle: string;
  /** The address of the avatar on the list, or an empty text. */
  avatar: string;
  /** The address of the picture on the list. */
  picture: string;
  /** What the picture shows, in the words of the author. */
  alt: string;
  /** The text of the post, cut to what is shown. */
  text: string;
  /** When it was written, in milliseconds. */
  at: number;
}

/** The account that is shown when the attribute is missing or is not a handle. */
const defaultActor = 'esa.int';

/** The most posts that the feed keeps. */
const most = 10;

/** The longest text of a post that the card shows, in characters. */
const longest = 170;

/** The post that stands in until the feed answers: a planet drawn in CSS, so no picture is asked for. */
const sample = {
  name: 'Sample Space Agency',
  handle: '@sample.space',
  text: 'Sample post. A ringed planet drawn in CSS stands in for the latest picture until the feed answers.',
} as const;

/**
 * Reads the attribute `actor`: a handle (`name.example.com`) or a DID. Anything else is the default, so that no text
 * of the page reaches the address of a request.
 *
 * @param value - The attribute.
 * @returns The actor.
 */
export const readActor = (value: string) => {
  const actor = value.trim().replace(/^@/, '').toLowerCase();
  return /^(did:[a-z]+:[a-z0-9._:%-]{1,200}|[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+)$/.test(
    actor,
  ) && actor.length <= 253
    ? actor
    : defaultActor;
};

/**
 * Cuts a text to what the card shows, at a word, and takes the line breaks out of it.
 *
 * @param text - The text.
 * @returns The text, with an ellipsis if it was cut.
 */
export const cut = (text: string) => {
  const flat = Array.from(text.replace(/\s+/g, ' ').trim());
  if (flat.length <= longest) return flat.join('');
  const space = flat.lastIndexOf(' ', longest);
  return `${flat.slice(0, space > 0 ? space : longest).join('')}…`;
};

/**
 * Reads a field as text.
 *
 * @param value - The field.
 * @returns The text, or an empty text for anything else.
 */
const text = (value: unknown) => (typeof value === 'string' ? value : '');

/**
 * Takes the first characters of a text, whole characters only.
 *
 * @param value - The text.
 * @param n - How many characters at most.
 * @returns The start of the text.
 */
const head = (value: string, n: number) => Array.from(value).slice(0, n).join('');

/**
 * Reads a field as an object.
 *
 * @param value - The field.
 * @returns The object, or an empty one.
 */
const record = (value: unknown) =>
  (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;

/**
 * Keeps an address from an answer only when it is `https:`, on the list of origins, and on the origin of the
 * pictures: the feed names no other host for a picture, and a visitor's browser must not be sent to one (N05).
 *
 * @param value - The field.
 * @returns The address, or an empty text.
 */
const listed = (value: unknown) => {
  const address = httpsAddress(value);
  return address !== undefined && isListed(address) && new URL(address).origin === origins.pictures
    ? address
    : '';
};

/**
 * Checks the answer of the service (N05): a list of posts, and keeps the ones that carry a picture on the list.
 * Everything that the card shows is text or an address that passed the check; the markup of a post is never read.
 *
 * @param raw - The parsed JSON.
 * @returns The posts, or `undefined` when the answer is not a feed or holds no post with a usable picture.
 */
export const parseFeed = (raw: unknown): Post[] | undefined => {
  const items = record(raw).feed;
  if (!Array.isArray(items)) return undefined;
  const posts: Post[] = [];
  for (const item of items as unknown[]) {
    const post = record(record(item).post);
    const image = record(
      (Array.isArray(record(post.embed).images) ? (record(post.embed).images as unknown[]) : [])[0],
    );
    const picture = listed(image.thumb);
    const author = record(post.author);
    const handle = text(author.handle);
    const written = Date.parse(text(record(post.record).createdAt));
    if (picture === '' || handle === '') continue;
    posts.push({
      name: head(text(author.displayName).trim(), 80) || handle,
      handle: `@${head(handle, 80)}`,
      avatar: listed(author.avatar),
      picture,
      alt: head(text(image.alt).trim(), 200),
      text: cut(text(record(post.record).text)),
      at: Number.isFinite(written) ? written : 0,
    });
    if (posts.length === most) break;
  }
  return posts.length > 0 ? posts : undefined;
};

/**
 * Makes a picture from an address that passed the check: no referrer, and no CORS request, because the host of the
 * pictures answers without CORS headers (US0.1).
 *
 * @param address - The address.
 * @param className - The class of the picture.
 * @param alt - What it shows.
 * @returns The `img`; `setPicture` sets the address only when it is on the list, so a bad one leaves it empty.
 */
const picture = (address: string, className: string, alt: string) => {
  const image = document.createElement('img');
  image.className = className;
  image.alt = alt;
  image.loading = 'lazy';
  setPicture(image, address);
  return image;
};

/**
 * Draws an arrow.
 *
 * @param path - The path of the arrow.
 * @returns The SVG element.
 */
const arrow = (path: string) =>
  svg('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, svg('path', { d: path }));

/**
 * Registers `<sky-feed>`: one post at a time of a Bluesky account, on a flat electric-violet frame, with arrows to
 * the next and the previous. It shows a sample post, with a planet drawn in CSS, from the first frame; it asks the
 * public feed of the account once when it comes near the window, and replaces the sample when a whole, valid answer
 * arrives. Only pictures from the picture host of Bluesky are shown, each without a referrer. When the service cannot
 * be reached it keeps the sample, says so, and offers "Try again". It never asks again by itself, sends no cookie and
 * no referrer, and keeps nothing of an answer.
 * Attributes: `actor` (the handle or the DID of the account, default `esa.int`; anything else is the default; it is
 * read when the request goes out, so a later change is not followed).
 * Event: `post-change` with `{ index }`, when the visitor moves to another post.
 * Custom properties: `--w-bg` (the frame), `--w-fg` (the text on the card), `--w-accent` (the sheet behind and the
 * focus ring), `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineSkyFeed = () =>
  defineWidget(
    'sky-feed',
    ({ host, props, emit }) => {
      useFonts(['schibsted-grotesk']);
      const words = netWords();
      const index = signal(0);
      const feed = createFeed(host, (signal) =>
        requestJson(
          `${origins.feed}/xrpc/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(readActor(props.actor))}&limit=${most}&filter=posts_with_media`,
          parseFeed,
          signal,
        ),
      );
      effect(() => {
        untracked(() => {
          feed.start();
        });
        return () => {
          feed.stop();
        };
      });
      const live = computed(() =>
        feed.state.value === 'live' ? (feed.data.value as Post[]) : undefined,
      );
      const count = computed(() => live.value?.length ?? 1);
      const shown = computed(() => (live.value ? (live.value[index.value] as Post) : undefined));
      /**
       * Moves to a post and says so.
       *
       * @param step - How far: -1 or 1.
       */
      const move = (step: number) => {
        const next = index.value + step;
        if (next < 0 || next >= count.value) return;
        index.value = next;
        emit('post-change', { index: next });
      };
      const atStart = computed(() => index.value === 0);
      const atEnd = computed(() => index.value >= count.value - 1);
      /** Moves to the previous post. */
      const back = () => {
        move(-1);
      };
      /** Moves to the next post. */
      const forward = () => {
        move(1);
      };
      /**
       * Asks again, after a failure.
       *
       * @param event The click on the retry button.
       */
      const again = (event: Event) => {
        // The button is replaced by the new state, so the focus moves to the line that holds it first.
        ((event.currentTarget as Element).closest('.flag') as HTMLElement).focus();
        feed.retry();
      };
      /**
       * Writes the date of a post in the language of the page.
       *
       * @param post - The post.
       * @returns The date, or an empty text when the answer had none.
       */
      const date = (post: Post) =>
        post.at === 0
          ? ''
          : new Date(post.at).toLocaleDateString(document.documentElement.lang || 'en');
      /**
       * Makes the avatar of the post that is shown: a picture, or a drawn one.
       *
       * @returns The avatar.
       */
      const avatar = () => {
        const post = shown.value;
        return (
          (post && post.avatar !== '' ? picture(post.avatar, 'av', '') : undefined) ??
          span({ class: 'av', 'aria-hidden': 'true' }, i())
        );
      };
      /**
       * Makes the picture of the post that is shown: the photograph, or the planet that is drawn in CSS.
       *
       * @returns The picture.
       */
      const art = () => {
        const post = shown.value;
        return post
          ? picture(post.picture, 'pic', post.alt)
          : div(
              { class: 'pic drawn', role: 'img', 'aria-label': 'Sample picture: a ringed planet' },
              i({ class: 'ring' }),
              i({ class: 'planet' }),
              i({ class: 'ring front' }),
            );
      };
      const who = computed(() => shown.value?.name ?? sample.name);
      const handle = computed(() => shown.value?.handle ?? sample.handle);
      const body = computed(() => shown.value?.text ?? sample.text);
      const when = computed(() => {
        const post = shown.value;
        return post ? date(post) : 'Sample';
      });
      const counter = computed(() => `${index.value + 1} of ${count.value}`);
      // The card is built once: a button that is rebuilt on every move would lose the focus of the keyboard.
      const card = article(
        { class: 'post' },
        header(avatar, div({ class: 'who' }, b(who), span(handle))),
        art,
        p({ class: 'txt' }, body),
        footer(
          span(when),
          span({ class: 'count', 'aria-live': 'polite' }, counter),
          span(
            { class: 'arrows' },
            button(
              {
                type: 'button',
                'aria-label': 'Previous post',
                'aria-disabled': computed(() => String(atStart.value)),
                onclick: back,
              },
              arrow('M10 3 5 8l5 5'),
            ),
            button(
              {
                type: 'button',
                'aria-label': 'Next post',
                'aria-disabled': computed(() => String(atEnd.value)),
                onclick: forward,
              },
              arrow('m6 3 5 5-5 5'),
            ),
          ),
        ),
      );

      return div(
        { class: 'frame' },
        div({ class: 'stack' }, card),
        div({ class: 'flag', role: 'status', tabindex: -1 }, () =>
          feed.state.value === 'live'
            ? false
            : [
                b(words.sample),
                feed.state.value === 'unavailable' && [
                  span(words.unavailable),
                  button(
                    {
                      type: 'button',
                      class: 'retry',
                      onclick: again,
                    },
                    words.retry,
                  ),
                ],
              ],
        ),
      );
    },
    { attributes: { actor: defaultActor }, css: widgetCss(css) },
  );
