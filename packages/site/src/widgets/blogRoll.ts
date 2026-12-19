import { computed, defineWidget, each, tags } from 'ecmact';
import { fontFamily, readRecords, safeHref, useFonts, widgetCss } from '@site/widgets/kit';

const { a, b, div, h4, li, ol, p, small, span } = tags;

const serif = `var(--w-font, '${fontFamily('newsreader')}', Georgia, 'Times New Roman', serif)`;

const css = `
  :host { display: block; max-width: 22rem; }
  .wg {
    --paper: var(--w-bg, #f7f7f2);
    --ink: var(--w-fg, #1d1e24);
    --blue: var(--w-accent, #2537c9);
    --mute: color-mix(in srgb, var(--ink) 66%, var(--paper));
    --rule: color-mix(in srgb, var(--ink) 14%, var(--paper));
    box-sizing: border-box;
    padding: 24px 24px 20px;
    border-radius: 14px;
    color: var(--ink);
    font-family: ${serif};
    font-variant-numeric: oldstyle-nums proportional-nums;
    background:
      repeating-linear-gradient(0deg, #6a615412 0 1px, transparent 1px 3px),
      radial-gradient(circle at 20% 0, #ffffff80, transparent 60%),
      var(--paper);
    box-shadow: 0 1px 0 #fff inset, 0 0 0 1px #00000010, 0 1px 2px #1d1e2412, 0 14px 30px -18px #1d1e2440;
  }
  .wg *, .wg *::before, .wg *::after { box-sizing: border-box; }
  header { padding-bottom: 14px; border-bottom: 1px solid var(--ink); }
  h4 { margin: 0; font: italic 400 28px/1.1 ${serif}; letter-spacing: -0.015em; overflow-wrap: anywhere; }
  header p { margin: 6px 0 0; font-size: 14px; color: var(--mute); }
  ol { list-style: none; margin: 0; padding: 0; }
  li + li { border-top: 1px solid var(--rule); }
  .row {
    display: grid; grid-template-columns: 44px 1fr; gap: 12px; align-items: start;
    padding: 14px 0 13px; color: inherit; text-decoration: none; outline: none;
  }
  .row.nodate { grid-template-columns: 1fr; }
  .day { display: grid; justify-items: end; line-height: 1; color: var(--blue); }
  .day b { font: italic 400 40px/0.85 ${serif}; letter-spacing: -0.02em; }
  .day small { margin-top: 4px; font-size: 12.5px; font-style: italic; color: var(--mute); }
  .txt { display: grid; gap: 5px; padding-top: 2px; min-width: 0; }
  .t { font-size: 19px; line-height: 1.28; font-weight: 500; letter-spacing: -0.005em; overflow-wrap: anywhere; }
  .t span {
    padding-bottom: 1px;
    background: linear-gradient(var(--blue), var(--blue)) 0 100% / 0% 1.5px no-repeat;
    -webkit-box-decoration-break: clone; box-decoration-break: clone;
  }
  .txt small { font-size: 13.5px; font-style: italic; color: var(--mute); }
  .row:hover .t, .row:focus-visible .t { color: var(--blue); }
  .row:hover .t span, .row:focus-visible .t span { background-size: 100% 1.5px; }
  .row:focus-visible .day b, .row:focus-visible .txt { text-decoration: underline 1.5px; text-underline-offset: 4px; }
  .sample { margin: 6px 0 0; font-size: 13.5px; font-style: italic; color: var(--mute); }
  .empty { margin: 0; padding: 22px 0 14px; font-size: 17px; font-style: italic; color: var(--mute); }
  .all {
    display: inline-block; margin-top: 6px; padding-top: 12px; font-size: 15px; font-style: italic;
    color: var(--blue); text-decoration: underline 1px; text-underline-offset: 4px; text-decoration-color: color-mix(in srgb, var(--blue) 33%, transparent);
  }
  .all:hover, .all:focus-visible { text-decoration-color: var(--blue); }
  .all:focus-visible { outline: 2px solid var(--blue); outline-offset: 3px; border-radius: 2px; }
  @media (prefers-reduced-motion: no-preference) {
    .t { transition: color 0.2s; }
    .t span { transition: background-size 0.45s cubic-bezier(0.2, 0.7, 0.1, 1); }
    .all { transition: text-decoration-color 0.2s; }
    li.fresh .t span { animation: draw 1.1s 0.4s cubic-bezier(0.2, 0.7, 0.1, 1) both; }
    @keyframes draw { from { background-size: 0% 1.5px; } to { background-size: 100% 1.5px; } }
  }
`;

/** One post, ready to draw. */
interface Post {
  /** The title. */
  title: string;
  /** The day of the month, or an empty text. */
  day: string;
  /** The short month, or an empty text. */
  month: string;
  /** The reading time, or an empty text. */
  read: string;
  /** The address of the post, when the host gave a safe one. */
  href: string | undefined;
}

/** The most posts that are drawn. */
const mostPosts = 6;

