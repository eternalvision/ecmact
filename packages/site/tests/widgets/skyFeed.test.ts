import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cut, defineSkyFeed, parseFeed, readActor } from '@site/widgets/skyFeed';
import { origins } from '@site/widgets/net';
import { mountWidget } from '@tests/widgets/helpers';
import { NearObserver, answerOnce, hang, settle, stubNear } from '@tests/widgets/network';

defineSkyFeed();

const cdn = origins.pictures;

/**
 * Makes one item of the feed of Bluesky.
 *
 * @param n - The number of the post.
 * @param over - Fields to replace in the post.
 * @returns The item.
 */
const item = (n: number, over: Record<string, unknown> = {}) => ({
  post: {
    author: {
      handle: `agency${n}.example.com`,
      displayName: `Agency ${n}`,
      avatar: `${cdn}/img/avatar/${n}.jpg`,
    },
    record: { text: `Post number ${n}`, createdAt: '2026-12-01T10:00:00.000Z' },
    embed: { images: [{ thumb: `${cdn}/img/feed_thumbnail/${n}.jpg`, alt: `Picture ${n}` }] },
    ...over,
  },
});

/** A feed of three posts. */
const feed = { feed: [item(1), item(2), item(3)] };

beforeEach(() => {
  vi.useFakeTimers();
  stubNear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  document.documentElement.lang = '';
});

const retry = (root: ShadowRoot) => root.querySelector<HTMLButtonElement>('.retry');
const off = (button: HTMLButtonElement) => button.getAttribute('aria-disabled') === 'true';
const next = (root: ShadowRoot) =>
  root.querySelector<HTMLButtonElement>('button[aria-label="Next post"]')!;
const previous = (root: ShadowRoot) =>
  root.querySelector<HTMLButtonElement>('button[aria-label="Previous post"]')!;

describe('sky-feed reading attributes and an answer', () => {
  it('takes a handle or a DID as the actor and anything else as esa.int', () => {
    expect(readActor('@Name.Example.com')).toBe('name.example.com');
    expect(readActor('did:plc:abc123')).toBe('did:plc:abc123');
    expect(readActor('')).toBe('esa.int');
    expect(readActor('a b')).toBe('esa.int');
    expect(readActor('x.com&limit=1')).toBe('esa.int');
    expect(readActor('nodots')).toBe('esa.int');
    expect(readActor(`${'a'.repeat(250)}.com`)).toBe('esa.int');
  });

  it('cuts a long text at a word and flattens line breaks', () => {
    expect(cut('one\n\ntwo   three')).toBe('one two three');
    const long = `${'word '.repeat(60)}end`;
    const cutText = cut(long);
    expect(cutText.endsWith('…')).toBe(true);
    expect(cutText.length).toBeLessThanOrEqual(171);
    expect(cut('x'.repeat(300))).toBe(`${'x'.repeat(170)}…`);
    expect(cut('😀'.repeat(300))).toBe(`${'😀'.repeat(170)}…`);
  });

  it('keeps only posts with a picture on the list, at most ten, and drops everything else', () => {
    const posts = parseFeed({
      feed: [
        item(1),
        item(2, { embed: { images: [{ thumb: 'https://evil.example/x.jpg' }] } }),
        item(9, { embed: { images: [{ thumb: `${origins.player}/x.jpg` }] } }),
        item(10, { embed: { images: [{ thumb: `${origins.market}/x.jpg` }] } }),
        item(3, { embed: { images: [{ thumb: 'javascript:alert(1)' }] } }),
        item(4, { embed: {} }),
        item(5, { embed: { images: 'x' } }),
        item(6, { author: { displayName: 'No handle' } }),
        'junk',
        item(7, { author: { handle: 'seven.example.com', avatar: 'https://evil.example/a.jpg' } }),
        item(8, { record: { text: 5, createdAt: 'never' } }),
        ...Array.from({ length: 20 }, (_, i) => item(20 + i)),
      ],
    })!;
    expect(posts).toHaveLength(10);
    expect(posts[0]).toMatchObject({
      name: 'Agency 1',
      handle: '@agency1.example.com',
      text: 'Post number 1',
      alt: 'Picture 1',
    });
    expect(posts[1]).toMatchObject({ name: 'seven.example.com', avatar: '' });
    expect(posts[2]).toMatchObject({ text: '', at: 0 });
    expect(
      posts.map((post) => post.picture).every((a) => a.startsWith(`${origins.pictures}/`)),
    ).toBe(true);
  });

  it('refuses an answer that is not a feed, or has no usable post', () => {
    expect(parseFeed(null)).toBeUndefined();
    expect(parseFeed({})).toBeUndefined();
    expect(parseFeed({ feed: 'x' })).toBeUndefined();
    expect(parseFeed({ feed: [] })).toBeUndefined();
    expect(
      parseFeed({ feed: [item(1, { embed: { images: [{ thumb: 'https://evil.example/x' }] } })] }),
    ).toBeUndefined();
  });
});

