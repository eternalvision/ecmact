import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  definePollCard,
  optionRange,
  readOptions,
  readVoted,
  readVotes,
  sharesOf,
} from '@site/widgets/pollCard';
import { mountWidget } from '@tests/widgets/helpers';

definePollCard();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('poll-card must not use the network');
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', noFetch);
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const options = JSON.stringify(['Cats', 'Dogs']);

/**
 * Reads the option buttons.
 *
 * @param root - The shadow root.
 * @returns The buttons.
 */
const buttons = (root: ShadowRoot) => [...root.querySelectorAll<HTMLButtonElement>('button.opt')];

/**
 * Reads the shares that the options show.
 *
 * @param root - The shadow root.
 * @returns The shares.
 */
const shares = (root: ShadowRoot) => buttons(root).map((b) => b.querySelector('.num')?.textContent);

/**
 * Reads which option is marked as the visitor's.
 *
 * @param root - The shadow root.
 * @returns Its index, or -1.
 */
const marked = (root: ShadowRoot) => buttons(root).findIndex((b) => b.classList.contains('mine'));

/**
 * Reads the widths of the bars.
 *
 * @param root - The shadow root.
 * @returns The widths.
 */
const bars = (root: ShadowRoot) =>
  buttons(root).map((b) => b.querySelector<HTMLElement>('.bar')?.style.width);

/**
 * Presses an option and lets the card draw.
 *
 * @param root - The shadow root.
 * @param at - The index.
 */
const vote = async (root: ShadowRoot, at: number) => {
  buttons(root)[at]?.click();
  await vi.advanceTimersByTimeAsync(0);
};

describe('the readers', () => {
  it('reads two to four texts as options', () => {
    expect(readOptions('[" a ","b"]')).toEqual(['a', 'b']);
    expect(readOptions('["a","b","c","d"]')).toHaveLength(optionRange.most);
    ['', 'x', '{}', '["a"]', '["a","b","c","d","e"]', '["a",""]', '["a",5]', '["a"," "]'].forEach(
      (text) => expect(readOptions(text), text).toBeUndefined(),
    );
    expect(readOptions(JSON.stringify(Array.from({ length: 2000 }, () => 'a')))).toBeUndefined();
    expect(optionRange.least).toBe(2);
  });

  it('reads votes as whole counts, one for each option', () => {
    expect(readVotes('[3,0]', 2)).toEqual([3, 0]);
    ['', 'x', '[3]', '[1,2,3]', '[1,-1]', '[1,1.5]', '["1",2]', '[1,1e12]', '{}'].forEach((text) =>
      expect(readVotes(text, 2), text).toBeUndefined(),
    );
  });

  it('reads the earlier vote as an index of an option', () => {
    expect(readVoted('1', 2)).toBe(1);
    ['', 'x', '-1', '2', '0.5'].forEach((text) => expect(readVoted(text, 2), text).toBeUndefined());
  });

  it('works out the shares, and none for no votes', () => {
    expect(sharesOf([1, 1])).toEqual([50, 50]);
    expect(sharesOf([14, 9, 3])).toEqual([54, 35, 12]);
    expect(sharesOf([0, 0])).toEqual([0, 0]);
  });
});

