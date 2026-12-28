import { describe, expect, it } from 'vitest';
import { messages, text } from '@site/content/messages';
import { retiredTags, widgetSet } from '@site/content/widgetSet';
import { demos, groups } from '@site/demos/index';
import { resetLocale, useLocale } from '@tests/helpers';

const shape = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(shape)
    : typeof value === 'object' && value !== null
      ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shape(item)]))
      : typeof value;

const strings = (value: unknown): string[] =>
  typeof value === 'string'
    ? [value]
    : typeof value === 'object' && value !== null
      ? Object.values(value).flatMap(strings)
      : [];

describe('messages', () => {
  it('have the same structure in every language', () => {
    expect(shape(messages.ru)).toEqual(shape(messages.en));
  });

  it('have no empty text', () => {
    ['en', 'ru'].forEach((locale) =>
      strings(messages[locale as 'en' | 'ru']).forEach((value) =>
        expect(value.trim()).not.toBe(''),
      ),
    );
  });

  it('describe every demo in both languages', () => {
    demos.forEach((demo) => {
      expect(messages.en.demos[demo.id]?.title, demo.id).toBe(demo.title);
      expect(messages.en.demos[demo.id]?.description, demo.id).toBe(demo.description);
      expect(messages.ru.demos[demo.id]?.title, demo.id).toBeTruthy();
    });
    expect(Object.keys(messages.ru.demos).sort()).toEqual(demos.map((demo) => demo.id).sort());
    demos.forEach((demo) => {
      expect(messages.en.demos[demo.id]?.hint, demo.id).toBe(messages.en.demos[demo.id]?.hint);
      expect(typeof messages.ru.demos[demo.id]?.hint, demo.id).toBe(
        typeof messages.en.demos[demo.id]?.hint,
      );
      expect(typeof messages.ru.demos[demo.id]?.note, demo.id).toBe(
        typeof messages.en.demos[demo.id]?.note,
      );
    });
  });

  it('name the version that brought the behavior an example shows', () => {
    ['en', 'ru'].forEach((locale) => {
      const { setlist, customs } = messages[locale as 'en' | 'ru'].demos;
      expect(setlist?.note, locale).toContain('3.0.1');
      expect(customs?.note, locale).toContain('3.0.1');
    });
  });

  it('give every task of the gallery a title and a lead in both languages', () => {
    ['en', 'ru'].forEach((locale) =>
      groups.forEach((group) => {
        const copy = messages[locale as 'en' | 'ru'].examples.groups[group];
        expect(copy.title, `${locale} ${group}`).toBeTruthy();
        expect(copy.lead, `${locale} ${group}`).toBeTruthy();
      }),
    );
    expect(Object.keys(messages.en.examples.groups).sort()).toEqual([...groups].sort());
  });

  it('are Russian where the text is Russian', () => {
    expect(messages.ru.nav.docs).toBe('Документация');
    expect(messages.ru.home.revealHot).toHaveLength(messages.en.home.revealHot.length);
  });
});

describe('home messages', () => {
  const kept = [
    'heroTitle',
    'lead',
    'start',
    'installName',
    'cardNote',
    'exampleLabel',
    'exampleResult',
    'exampleSample',
    'reveal',
    'revealHot',
    'fanTitle',
    'fanLine',
    'fanLabel',
    'closingTitle',
    'guide',
    'tryStarter',
    'badgesLabel',
    'pause',
  ];

  it.each(['en', 'ru'] as const)(
    'hold the four blocks of the page and nothing of the blocks that left it (H12) in %s',
    (locale) => {
      expect(Object.keys(messages[locale].home).sort()).toEqual([...kept].sort());
    },
  );

  it.each(['en', 'ru'] as const)(
    'mark words of the reveal that occur in the sentence in %s',
    (locale) => {
      const { reveal, revealHot } = messages[locale].home;
      const words = reveal.split(' ');
      revealHot.forEach((hot) =>
        expect(
          words.some((word) => word.startsWith(hot)),
          hot,
        ).toBe(true),
      );
    },
  );
});