describe('sky-feed', () => {
  it('shows the sample post from the first frame, says so, draws its picture, and asks nothing before it is near', async () => {
    const fetchMock = answerOnce(feed);
    const { root, text } = await mountWidget('sky-feed');
    expect(text()).toContain('Sample data');
    expect(text()).toContain('Sample post.');
    expect(root.querySelector('.pic.drawn')?.getAttribute('role')).toBe('img');
    expect(root.querySelector('img')).toBeNull();
    expect(text()).toContain('1 of 1');
    expect(off(previous(root))).toBe(true);
    expect(off(next(root))).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks only the service of the list, once, with no credentials and no referrer, and replaces the sample', async () => {
    const fetchMock = answerOnce(feed);
    const { root, text } = await mountWidget('sky-feed', { actor: 'Other.Example.com' });
    NearObserver.say(true);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [address, init] = fetchMock.mock.calls[0]!;
    expect(String(address)).toBe(
      `${origins.feed}/xrpc/app.bsky.feed.getAuthorFeed?actor=other.example.com&limit=10&filter=posts_with_media`,
    );
    expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
    expect(text()).not.toContain('Sample');
    expect(text()).toContain('Agency 1');
    expect(text()).toContain('@agency1.example.com');
    expect(text()).toContain('Post number 1');
    expect(text()).toContain('1 of 3');
    vi.advanceTimersByTime(10 * 60_000);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(root.querySelector('.flag')?.textContent).toBe('');
  });

  it('shows a picture only from the list, without a referrer and without a CORS request', async () => {
    answerOnce(feed);
    const { root } = await mountWidget('sky-feed');
    NearObserver.say(true);
    await settle();
    const images = [...root.querySelectorAll('img')];
    expect(images.map((image) => image.className)).toEqual(['av', 'pic']);
    images.forEach((image) => {
      expect(image.src.startsWith(`${cdn}/`)).toBe(true);
      expect(image.referrerPolicy).toBe('no-referrer');
      expect(image.crossOrigin).toBeNull();
    });
    expect(root.querySelector('img.pic')?.getAttribute('alt')).toBe('Picture 1');
  });

  it('builds the card once, so a move keeps the focus and the node of the counter', async () => {
    answerOnce(feed);
    const { root } = await mountWidget('sky-feed');
    NearObserver.say(true);
    await settle();
    const button = next(root);
    const counter = root.querySelector('.count');
    button.focus();
    button.click();
    expect(next(root)).toBe(button);
    expect(root.querySelector('.count')).toBe(counter);
    expect(counter?.textContent).toBe('2 of 3');
    expect(root.activeElement).toBe(button);
    button.click();
    expect(off(button)).toBe(true);
    expect(root.activeElement).toBe(button);
  });

  it('draws the drawn avatar when the avatar is not on the list', async () => {
    answerOnce({
      feed: [item(1, { author: { handle: 'a.example.com', avatar: 'https://evil.example/a' } })],
    });
    const { root } = await mountWidget('sky-feed');
    NearObserver.say(true);
    await settle();
    expect(root.querySelector('span.av')).not.toBeNull();
    expect(root.querySelectorAll('img')).toHaveLength(1);
  });

  it('sets the text of a post as text, never as markup', async () => {
    answerOnce({
      feed: [
        item(1, {
          author: { handle: 'a.example.com', displayName: '<img src=x onerror=alert(1)>' },
          record: {
            text: '<script>alert(1)</script><b>bold</b>',
            createdAt: '2026-12-01T10:00:00Z',
          },
        }),
      ],
    });
    const { root, text } = await mountWidget('sky-feed');
    NearObserver.say(true);
    await settle();
    expect(text()).toContain('<script>alert(1)</script><b>bold</b>');
    expect(root.querySelector('script')).toBeNull();
    expect(root.querySelector('.txt b')).toBeNull();
    expect(root.querySelectorAll('img')).toHaveLength(1);
  });

  it('moves between posts with the arrows, disables them at the ends and says each move', async () => {
    answerOnce(feed);
    const moves: unknown[] = [];
    const { root, text } = await mountWidget(
      'sky-feed',
      {},
      { 'post-change': (event) => moves.push(event.detail) },
    );
    NearObserver.say(true);
    await settle();
    expect(off(previous(root))).toBe(true);
    previous(root).click();
    next(root).click();
    expect(text()).toContain('Post number 2');
    expect(text()).toContain('2 of 3');
    next(root).click();
    expect(off(next(root))).toBe(true);
    next(root).click();
    previous(root).click();
    expect(text()).toContain('Post number 2');
    expect(moves).toEqual([{ index: 1 }, { index: 2 }, { index: 1 }]);
  });

  it.each([
    ['an error status', 503],
    ['429', 429],
    ['another shape', { posts: [] }],
    [
      'a post with a picture on another host',
      { feed: [item(1, { embed: { images: [{ thumb: 'https://evil.example/x.jpg' }] } })] },
    ],
  ])(
    'keeps the sample with the unavailable line after %s, and Try again asks once more',
    async (_name, answer) => {
      const fetchMock = answerOnce(answer, feed);
      const { root, text } = await mountWidget('sky-feed');
      NearObserver.say(true);
      await settle();
      expect(text()).toContain('Sample data');
      expect(text()).toContain('Live data is unavailable');
      expect(text()).toContain('Sample post.');
      vi.advanceTimersByTime(60_000);
      await settle();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      retry(root)!.click();
      expect(root.activeElement?.classList.contains('flag')).toBe(true);
      await settle();
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(text()).toContain('Agency 1');
      expect(text()).not.toContain('unavailable');
    },
  );

  it('keeps the sample when the policy of the page refuses the request, and when it takes too long', async () => {
    answerOnce(() => Promise.reject(new TypeError('blocked')));
    const first = await mountWidget('sky-feed');
    NearObserver.say(true);
    await settle();
    expect(first.text()).toContain('Live data is unavailable');
    document.body.replaceChildren();
    stubNear();
    answerOnce(hang);
    const second = await mountWidget('sky-feed');
    NearObserver.say(true);
    await vi.advanceTimersByTimeAsync(9000);
    expect(second.text()).toContain('Live data is unavailable');
  });

  it('aborts a request in flight when the widget leaves the page, and keeps nothing', async () => {
    let signal: AbortSignal | null | undefined;
    vi.stubGlobal(
      'fetch',
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        signal = init?.signal;
        return hang(init);
      }),
    );
    const set = vi.spyOn(Storage.prototype, 'setItem');
    const { element } = await mountWidget('sky-feed');
    NearObserver.say(true);
    await settle();
    expect(signal?.aborted).toBe(false);
    element.remove();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(set).not.toHaveBeenCalled();
    expect(document.cookie).toBe('');
  });

  it('writes the date of a post in the language of the page, and no date when the answer has none', async () => {
    document.documentElement.lang = 'ru';
    answerOnce({
      feed: [item(1), item(2, { record: { text: 'No date', createdAt: 'never' } })],
    });
    const { root } = await mountWidget('sky-feed');
    NearObserver.say(true);
    await settle();
    const when = () => root.querySelector('footer span')?.textContent;
    expect(when()).toBe(new Date('2026-12-01T10:00:00.000Z').toLocaleDateString('ru'));
    next(root).click();
    expect(when()).toBe('');
  });

  it('writes its words in Russian on a Russian page', async () => {
    document.documentElement.lang = 'ru';
    answerOnce(500);
    const { text } = await mountWidget('sky-feed');
    expect(text()).toContain('Пример данных');
    NearObserver.say(true);
    await settle();
    expect(text()).toContain('Живые данные недоступны');
    expect(text()).toContain('Повторить');
  });
});
