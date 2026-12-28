import { describe, expect, it } from 'vitest';
import { callout, code, h2, h3, ol, p, table, ul, widget } from '@site/content/builders';
import { localize, texts, withAddressesOf } from '@site/content/localize';
import type { DocPage } from '@site/content/types';
import { factProblems, facts, voiceProblems } from '@tests/content/translation';

const page: DocPage = {
  slug: 'x',
  title: 'Title',
  summary: 'Summary.',
  group: 'Core',
  blocks: [
    h2('Heading'),
    h3('Sub'),
    p('Paragraph'),
    ul('a', 'b'),
    ol('c'),
    code('ts', 'const a = 1;', 'file.ts'),
    widget('slot-picker'),
    callout('tip', 'Tip'),
    table(['H1', 'H2'], ['r1c1', 'r1c2'], ['r2c1', 'r2c2']),
  ],
};

describe('texts', () => {
  it('lists the title, the summary and every text of the blocks in order', () => {
    expect(texts(page)).toEqual([
      'Title',
      'Summary.',
      'Heading',
      'Sub',
      'Paragraph',
      'a',
      'b',
      'c',
      'Tip',
      'H1',
      'H2',
      'r1c1',
      'r1c2',
      'r2c1',
      'r2c2',
    ]);
  });
});

describe('localize', () => {
  const translated = texts(page).map((text) => `ru:${text}`);

  it('replaces every text and keeps code, demos and the shape', () => {
    const result = localize(page, translated);
    expect(result.title).toBe('ru:Title');
    expect(result.summary).toBe('ru:Summary.');
    expect(result.slug).toBe('x');
    expect(result.blocks.map((block) => block.type)).toEqual(
      page.blocks.map((block) => block.type),
    );
    expect(result.blocks[0]).toEqual({ type: 'h2', text: 'ru:Heading', aliases: ['heading'] });
    expect(result.blocks[3]).toEqual({ type: 'ul', items: ['ru:a', 'ru:b'] });
    expect(result.blocks[5]).toBe(page.blocks[5]);
    expect(result.blocks[6]).toBe(page.blocks[6]);
    expect(result.blocks[7]).toEqual({ type: 'callout', tone: 'tip', text: 'ru:Tip' });
    expect(result.blocks[8]).toEqual({
      type: 'table',
      head: ['ru:H1', 'ru:H2'],
      rows: [
        ['ru:r1c1', 'ru:r1c2'],
        ['ru:r2c1', 'ru:r2c2'],
      ],
    });
  });

  it('keeps the original where the translation is empty', () => {
    const result = localize(
      page,
      translated.map((text, index) => (index === 4 ? '' : text)),
    );
    expect(result.blocks[2]).toEqual({ type: 'p', text: 'Paragraph' });
  });

  it('does not change the original page', () => {
    localize(page, translated);
    expect(page.title).toBe('Title');
  });

  it('refuses a translation with the wrong number of strings', () => {
    expect(() => localize(page, ['only one'])).toThrow('expected 15 strings, got 1');
  });

  it('keeps the address of a translated heading as an alias, repeated headings included', () => {
    const twice: DocPage = { ...page, blocks: [h2('Same'), h3('Same'), h2('Other')] };
    const result = localize(twice, ['', '', 'Тот же', 'Тот же', 'other']);
    expect(result.blocks).toEqual([
      { type: 'h2', text: 'Тот же', aliases: ['same'] },
      { type: 'h3', text: 'Тот же', aliases: ['same-2'] },
      { type: 'h2', text: 'other' },
    ]);
  });

  it('keeps the aliases a heading already has, and adds the old address after them', () => {
    const named: DocPage = { ...page, blocks: [{ type: 'h2', text: 'Name', aliases: ['old'] }] };
    const result = localize(named, ['', '', 'Имя']);
    expect(result.blocks[0]).toEqual({ type: 'h2', text: 'Имя', aliases: ['old', 'name'] });
  });

  it('adds no alias to a heading whose address does not change', () => {
    const result = localize(page, texts(page));
    expect(result.blocks[0]).toEqual(page.blocks[0]);
  });
});

describe('withAddressesOf', () => {
  it('lets the English headings answer to the ids of the Russian ones', () => {
    const twice: DocPage = { ...page, blocks: [h2('Same'), h3('Same'), h2('Other')] };
    const russian = localize(twice, ['', '', 'Тот же', 'Тот же', 'other']);
    expect(withAddressesOf(twice, russian).blocks).toEqual([
      { type: 'h2', text: 'Same', aliases: ['section'] },
      { type: 'h3', text: 'Same', aliases: ['section-2'] },
      { type: 'h2', text: 'Other' },
    ]);
  });
});

describe('facts (the guard of the Russian pages)', () => {
  it('lists the code spans and the link targets of a string, sorted', () => {
    expect(facts('Use `b` and `a`, see [the page](/docs/x#y) and [home](/).')).toEqual([
      '](/)',
      '](/docs/x#y)',
      '`a`',
      '`b`',
    ]);
  });

  it('lists nothing for a plain string', () => {
    expect(facts('Plain words.')).toEqual([]);
  });
});

describe('voiceProblems', () => {
  const bad: DocPage = {
    slug: 'bad',
    title: 'Bad',
    summary: 'You will see the label follow the `count` signal, and it is colour that changes.',
    group: 'Core',
    blocks: [
      p('Вы увидите, как страница следует за сигналом.'),
      callout('tip', 'a'),
      callout('warning', 'b'),
      callout('tip', 'c'),
    ],
  };

  it('names every fault of a page', () => {
    const problems = voiceProblems(bad).join('\n');
    for (const name of [
      '"you will"',
      '"follow"',
      'British',
      '"Вы"',
      '"следует за"',
      'over two callouts',
      'two callouts in a row',
    ]) {
      expect(problems).toContain(name);
    }
  });

  it('flags a long summary and passes a clean page', () => {
    expect(voiceProblems({ ...page, summary: 'word '.repeat(26) })).toEqual([
      'x: the summary is over 25 words',
    ]);
    expect(voiceProblems(page)).toEqual([]);
  });

  it('does not read code spans or link targets', () => {
    const quiet = { ...page, summary: 'Reads `follow` and [link](/docs/colour).' };
    expect(voiceProblems(quiet)).toEqual([]);
  });
});

describe('factProblems', () => {
  it('names a code span or a link that the translation lacks', () => {
    expect(factProblems('Use `a` and [x](/docs/x).', 'Берите `b` и [x](/docs/y).')).toEqual([
      'lacks ](/docs/x)',
      'lacks `a`',
      'has an extra link ](/docs/y)',
    ]);
  });

  it('counts a repeated code span', () => {
    expect(factProblems('`a` and `a`', 'только `a`')).toEqual(['lacks `a`']);
  });

  it('accepts the same facts in any order, an extra code span and an unchanged string', () => {
    expect(factProblems('`a` [x](/y)', '[ха](/y), `a`, `b`')).toEqual([]);
    expect(factProblems('Plain `a`', 'Plain `a`')).toEqual([]);
  });
});
