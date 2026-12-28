import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { announce } from '@site/lib/announce';
import { messages } from '@site/content/messages';
import { retiredTags, widgets } from '@site/content/widgets';
import { longestAddress } from '@site/widgets/qrShare';
import { anchorTarget, DeckPage, galleryElement } from '@site/ui/deckPage';

vi.mock('@site/lib/announce', () => ({ announce: vi.fn() }));

const now = Date.UTC(2026, 11, 28, 12, 0);
const address = 'https://ecmact.example/widgets';
const clip = '/audio/clip.mp3';

/** Waits for the tasks that build the page, the wait for a script that does not come included. */
const settle = () => vi.advanceTimersByTimeAsync(2000);

/** Builds the page in one language and puts it in the document, before its tasks ran. */
const start = (locale: 'en' | 'ru' = 'en') => {
  const page = DeckPage({
    rows: widgets,
    retired: retiredTags,
    copy: messages[locale].deck,
    visit: { now, address, clip },
    longestAddress,
  });
  document.body.append(page);
  return page;
};

/** Builds the page and waits until every part of it is there. */
const pageOf = async (locale: 'en' | 'ru' = 'en') => {
  const page = start(locale);
  await settle();
  return page;
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.textContent = '';
});

/** Every file of `src`, as the bundler reads it. */
const everything = import.meta.glob<string>('/src/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Defines every widget of the set as an element that draws nothing, once, as the public script would. */
const define = () => {
  widgets.forEach((row) => {
    if (!customElements.get(row.tag)) customElements.define(row.tag, class extends HTMLElement {});
  });
};

describe('DeckPage before the script of the widgets (G09, D260)', () => {
  it('has a box with the name of its tag in every slot, and the rest of the page a task later', async () => {
    const page = start();
    expect(page.querySelectorAll('deck-box[data-tag]')).toHaveLength(28);
    expect(page.querySelector('#list')).toBeNull();
    await settle();
    expect(page.querySelectorAll('deck-box')).toHaveLength(28);
    expect(page.querySelector('#list')).not.toBeNull();
    expect(page.querySelectorAll('.widget-reference')).toHaveLength(28);
  });

  it('builds nothing more for a page that was left', async () => {
    const page = start();
    page.remove();
    await settle();
    expect(page.querySelector('#list')).toBeNull();
    expect(page.querySelectorAll('.widget-reference')).toHaveLength(0);
  });

  it('keeps the notice button off until its widget is in the slot, and leaves a left page alone', async () => {
    const left = start();
    left.remove();
    const page = await pageOf();
    const notify = page.querySelector<HTMLButtonElement>('.deck-notify')!;
    expect(notify.disabled).toBe(true);
    define();
    await settle();
    expect(notify.disabled).toBe(false);
    expect(left.querySelectorAll('deck-box')).toHaveLength(28);
  });

  it('puts the widgets in their slots once they are defined', async () => {
    const page = await pageOf();
    define();
    await settle();
    expect(page.querySelectorAll('deck-box')).toHaveLength(0);
    expect(
      [...page.querySelectorAll('.deck-slot [data-tag]')].map((item) => item.localName),
    ).toEqual(widgets.map((row) => row.tag));
  });
});

describe('DeckPage (AC-07)', () => {
  beforeAll(define);

  it('builds a stage with one slot per widget in the order of the rows, a card or a tile', async () => {
    const page = await pageOf();
    const slots = [...page.querySelectorAll('.deck-slot')];
    expect(slots).toHaveLength(28);
    expect(slots.map((slot) => slot.querySelector('[data-tag]')?.getAttribute('data-tag'))).toEqual(
      widgets.map((row) => row.tag),
    );
    slots.forEach((slot) => {
      expect(slot.querySelector('.deck-grip')).not.toBeNull();
      expect(
        slot.querySelector('.deck-rise')?.lastElementChild?.matches('.deck-card, .deck-tile'),
      ).toBe(true);
    });
    expect(page.querySelectorAll('.deck-card')).toHaveLength(22);
    expect(page.querySelectorAll('.deck-tile-liquid')).toHaveLength(3);
    expect(page.querySelectorAll('.deck-tile-editorial')).toHaveLength(3);
    expect(page.querySelectorAll('h1')).toHaveLength(1);
    expect(page.querySelector('h1')?.textContent).toContain('Scroll through.');
  });

  it('fills the attributes of the gallery from the visit', async () => {
    const page = await pageOf();
    expect(page.querySelector('launch-countdown')?.getAttribute('to')).toBe('2027-05-29');
    expect(page.querySelector('qr-share')?.getAttribute('href')).toBe(address);
    expect(page.querySelector('uptime-bar')?.getAttribute('src')).toContain('githubstatus.com');
    expect(page.querySelector('audio-clip')?.getAttribute('src')).toBe(clip);
  });

  it('counts to the birthday of the next year once 29 May is over', () => {
    const row = widgets.find((widget) => widget.tag === 'launch-countdown')!;
    const at = (when: Date) =>
      galleryElement(row, { now: when.getTime(), address, clip }).getAttribute('to');
    expect(at(new Date(2027, 4, 29, 23, 0))).toBe('2027-05-29');
    expect(at(new Date(2027, 4, 30, 0, 0))).toBe('2028-05-29');
  });

  it('draws the glass of the board on the three liquid tiles (D252)', async () => {
    const page = await pageOf();
    expect(
      [...page.querySelectorAll('.deck-tile-liquid [clear]')].map((node) => node.localName),
    ).toEqual(['ask-dock', 'toast-stack', 'reader-controls']);
  });

  it('puts the sample article and the notice button on their tiles (E14)', async () => {
    const page = await pageOf();
    const article = page.querySelector('#deck-article')!;
    expect(article.nextElementSibling?.tagName).toBe('READER-CONTROLS');
    expect(article.textContent).toBe(messages.en.deck.tiles.article);
    const stack = page.querySelector('toast-stack')!;
    const notify = stack.nextElementSibling as HTMLButtonElement;
    expect(notify.textContent).toBe('Notify me');
    const before = (JSON.parse(stack.getAttribute('items')!) as unknown[]).length;
    notify.click();
    notify.click();
    const items = JSON.parse(stack.getAttribute('items')!) as { id: string }[];
    expect(items).toHaveLength(before + 2);
    expect(items.slice(0, 2).map((item) => item.id)).toEqual(['sample-2', 'sample-1']);
  });

  it('adds a notice to a stack that lost its items', async () => {
    const page = await pageOf();
    const stack = page.querySelector('toast-stack')!;
    stack.removeAttribute('items');
    (stack.nextElementSibling as HTMLButtonElement).click();
    expect(JSON.parse(stack.getAttribute('items')!)).toHaveLength(1);
  });

  it('names the grips and says where a card went and that it stands at the edge', async () => {
    // a stage without a width is a column, where the arrows move no card.
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1440);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(824);
    const page = await pageOf();
    const grip = page.querySelector<HTMLElement>('.deck-grip')!;
    const tag = widgets[0]!.tag;
    expect(grip.getAttribute('aria-label')).toBe(messages.en.deck.grip.replace('{tag}', tag));
    for (let step = 0; step < 200; step += 1) {
      grip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    }
    const said = vi.mocked(announce).mock.calls.map(([text]) => text);
    expect(said).toContain(
      messages.en.deck.moved.replace('{tag}', tag).replace('{direction}', 'right'),
    );
    expect(said).toContain(messages.en.deck.edge.replace('{tag}', tag));
  });

  it('writes a default that holds a quote between the other quotes', async () => {
    const [first, ...others] = widgets;
    const items = { name: first!.attributes[0]!.name, default: '["a"]' };
    const page = DeckPage({
      rows: [{ ...first!, attributes: [items] }, ...others],
      retired: retiredTags,
      copy: messages.en.deck,
      visit: { now, address, clip },
      longestAddress,
    });
    document.body.append(page);
    await settle();
    expect(page.querySelector('.widget-reference pre')!.textContent).toContain(
      `${items.name}='["a"]'`,
    );
  });

  it('lists every widget under its section with a link to its entry', async () => {
    const page = await pageOf();
    const list = page.querySelector('#list')!;
    expect(list.querySelectorAll('.deck-group')).toHaveLength(6);
    const links = [...list.querySelectorAll('li a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual(
      widgets.map((row) => `#${row.tag}`),
    );
    links.forEach((link) => {
      const tag = link.getAttribute('href')!.slice(1);
      expect(link.parentElement?.textContent).toContain(
        messages.en.deck.descriptions[tag]!.split('`')[0],
      );
    });
  });

  it('says once which widgets contact a service, and shows the two lines of a host page', async () => {
    const page = await pageOf();
    expect(page.querySelectorAll('.privacy')).toHaveLength(1);
    expect(
      [...page.querySelectorAll('.privacy li > code:first-child')].map((item) => item.textContent),
    ).toEqual(['<uptime-bar>', '<repo-pulse>', '<local-price>']);
    const code = page.querySelector('.embed pre')!.textContent!;
    expect(code).toContain('<price-toggle monthly="12"');
    expect(code).toContain('<cart-chip qty="2"');
    const names = [...code.matchAll(/<(price-toggle|cart-chip)([^>]*)>/g)];
    names.forEach(([, tag, rest]) => {
      const row = widgets.find((item) => item.tag === tag)!;
      [...rest!.matchAll(/ ([a-z-]+)=/g)].forEach(([, name]) => {
        expect(row.attributes.map((item) => item.name)).toContain(name);
      });
    });
  });

  it('gives every widget one entry with its anchor, sentence, tag and table, after the retired anchors', async () => {
    const page = await pageOf();
    const entries = [...page.querySelectorAll('.widget-reference')];
    expect(entries.map((entry) => entry.querySelector('h3')?.id)).toEqual(
      widgets.map((row) => row.tag),
    );
    entries.forEach((entry, index) => {
      const row = widgets[index]!;
      expect(entry.querySelector('pre')?.textContent).toContain(`<${row.tag}`);
      expect(entry.querySelectorAll('tbody tr')).toHaveLength(
        row.attributes.length + row.words.length + row.events.length + row.properties.length,
      );
      expect(entry.querySelector('.policy') !== null).toBe(row.origins.length > 0);
      row.former.forEach((id) => expect(entry.querySelector(`#${id}`)).not.toBeNull());
    });
    retiredTags.forEach((id) => {
      const anchor = page.querySelector(`#${id}`)!;
      expect(anchor.compareDocumentPosition(page.querySelector('#reference')!)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });
  });

  it('gives a word of one widget its own sentence in the table', async () => {
    const page = await pageOf();
    ['toast-stack', 'photo-stack', 'scroll-badge'].forEach((tag) => {
      const row = [...page.querySelector(`#${tag}`)!.parentElement!.querySelectorAll('tbody tr')];
      const label = row.find((item) => item.textContent?.includes('label'));
      expect(label?.textContent, tag).toContain('only assistive technology');
    });
  });

  it('keeps every id once', async () => {
    const page = await pageOf();
    const ids = [...page.querySelectorAll('[id]')].map((item) => item.id);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  });

  it.each(['en', 'ru'] as const)(
    'says the sample, the tone, the longest address, the storage and the basis in %s (AC-04, AC-05)',
    async (locale) => {
      const page = await pageOf(locale);
      const entry = (tag: string) => page.querySelector(`#${tag}`)!.parentElement!.textContent!;
      const facts: Record<string, Record<'en' | 'ru', readonly string[]>> = {
        'repo-pulse': { en: ['SAMPLE'], ru: ['образец'] },
        'slot-picker': { en: ['are a sample'], ru: ['выдуманное'] },
        'poll-card': { en: ['are a sample'], ru: ['выдуманные'] },
        'whats-new': { en: ['are a sample'], ru: ['выдуманные'] },
        'launch-countdown': { en: ['says "sample"'], ru: ['пишет "sample"'] },
        'big-stat': { en: ['is a sample'], ru: ['выдуманное'] },
        'toast-stack': {
          en: ['are a sample', 'tone="light"'],
          ru: ['выдуманные', 'tone="light"'],
        },
        'reader-controls': { en: ['is a sample', '`tone`'], ru: ['образец', 'tone'] },
        'ask-dock': {
          en: ['searches nothing', 'tone="light"'],
          ru: ['ничего не ищет', 'tone="light"'],
        },
        'qr-share': {
          en: ['dark modules', 'jsqr', String(longestAddress)],
          ru: ['тёмные модули', 'jsqr', String(longestAddress)],
        },
        'consent-card': { en: ['stores nothing'], ru: ['ничего не сохраняет'] },
        'local-price': { en: ['language of the browser'], ru: ['языка браузера'] },
        'testimonial-card': { en: ['five sample stars'], ru: ['пять звёзд'] },
        'audio-clip': { en: ['media-src'], ru: ['media-src'] },
        'price-toggle': { en: ['placeholders'], ru: ['заглушки'] },
        'waitlist-card': { en: ['[N]'], ru: ['[N]'] },
        'before-after': { en: ['before', 'after'], ru: ['before', 'after'] },
        'photo-stack': { en: ['photo'], ru: ['photo'] },
      };
      expect(Object.keys(messages[locale].deck.notes).sort()).toEqual(Object.keys(facts).sort());
      Object.entries(facts).forEach(([tag, words]) => {
        const note = messages[locale].deck.notes[tag]!.replace('{n}', String(longestAddress));
        words[locale].forEach((word) => expect(note, tag).toContain(word));
        expect(entry(tag), tag).toContain(note.split('`')[0]!);
      });
      expect(entry('qr-share')).not.toContain('{n}');
      expect(entry('uptime-bar')).toContain('<uptime-bar days="90"></uptime-bar>');
    },
  );

  it('builds the page in Russian with the same parts', async () => {
    const page = await pageOf('ru');
    expect(page.querySelectorAll('.widget-reference')).toHaveLength(28);
    expect(page.querySelector('#list h2')?.textContent).toBe(messages.ru.deck.listTitle);
  });
});

describe('anchorTarget', () => {
  const target = (hash: string) => anchorTarget(hash, widgets, retiredTags);

  it('knows the list, the twenty-eight entries and the twenty-seven old anchors', () => {
    expect(target('#list')).toBe('list');
    widgets.forEach((row) => expect(target(`#${row.tag}`)).toBe(row.tag));
    const successors = widgets.flatMap((row) => row.former.map((id) => [id, row.tag]));
    successors.forEach(([id, tag]) => expect(target(`#${id}`)).toBe(tag));
    retiredTags.forEach((id) => expect(target(id)).toBe('reference'));
    expect(successors.length + retiredTags.length).toBe(27);
    expect(target('#nothing')).toBeUndefined();
  });
});

describe('the builder reads nothing of its own (AC-07)', () => {
  it('imports neither the registry nor a route, and only the route of the gallery calls it, and the fan of the home page borrows how it makes a widget', () => {
    const source = everything['/src/ui/deckPage.ts']!;
    expect(source).not.toMatch(/import (?!type)[^;]*content\/widgets/);
    expect(source).not.toMatch(/@site\/(pages|app|routes)/);
    const callers = Object.entries(everything).filter(
      ([path, code]) => path !== '/src/ui/deckPage.ts' && code.includes('ui/deckPage'),
    );
    expect(callers.map(([path]) => path)).toEqual(['/src/pages/widgets.ts', '/src/ui/showcase.ts']);
  });
});