/** The sample posts: invented, and said to be a sample. */
const sample = [
  { title: 'Working with native Web Components', date: '2026-12-02', minutes: 6 },
  { title: 'Signals without a scheduler', date: '2026-11-18', minutes: 4 },
  { title: 'A router in the DOM', date: '2026-11-03', minutes: 7 },
];

/**
 * Writes the month of a date in the language of the page, by UTC so that the day does not move with the time zone.
 *
 * @param date - The date.
 * @returns The short month.
 */
const monthOf = (date: Date) => {
  const options: Intl.DateTimeFormatOptions = { month: 'short', timeZone: 'UTC' };
  try {
    return date.toLocaleString(document.documentElement.lang || 'en', options);
  } catch {
    return date.toLocaleString('en', options);
  }
};

/**
 * Turns a record of the attribute into a post, or drops it when it has no title.
 *
 * @param record - The record.
 * @returns The post, or `undefined`.
 */
const toPost = (record: Record<string, unknown>): Post | undefined => {
  const title = typeof record.title === 'string' ? record.title.trim() : '';
  if (title === '') return undefined;
  const date = typeof record.date === 'string' ? new Date(record.date) : new Date(NaN);
  const known = !Number.isNaN(date.getTime());
  const minutes = typeof record.minutes === 'number' && record.minutes > 0 ? record.minutes : 0;
  return {
    title,
    day: known ? String(date.getUTCDate()) : '',
    month: known ? monthOf(date) : '',
    read: minutes > 0 ? `${Math.max(1, Math.round(minutes))} min read` : '',
    href: typeof record.href === 'string' ? safeHref(record.href) : undefined,
  };
};

/**
 * Names a post by its place, so that a changed list keeps what did not change.
 *
 * @param _ - The post.
 * @param index - Its place.
 * @returns The key.
 */
const byPlace = (_: Post, index: number) => index;

/**
 * Draws one post: a link when the host gave a safe address, a plain row when not.
 *
 * @param post - The post.
 * @param index - Its place; the newest, at 0, draws its line once.
 * @returns The row.
 */
const row = (post: Post, index: number) => {
  const inner = [
    post.day === '' ? null : span({ class: 'day' }, b(post.day), small(post.month)),
    span(
      { class: 'txt' },
      span({ class: 't' }, span(post.title)),
      post.read === '' ? null : small(post.read),
    ),
  ];
  const props = { class: post.day === '' ? 'row nodate' : 'row' };
  return li(
    { class: index === 0 ? 'fresh' : '' },
    post.href === undefined
      ? div(props, ...inner)
      : a({ ...props, href: post.href, rel: 'noopener noreferrer' }, ...inner),
  );
};

/**
 * Registers `<blog-roll>`: the latest posts of a blog as a list, with a day figure in the margin of each row. The
 * posts come from the attribute and nothing is asked of any server; without the attribute a sample is shown, and
 * says so.
 * Attributes: `heading` (the title; `Latest posts`), `intro` (the line under it; `Newest first`, or a sample note for
 * the sample), `posts` (a JSON list of `{ title, date, minutes, href }`, at most six; `title` is required, `date` is
 * `YYYY-MM-DD`, `href` is used only when it is `https:` or a path of the host; an empty or malformed value shows the
 * sample, `[]` shows the empty state), `all` (the address of the link to every post, used under the same rule; no
 * link without it), `all-label` (the text of that link; `Read all posts`).
 * Events: none.
 * Custom properties: `--w-bg` (the paper), `--w-fg` (the ink), `--w-accent` (the day and the line), `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineBlogRoll = () =>
  defineWidget(
    'blog-roll',
    ({ props }) => {
      useFonts(['newsreader']);
      const records = computed(() => readRecords(props.posts));
      const shown = computed(() =>
        (records.value ?? sample).flatMap((record) => toPost(record) ?? []).slice(0, mostPosts),
      );
      const heading = computed(() => props.heading.trim() || 'Latest posts');
      const intro = computed(
        () =>
          props.intro.trim() ||
          (records.value === undefined ? 'Sample posts, newest first' : 'Newest first'),
      );
      const all = computed(() => safeHref(props.all));
      return div(
        { class: 'wg' },
        tags.header(h4(heading), p(intro)),
        () =>
          shown.value.length === 0
            ? p({ class: 'empty' }, 'No posts yet.')
            : ol(each(shown, row, { by: byPlace })),
        () =>
          records.value === undefined
            ? p({ class: 'sample' }, 'Sample posts, not real ones.')
            : null,
        () =>
          all.value === undefined
            ? null
            : a(
                { class: 'all', href: all.value, rel: 'noopener noreferrer' },
                props.allLabel.trim() || 'Read all posts',
              ),
      );
    },
    {
      attributes: {
        heading: 'Latest posts',
        intro: '',
        posts: '',
        all: '',
        allLabel: 'Read all posts',
      },
      css: widgetCss(css),
    },
  );
