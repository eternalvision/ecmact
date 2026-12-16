import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineShowcase, showcase, spotifyEmbed } from '@site/widgets/showcase';
import { mountWidget, stubFetch } from '@tests/widgets/helpers';

defineShowcase();
defineShowcase();

const candles = [
  [2, 1, 3, 1, 2],
  [1, 1, 3, 1, 1],
];
const post = (id: string, text: string, handle = 'esa.int') => ({
  post: {
    uri: `at://did:plc:esa/app.bsky.feed.post/${id}`,
    author: { handle, displayName: 'ESA', avatar: 'https://example.com/avatar.jpg' },
    record: { text, createdAt: '2026-12-01T10:00:00Z' },
    embed: { images: [{ thumb: 'https://example.com/photo.jpg', alt: text }] },
    likeCount: 9,
    replyCount: 2,
  },
});

beforeEach(() => {
  vi.useFakeTimers();
  stubFetch((url) =>
    url.includes('coinbase')
      ? candles
      : {
          feed: [
            post('a', 'Earth from orbit'),
            post('b', 'The moon'),
            post('c', 'Other author', 'other.example'),
          ],
        },
  );
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const mount = (kind: string, attributes = {}) =>
  mountWidget('ecmact-showcase', { kind, ...attributes });

describe('showcase widgets', () => {
  it.each(showcase)('renders $kind as a standalone widget', async ({ kind, title }) => {
    const { root } = await mount(kind);
    expect(root.querySelector('.name')?.textContent).toBe(title);
  });

  it('uses exchange candles and fetches the selected range', async () => {
    const fetcher = stubFetch((url) =>
      url.includes('granularity=3600')
        ? [
            [2, 1, 3, 1, 1],
            [1, 1, 3, 1, 2],
          ]
        : candles,
    );
    const { root, text } = await mount('unknown');
    expect(text()).toContain('$2.00');
    expect(text()).toContain('+100.00%');
    const points = root.querySelector('polyline')?.getAttribute('points');
    root.querySelector('input[value="1W"]')?.dispatchEvent(new Event('change'));
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector<HTMLInputElement>('input[value="1W"]')?.checked).toBe(true);
    expect(root.querySelector('polyline')?.getAttribute('points')).not.toBe(points);
    expect(text()).toContain('-50.00%');
    expect(fetcher.mock.calls.at(-1)?.[0]).toContain('granularity=3600');
    stubFetch(() => 503);
    root.querySelector('button')?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(text()).toContain('showing last retrieved history');
  });

  it('handles unavailable and empty exchange responses without an invented price', async () => {
    stubFetch(() => []);
    const { root, text } = await mount('crypto');
    expect(root.querySelector('polyline')).toBeNull();
    expect(text()).toContain('Coinbase Exchange data unavailable');
  });

  it('normalizes and masks a four-digit input', async () => {
    const { root } = await mount('pin');
    const field = root.querySelector('input')!;
    expect(root.querySelector('output')?.textContent).toBe('0 of 4 digits');
    field.value = 'a1b2345';
    field.dispatchEvent(new Event('input'));
    expect(field.value).toBe('1234');
    expect(root.querySelector('.cells')?.textContent).toBe('●●●●');
    expect(root.querySelector('output')?.textContent).toBe('Code entered');
  });

  it('changes the selected forecast', async () => {
    const { root, text } = await mount('weather');
    const city = root.querySelector('input[value=Helsinki]')!;
    city.dispatchEvent(new Event('change'));
    expect(text()).toContain('Light snow');
    expect(text()).toContain('−8°');
  });

  it('converts an amount and handles a blank field', async () => {
    const { root } = await mount('conversion');
    const amount = root.querySelector('input')!;
    const to = root.querySelectorAll('fieldset')[1]!.querySelector('input[value=USD]')!;
    to.dispatchEvent(new Event('change'));
    amount.value = '200';
    amount.dispatchEvent(new Event('input'));
    expect(root.querySelector('output')?.textContent).toBe('$232.00');
    amount.value = '';
    amount.dispatchEvent(new Event('input'));
    expect(root.querySelector('output')?.textContent).toBe('$0.00');
  });

  it('shows a local confirmation for a newsletter preview', async () => {
    const { root, text } = await mount('newsletter');
    const submit = new Event('submit', { cancelable: true });
    root.querySelector('form')?.dispatchEvent(submit);
    expect(submit.defaultPrevented).toBe(true);
    expect(text()).toContain('Preview submitted.');
  });

  it('pages through real-source photo posts and links to the original', async () => {
    const first = post('a', 'Earth from orbit');
    first.post.author.displayName = '';
    const withoutPhoto = post('x', 'Text only');
    withoutPhoto.post.embed.images = [];
    stubFetch(() => ({ feed: [withoutPhoto, first, post('b', 'The moon')] }));
    const { root, text } = await mount('feed');
    expect(root.querySelector('.post-head strong')?.textContent).toBe('esa.int');
    expect(root.querySelector('.post-image')?.getAttribute('alt')).toBe('Earth from orbit');
    expect(
      root.querySelector('a[aria-label="Open photo post on Bluesky"]')?.getAttribute('href'),
    ).toBe('https://bsky.app/profile/esa.int/post/a');
    const next = root.querySelector<HTMLButtonElement>('[aria-label="Next post"]')!;
    const previous = root.querySelector<HTMLButtonElement>('[aria-label="Previous post"]')!;
    expect(previous.disabled).toBe(true);
    expect(text()).toContain('9 likes');
    next.click();
    expect(next.disabled).toBe(true);
    expect(text()).toContain('The moon');
    previous.click();
    expect(text()).toContain('Earth from orbit');
  });

  it('handles an empty or unavailable feed without showing sample posts', async () => {
    stubFetch(() => ({ feed: [] }));
    expect((await mount('feed')).text()).toContain('No photo posts are available.');
    stubFetch(() => 503);
    expect((await mount('feed')).text()).toContain('The feed is temporarily unavailable.');
  });

  it('uses styled controls for playback, seek and mute', async () => {
    const { root, text } = await mount('video');
    const video = root.querySelector('video')!;
    expect(video.controls).toBe(false);
    const play = root.querySelector('button')!;
    const mute = root.querySelectorAll('button')[1]!;
    const slider = root.querySelector('input')!;
    vi.spyOn(video, 'play').mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error());
    const pause = vi.spyOn(video, 'pause').mockImplementation(() => undefined);
    const paused = vi.spyOn(video, 'paused', 'get').mockReturnValue(true);
    expect(slider.disabled).toBe(true);
    video.dispatchEvent(new Event('loadedmetadata'));
    vi.spyOn(video, 'duration', 'get').mockReturnValue(3);
    video.dispatchEvent(new Event('loadedmetadata'));
    slider.value = '2';
    slider.dispatchEvent(new Event('input'));
    video.dispatchEvent(new Event('timeupdate'));
    expect(video.currentTime).toBe(2);
    expect(slider.value).toBe('2');
    play.click();
    video.dispatchEvent(new Event('play'));
    expect(play.textContent).toBe('Pause');
    paused.mockReturnValueOnce(false);
    play.click();
    expect(pause).toHaveBeenCalled();
    video.dispatchEvent(new Event('pause'));
    video.dispatchEvent(new Event('ended'));
    play.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(text()).toContain('Video unavailable');
    mute.click();
    expect(video.muted).toBe(true);
  });

  it('uses the Spotify deployment and links the badge to the portfolio', async () => {
    const { root } = await mount('spotify');
    expect(root.querySelector('iframe')).toBeNull();
    expect(root.querySelector('spotify-widget')?.getAttribute('api')).toBe(
      new URL(spotifyEmbed).origin,
    );
    expect(document.querySelectorAll('script[src$="/widget.js"]')).toHaveLength(1);
    expect((await mount('badge')).root.querySelector('a')?.href).toBe(
      'https://portfolio.eternalvision.cc/',
    );
  });

  it('copies the supplied code as text and leaves a manual copy path when clipboard access fails', async () => {
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const sample = '<strong>Hello</strong>';
    const { root, text } = await mount('code', { code: sample, filename: 'index.html' });
    expect(root.querySelector('pre')?.textContent).toBe(sample);
    expect(text()).toContain('index.html');
    root.querySelector('button')?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(writeText).toHaveBeenCalledWith(sample);
    expect(text()).toContain('Copied');
    root.querySelector('button')?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(text()).toContain('Select the code to copy');
  });
});
