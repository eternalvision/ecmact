import { afterEach, describe, expect, it } from 'vitest';
import { defineWidget, tags } from 'ecmact';
import { fillText, pluralForm, say, wordAttributes } from '@site/widgets/words';

const { p } = tags;

/** Sets the language of the page. */
const language = (lang: string) => {
  document.documentElement.lang = lang;
};

afterEach(() => {
  language('');
  document.body.replaceChildren();
});

describe('the words of a widget (S08, PL8)', () => {
  it('fills `{n}` and named placeholders, and leaves an unknown one as it is', () => {
    language('en');
    expect(say('{n} of {total}', { n: 3, total: 6 })).toBe('3 of 6');
    expect(say('overlap {from}–{to} {zone}', { from: '09:00', to: '11:00', zone: 'CET' })).toBe(
      'overlap 09:00–11:00 CET',
    );
    expect(fillText('{n} of {what}', { n: '1' })).toBe('1 of {what}');
    expect(say('no numbers')).toBe('no numbers');
  });

  it('writes a number the way the language of the page writes it', () => {
    language('ru');
    expect(say('{n}', { n: 1.5 })).toBe('1,5');
    language('en');
    expect(say('{n}', { n: 1000 })).toBe('1,000');
  });

  it('chooses the form of an English page for 1, 2, 5, 11, 21 and 1.5', () => {
    language('en');
    expect([1, 2, 5, 11, 21, 1.5].map((n) => say('{n} vote|{n} votes', { n }))).toEqual([
      '1 vote',
      '2 votes',
      '5 votes',
      '11 votes',
      '21 votes',
      '1.5 votes',
    ]);
  });

  it('chooses the form of a Russian page: one, few, many, other', () => {
    language('ru');
    const text = '{n} голос|{n} голоса|{n} голосов|{n} голоса.';
    expect([1, 2, 5, 11, 21, 1.5].map((n) => say(text, { n }))).toEqual([
      '1 голос',
      '2 голоса',
      '5 голосов',
      '11 голосов',
      '21 голос',
      '1,5 голоса.',
    ]);
  });

  it('gives the English default words their English forms on a page in another language (D193)', () => {
    const { votesText } = wordAttributes({ 'votes-text': '{n} ballot|{n} ballots' });
    language('ru');
    expect([1, 2, 5, 21].map((n) => say(votesText, { n }))).toEqual([
      '1 ballot',
      '2 ballots',
      '5 ballots',
      '21 ballots',
    ]);
    expect(say('{n} голос|{n} голоса|{n} голосов|{n} голоса', { n: 21 })).toBe('21 голос');
    language('fr');
    expect(say(votesText, { n: 0 })).toBe('0 ballots');
  });

  it('serves every number with a text of one form, and the last form where forms are too few', () => {
    language('ru');
    expect([1, 2, 5].map((n) => say('{n} min left', { n }))).toEqual([
      '1 min left',
      '2 min left',
      '5 min left',
    ]);
    expect(pluralForm('a|b', 5, 'ru')).toBe('b');
  });

  it('takes a page without a language, or with a tag the browser rejects, as English', () => {
    expect(say('{n} vote|{n} votes', { n: 1 })).toBe('1 vote');
    language('not a tag');
    expect(say('{n} vote|{n} votes', { n: 2 })).toBe('2 votes');
  });

  it('makes the attributes of `defineWidget` from the record, so that an attribute replaces a default', async () => {
    const wordDefaults = { 'from-text': '{n} day ago|{n} days ago', 'top-label': 'x-words' };
    expect(wordAttributes(wordDefaults)).toEqual({
      fromText: '{n} day ago|{n} days ago',
      topLabel: 'x-words',
    });
    defineWidget('x-words', ({ props }) => p(() => say(props.fromText, { n: 2 })), {
      attributes: wordAttributes(wordDefaults),
    });
    const element = document.createElement('x-words');
    document.body.append(element);
    const text = () => element.shadowRoot!.textContent;
    expect(text()).toBe('2 days ago');
    element.setAttribute('from-text', '{n} sleep|{n} sleeps');
    await Promise.resolve();
    expect(text()).toBe('2 sleeps');
  });
});