describe('the namespace `deck` (US6.1)', () => {
  const both = [messages.en.deck, messages.ru.deck];
  const sorted = (items: Iterable<string>) => [...new Set(items)].sort();
  const tagsOf = sorted(widgetSet.map((row) => row.tag));
  const services = sorted(widgetSet.filter((row) => row.origins.length > 0).map((row) => row.tag));
  const data = widgetSet.flatMap((row) => row.attributes.map((item) => [row.tag, item.name]));
  const wordNames = sorted(widgetSet.flatMap((row) => row.words.map((item) => item.name)));
  const kindOf = (words: Record<string, string>, name: string) =>
    words[name] !== undefined ? name : name.slice(name.lastIndexOf('-') + 1);

  it('has a sentence for every widget, attribute, event and property, and none for anything else (AC-01)', () => {
    both.forEach((deck) => {
      expect(sorted(Object.keys(deck.descriptions))).toEqual(tagsOf);
      expect(sorted(Object.keys(deck.notes)).filter((tag) => !tagsOf.includes(tag))).toEqual([]);
      expect(sorted(Object.keys(deck.services))).toEqual(services);
      expect(sorted(Object.keys(deck.unavailable))).toEqual(services);
      const names = sorted(data.map((pair) => pair[1] as string));
      expect(sorted(Object.keys(deck.shared)).filter((name) => !names.includes(name))).toEqual([]);
      expect(sorted(Object.keys(deck.attributes))).toEqual(
        sorted(
          data
            .filter(([, name]) => deck.shared[name as string] === undefined)
            .map(([tag, name]) => `${tag}.${name}`),
        ),
      );
      // a key with a tag in front is the word of one widget, where the sentence of its kind would be wrong.
      const own = Object.keys(deck.words).filter((key) => key.includes('.'));
      const pairs = widgetSet.flatMap((row) => row.words.map((item) => `${row.tag}.${item.name}`));
      expect(own.filter((key) => !pairs.includes(key))).toEqual([]);
      expect(sorted(Object.keys(deck.words).filter((key) => !key.includes('.')))).toEqual(
        sorted(wordNames.map((name) => kindOf(deck.words, name))),
      );
      expect(sorted(Object.keys(deck.events))).toEqual(
        sorted(widgetSet.flatMap((row) => row.events.map((name) => `${row.tag}.${name}`))),
      );
      expect(sorted(Object.keys(deck.properties))).toEqual(
        sorted(widgetSet.flatMap((row) => row.properties)),
      );
      expect(sorted(Object.keys(deck.sections))).toEqual(sorted(widgetSet.map((r) => r.section)));
    });
  });

  it('names the number of the registry in words', () => {
    expect(widgetSet).toHaveLength(28);
    const [en, ru] = [messages.en.deck, messages.ru.deck];
    expect([en.widgets.headline[0], en.chip.widgets, en.slots.widgets]).toEqual([
      'Twenty-eight widgets.',
      '↓ the same twenty-eight as a list',
      'Twenty-eight widgets',
    ]);
    expect(ru.widgets.headline[0]).toBe('Двадцать восемь виджетов.');
    expect(en.examples.headline[0]).toBe('Twelve small apps.');
  });

  it('names no drag, paper or picking up in a text of a column (AC-02)', () => {
    both.forEach((deck) => {
      [deck.column.line, deck.column.lead, ...deck.examples.headline, deck.examples.lead].forEach(
        (value) => expect(value).not.toMatch(/drag|paper|pick|тян|тащ|бумаг|возьм|берит/i),
      );
    });
  });

  it('holds no count and no name of the old set (AC-11)', () => {
    const old = [...widgetSet.flatMap((row) => row.former), ...retiredTags].filter(
      (tag) => !tagsOf.includes(tag),
    );
    both.forEach((deck) => {
      strings(deck).forEach((value) => {
        expect(value).not.toMatch(/twenty-two|seven sites|двадцат[ьи] дв|семи сайт/i);
        old.forEach((tag) => expect(value).not.toMatch(new RegExp(`\\b${tag}\\b`)));
      });
    });
  });
});

describe('text', () => {
  it('reads the messages of the language in use', async () => {
    expect(text().nav.docs).toBe('Docs');
    await useLocale('ru');
    expect(text().nav.docs).toBe('Документация');
    await resetLocale();
  });
});
