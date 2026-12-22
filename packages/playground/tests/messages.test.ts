import { describe, expect, it } from 'vitest';
import { messages, pickLocale, type PlayMessages } from '@play/messages';

describe('pickLocale', () => {
  it.each([
    ['?lang=ru', ['en-US'], 'ru'],
    ['?lang=en', ['ru'], 'en'],
    ['', ['ru-RU', 'en'], 'ru'],
    ['', ['de', 'en-GB'], 'en'],
    ['?lang=fr', ['ru'], 'ru'],
    ['', [], 'en'],
    ['?x=1', ['de'], 'en'],
  ])('reads %j with %j as %s', (search, languages, expected) => {
    expect(pickLocale(search, languages)).toBe(expected);
  });
});

describe('messages', () => {
  it('has the same keys in both languages', () => {
    expect(Object.keys(messages.ru).sort()).toEqual(Object.keys(messages.en).sort());
  });

  it('counts errors with the plural of each language', () => {
    expect(messages.en.errors(0)).toBe('0 errors');
    expect(messages.en.errors(1)).toBe('1 error');
    expect(messages.en.errors(2)).toBe('2 errors');
    expect(messages.ru.errors(1)).toBe('1 ошибка');
    expect(messages.ru.errors(2)).toBe('2 ошибки');
    expect(messages.ru.errors(5)).toBe('5 ошибок');
    expect(messages.ru.errors(11)).toBe('11 ошибок');
    expect(messages.ru.errors(21)).toBe('21 ошибка');
    expect(messages.ru.errors(12)).toBe('12 ошибок');
    expect(messages.ru.errors(14)).toBe('14 ошибок');
    expect(messages.ru.errors(22)).toBe('22 ошибки');
    expect(messages.ru.errors(0)).toBe('0 ошибок');
  });

  it('writes the build', () => {
    expect(messages.en.build('3.1.2', 'abc1234')).toBe('ecmact 3.1.2 · abc1234');
  });

  it('refuses a label that one language lacks (AC-36)', () => {
    // @ts-expect-error `docs` is missing
    const lacking: PlayMessages = { ...messages.en, docs: undefined };
    // @ts-expect-error a key that only one language has
    const extra: PlayMessages = { ...messages.en, onlyHere: 'x' };

    expect([lacking, extra]).toHaveLength(2);
  });
});