describe('<poll-card>', () => {
  it('shows the card of the board: the sample with its shares and caption (AC-03)', async () => {
    const { root } = await mountWidget('poll-card');
    expect(root.querySelector('.label')?.textContent).toBe('poll');
    expect(root.querySelector('.question')?.textContent).toBe('Tabs or spaces?');
    expect(buttons(root).map((b) => b.querySelector('.name')?.textContent)).toEqual([
      'Tabs',
      'Spaces',
      'Linter decides',
    ]);
    expect(shares(root)).toEqual(['54%', '35%', '12%']);
    expect(root.querySelector('.caption')?.textContent).toBe('26 votes · sample');
    expect(marked(root)).toBe(-1);
    expect(bars(root)).toEqual(['54%', '35%', '12%']);
    expect(buttons(root).map((b) => b.getAttribute('aria-disabled'))).toEqual([null, null, null]);
  });

  it('takes one vote by a press, keeps the buttons and marks the vote for every reader (AC-03)', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'poll-card',
      { question: 'Pets?', options, votes: '[3,1]' },
      { vote: (event) => seen.push(event.detail) },
    );
    expect(root.querySelector('.caption')?.textContent).toBe('4 votes');
    const [, second] = buttons(root);
    second?.focus();
    await vote(root, 1);
    expect(seen).toEqual([{ index: 1, option: 'Dogs' }]);
    expect(buttons(root)[1]).toBe(second);
    expect(root.activeElement).toBe(second);
    expect(shares(root)).toEqual(['60%', '40%']);
    expect(bars(root)).toEqual(['60%', '40%']);
    expect(marked(root)).toBe(1);
    expect(second?.querySelector('.c-vh')?.textContent).toBe(' your vote');
    expect(buttons(root)[0]?.querySelector('.c-vh')).toBeNull();
    expect(buttons(root).map((b) => b.getAttribute('aria-disabled'))).toEqual(['true', 'true']);
    expect(root.querySelector('.caption')?.textContent).toBe('5 votes · thanks');
    expect(root.querySelector('.caption')?.getAttribute('aria-live')).toBe('polite');
  });

  it('counts the vote on the sample, and the caption is the board caption', async () => {
    const { root } = await mountWidget('poll-card');
    await vote(root, 0);
    expect(root.querySelector('.caption')?.textContent).toBe('27 votes · thanks');
    expect(shares(root)[0]).toBe('56%');
    expect(root.querySelector('.card > .c-vh')?.textContent).toBe('sample');
  });

  it('keeps the word of the sample on invented counts that are not the board card (B03)', async () => {
    const { root } = await mountWidget('poll-card', { options });
    expect(root.querySelector('.card > .c-vh')?.textContent).toBe('');
    await vote(root, 0);
    expect(root.querySelector('.caption')?.textContent).toContain('· sample · thanks');
    const { root: known } = await mountWidget('poll-card', { voted: '1' });
    expect(known.querySelector('.caption')?.textContent).toBe('26 votes · sample · thanks');
    const { root: asked } = await mountWidget('poll-card', { question: 'Lunch?' });
    await vote(asked, 0);
    expect(asked.querySelector('.caption')?.textContent).toBe('27 votes · sample · thanks');
  });

  it('does not count the vote twice when the page sends the new tally', async () => {
    const { element, root } = await mountWidget('poll-card', { options, votes: '[3,1]' });
    await vote(root, 0);
    expect(shares(root)).toEqual(['80%', '20%']);
    element.setAttribute('votes', '[4,1]');
    await vi.advanceTimersByTimeAsync(0);
    expect(shares(root)).toEqual(['80%', '20%']);
    expect(root.querySelector('.caption')?.textContent).toBe('5 votes · thanks');
  });

  it("forgets the visitor's vote for a new question, new options, or a `voted` that went away", async () => {
    const { element, root } = await mountWidget('poll-card', { options, votes: '[3,1]' });
    await vote(root, 0);
    element.setAttribute('question', 'Another?');
    element.setAttribute('options', JSON.stringify(['X', 'Y']));
    element.setAttribute('votes', '[0,0]');
    await vi.advanceTimersByTimeAsync(0);
    expect(marked(root)).toBe(-1);
    expect(shares(root)).toEqual(['0%', '0%']);
    expect(root.querySelector('.caption')?.textContent).not.toContain('thanks');
    element.setAttribute('voted', '1');
    await vi.advanceTimersByTimeAsync(0);
    expect(marked(root)).toBe(1);
    element.removeAttribute('voted');
    await vi.advanceTimersByTimeAsync(0);
    expect(marked(root)).toBe(-1);
  });

  it('starts marked when the page knows the vote, and takes no second vote', async () => {
    const seen: unknown[] = [];
    const { element, root } = await mountWidget(
      'poll-card',
      { options, votes: '[3,1]', voted: '0' },
      { vote: (event) => seen.push(event.detail) },
    );
    expect(marked(root)).toBe(0);
    expect(root.querySelector('.caption')?.textContent).toBe('4 votes · thanks');
    element.setAttribute('voted', '1');
    await vi.advanceTimersByTimeAsync(0);
    expect(marked(root)).toBe(1);
    await vote(root, 0);
    expect(seen).toEqual([]);
  });

  it('ignores a second press while the first stands', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'poll-card',
      { options },
      { vote: (event) => seen.push(event.detail) },
    );
    const [first, second] = buttons(root);
    first?.click();
    second?.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(seen).toHaveLength(1);
  });

  it('falls back to the sample for options and votes that do not fit (AC-06)', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const bads: Record<string, string>[] = [
      { options: '["only one"]' },
      { options: JSON.stringify(Array.from({ length: 9 }, (_, at) => `o${at}`)) },
      { options: 'x', votes: '[1,2]' },
    ];
    for (const bad of bads) {
      const { root } = await mountWidget('poll-card', bad);
      expect(buttons(root)).toHaveLength(3);
    }
    const { root } = await mountWidget('poll-card', { options, votes: '[1,2,3]' });
    expect(buttons(root)).toHaveLength(2);
    expect(root.querySelector('.caption')?.textContent).toBe('23 votes · sample');
    const four = JSON.stringify(['a', 'b', 'c', 'd']);
    const { root: wide } = await mountWidget('poll-card', { options: four });
    expect(buttons(wide)).toHaveLength(4);
    expect(wide.querySelector('.caption')?.textContent).toBe('28 votes · sample');
    expect(log).not.toHaveBeenCalled();
  });

  it('writes one vote in the singular and a count of three digits whole (AC-07)', async () => {
    const { root } = await mountWidget('poll-card', { options, votes: '[1,0]' });
    expect(root.querySelector('.caption')?.textContent).toBe('1 vote');
    const { root: big } = await mountWidget('poll-card', {
      options,
      votes: '[999999,999999]',
      voted: '0',
    });
    expect(big.querySelector('.caption')?.textContent).toBe('1,999,998 votes · thanks');
    expect(shares(big)).toEqual(['50%', '50%']);
  });

  it('shortens a long question and a long option, and keeps the whole in a title (AC-07)', async () => {
    const question = 'Q'.repeat(200);
    const long = 'o'.repeat(80);
    const { root } = await mountWidget('poll-card', {
      question: `<b>${question}</b>`,
      options: JSON.stringify([long, '<i>x</i>']),
    });
    expect(root.querySelector('.question')?.getAttribute('title')).toBe(`<b>${question}</b>`);
    expect(root.querySelector('b, i')).toBeNull();
    expect(buttons(root)[0]?.title).toBe(long);
    expect(buttons(root)[0]?.querySelector('.name')?.getAttribute('title')).toBe(long);
  });

  it('changes the text for every word attribute, without a reload (W-2)', async () => {
    const { element, root } = await mountWidget('poll-card', { options, votes: '[2,1]' });
    const words: Record<string, () => string | null | undefined> = {
      'top-label': () => root.querySelector('.label')?.textContent,
      'votes-text': () => root.querySelector('.caption')?.textContent,
    };
    for (const [name, read] of Object.entries(words)) {
      element.setAttribute(name, `other ${name}`);
      await vi.advanceTimersByTimeAsync(0);
      expect(read(), name).toBe(`other ${name}`);
    }
    await vote(root, 0);
    element.setAttribute('thanks-text', 'other thanks');
    element.setAttribute('mine-name', 'other mine');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.caption')?.textContent).toBe('other votes-text · other thanks');
    expect(root.querySelector('.c-vh')?.textContent).toBe(' other mine');
    element.setAttribute('votes', '');
    element.removeAttribute('voted');
    element.setAttribute('question', 'Again?');
    element.setAttribute('sample-text', 'demo');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.caption')?.textContent).toBe('other votes-text · demo');
  });

  it('keeps no timer and nothing after it is removed', async () => {
    const { element } = await mountWidget('poll-card');
    expect(vi.getTimerCount()).toBe(0);
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    '--w-bg',
    '--w-fg',
    '--w-accent',
    '--w-font',
    '--w-display',
    '--w-radius',
    '--w-shadow',
  ])('reads %s in its stylesheet', async (name) => {
    const { element } = await mountWidget('poll-card');
    const sheet = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(sheet).toContain(`var(${name}`);
  });
});

describe('the code of <poll-card> (PL9)', () => {
  it('holds one pair of marks around its render function, and that function reads alone', async () => {
    const source = (await import('@site/widgets/pollCard?raw')).default as string;
    expect(source.match(/\/\/ deck:code/g)).toHaveLength(1);
    expect(source.match(/\/\/ deck:end/g)).toHaveLength(1);
    const cut = source.slice(
      source.indexOf('// deck:code') + '// deck:code'.length,
      source.indexOf('// deck:end'),
    );
    expect(cut).toContain('({ props, emit }) =>');
    expect(cut).not.toContain('defineWidget');
    expect(cut.split('\n').length).toBeLessThan(80);
  });
});
