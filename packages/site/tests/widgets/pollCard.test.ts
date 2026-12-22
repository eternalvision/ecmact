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
 * Reads the rows of the result.
 *
 * @param root - The shadow root.
 * @returns The rows.
 */
const rows = (root: ShadowRoot) => [...root.querySelectorAll<HTMLElement>('li.opt')];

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
  it('shows its sample with a caption that says so (AC-03)', async () => {
    const { root, text } = await mountWidget('poll-card');
    expect(root.querySelector('.label')?.textContent).toBe('poll');
    expect(root.querySelector('.question')?.textContent).toBe('Tabs or spaces?');
    expect(buttons(root).map((b) => b.textContent)).toEqual(['Tabs', 'Spaces', 'Linter decides']);
    expect(root.querySelector('.caption')?.textContent).toBe('26 votes · Sample data');
    expect(text()).not.toContain('%');
  });

  it('takes one vote by a press, then lists the shares with numbers and marks the vote (AC-03)', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'poll-card',
      { question: 'Pets?', options, votes: '[3,1]' },
      { vote: (event) => seen.push(event.detail) },
    );
    expect(root.querySelector('.caption')?.textContent).toBe('4 votes');
    await vote(root, 1);
    expect(seen).toEqual([{ index: 1, option: 'Dogs' }]);
    expect(buttons(root)).toEqual([]);
    const list = root.querySelector('ul.results') as HTMLElement;
    expect(list.getAttribute('aria-label')).toBe('Pets?');
    expect(rows(root).map((row) => row.querySelector('.num')?.textContent)).toEqual([
      '3 · 60%',
      '2 · 40%',
    ]);
    const mine = rows(root)[1] as HTMLElement;
    expect(mine.classList.contains('mine')).toBe(true);
    expect(mine.querySelector('.name')?.textContent).toContain('✓');
    expect(mine.querySelector('.c-vh')?.textContent).toBe(' your vote');
    expect(rows(root)[0]?.querySelector('.c-vh')).toBeNull();
    expect(root.querySelector('.caption')?.textContent).toBe('5 votes · thanks');
    expect(root.querySelector('.caption')?.getAttribute('aria-live')).toBe('polite');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.activeElement).toBe(list);
  });

  it('counts the vote on the sample, and keeps the sample word', async () => {
    const { root } = await mountWidget('poll-card');
    await vote(root, 0);
    expect(root.querySelector('.caption')?.textContent).toBe('27 votes · Sample data · thanks');
    expect(rows(root)[0]?.querySelector('.num')?.textContent).toBe('15 · 56%');
  });

  it('does not count the vote twice when the page sends the new tally', async () => {
    const { element, root } = await mountWidget('poll-card', { options, votes: '[3,1]' });
    await vote(root, 0);
    expect(rows(root)[0]?.querySelector('.num')?.textContent).toBe('4 · 80%');
    element.setAttribute('votes', '[4,1]');
    await vi.advanceTimersByTimeAsync(0);
    expect(rows(root)[0]?.querySelector('.num')?.textContent).toBe('4 · 80%');
    expect(root.querySelector('.caption')?.textContent).toBe('5 votes · thanks');
  });

  it('keeps the focus on the result when the page sends the new tally', async () => {
    const { element, root } = await mountWidget('poll-card', { options, votes: '[3,1]' });
    await vote(root, 0);
    await vi.advanceTimersByTimeAsync(0);
    const list = root.querySelector('ul.results') as HTMLElement;
    expect(root.activeElement).toBe(list);
    element.setAttribute('votes', '[4,1]');
    await vi.advanceTimersByTimeAsync(0);
    const next = root.querySelector('ul.results') as HTMLElement;
    expect(root.activeElement).toBe(next);
    expect(next.getAttribute('role')).toBe('list');
  });

  it("forgets the visitor's vote for a new question, new options, or a `voted` that went away", async () => {
    const { element, root } = await mountWidget('poll-card', { options, votes: '[3,1]' });
    await vote(root, 0);
    expect(buttons(root)).toEqual([]);
    element.setAttribute('question', 'Another?');
    element.setAttribute('options', JSON.stringify(['X', 'Y']));
    element.setAttribute('votes', '[0,0]');
    await vi.advanceTimersByTimeAsync(0);
    expect(buttons(root)).toHaveLength(2);
    expect(root.querySelector('.caption')?.textContent).not.toContain('thanks');
    element.setAttribute('voted', '1');
    await vi.advanceTimersByTimeAsync(0);
    expect(buttons(root)).toEqual([]);
    element.removeAttribute('voted');
    await vi.advanceTimersByTimeAsync(0);
    expect(buttons(root)).toHaveLength(2);
  });

  it('starts with the result when the page knows the vote, and takes no second vote', async () => {
    const seen: unknown[] = [];
    const { element, root } = await mountWidget(
      'poll-card',
      { options, votes: '[3,1]', voted: '0' },
      { vote: (event) => seen.push(event.detail) },
    );
    expect(buttons(root)).toEqual([]);
    expect(rows(root)[0]?.classList.contains('mine')).toBe(true);
    expect(root.querySelector('.caption')?.textContent).toBe('4 votes · thanks');
    element.setAttribute('voted', '1');
    await vi.advanceTimersByTimeAsync(0);
    expect(rows(root)[1]?.classList.contains('mine')).toBe(true);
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
    expect(root.querySelector('.caption')?.textContent).toBe('23 votes · Sample data');
    const four = JSON.stringify(['a', 'b', 'c', 'd']);
    const { root: wide } = await mountWidget('poll-card', { options: four });
    expect(buttons(wide)).toHaveLength(4);
    expect(wide.querySelector('.caption')?.textContent).toBe('28 votes · Sample data');
    expect(log).not.toHaveBeenCalled();
  });

  it('writes one vote in the singular and a count of three digits whole (AC-07)', async () => {
    const { root } = await mountWidget('poll-card', { options, votes: '[1,0]' });
    expect(root.querySelector('.caption')?.textContent).toBe('1 vote');
    const { root: big } = await mountWidget('poll-card', {
      options,
      votes: '[999,100]',
      voted: '0',
    });
    expect(rows(big)[0]?.querySelector('.num')?.textContent).toBe('999 · 91%');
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
    await vote(root, 0);
    expect(rows(root)[0]?.title).toBe(long);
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
    element.setAttribute('sample-text', 'demo');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.caption')?.textContent).toContain('demo');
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
    expect(cut).toContain('({ host, props, emit }) =>');
    expect(cut).not.toContain('defineWidget');
    expect(cut.split('\n').length).toBeLessThan(80);
  });
});
