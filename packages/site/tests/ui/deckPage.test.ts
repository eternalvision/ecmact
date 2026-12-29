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
  window.history.replaceState(null, '', '/');
});

/** Presses the button of the list, or of the reference of one widget. */
const show = (page: HTMLElement, tag?: string) => {
  const selector =
    tag === undefined ? '.deck-all' : `.deck-slot:has([data-tag="${tag}"]) .deck-info`;
  page.querySelector<HTMLButtonElement>(selector)!.click();
  return page.querySelector<HTMLElement>('.deck-under')!;
};

/** Opens the reference of every widget in turn and reads something of each. */
const each = <Value>(page: HTMLElement, read: (entry: HTMLElement, index: number) => Value) =>
  widgets.map((row, index) =>
    read(show(page, row.tag).querySelector<HTMLElement>('.widget-reference')!, index),
  );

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
  it('has a box with the name of its tag in every slot, and builds no reference before it is asked', async () => {
    const page = start();
    expect(page.querySelectorAll('deck-box[data-tag]')).toHaveLength(28);
    await settle();
    expect(page.querySelectorAll('deck-box')).toHaveLength(28);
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
      expect(slot.querySelector('.deck-rise')?.children[1]?.matches('.deck-card, .deck-tile')).toBe(
        true,
      );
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
    show(page, first!.tag);
    expect(page.querySelector('.widget-reference pre')!.textContent).toContain(
      `${items.name}='["a"]'`,
    );
  });

  it('lists every widget under its section with a link to its entry', async () => {
    const page = await pageOf();
    const list = show(page).querySelector('#list')!;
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
    show(page);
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

  it('gives every widget its own entry with its anchors, sentence, tag and table', async () => {
    const page = await pageOf();
    each(page, (entry, index) => {
      const row = widgets[index]!;
      expect(entry.querySelector('h3')?.id).toBe(row.tag);
      expect(page.querySelectorAll('.widget-reference')).toHaveLength(1);
      expect(entry.querySelector('pre')?.textContent).toContain(`<${row.tag}`);
      expect(entry.querySelectorAll('tbody tr')).toHaveLength(
        row.attributes.length + row.words.length + row.events.length + row.properties.length,
      );
      expect(entry.querySelector('.policy') !== null).toBe(row.origins.length > 0);
      row.former.forEach((id) => expect(entry.querySelector(`#${id}`)).not.toBeNull());
    });
    const sheet = show(page);
    retiredTags.forEach((id) => {
      const anchor = sheet.querySelector(`#${id}`)!;
      expect(anchor.compareDocumentPosition(sheet.querySelector('#reference')!)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });
  });

  it('gives a word of one widget its own sentence in the table', async () => {
    const page = await pageOf();
    ['toast-stack', 'photo-stack', 'scroll-badge'].forEach((tag) => {
      const row = [...show(page, tag).querySelectorAll('tbody tr')];
      const label = row.find((item) => item.textContent?.includes('label'));
      expect(label?.textContent, tag).toContain('only assistive technology');
    });
  });

  it('keeps every id once', async () => {
    const page = await pageOf();
    show(page);
    const ids = [...page.querySelectorAll('[id]')].map((item) => item.id);
    expect(ids.filter((id, index) => ids.indexOf(id) !== index)).toEqual([]);
  });

  it.each(['en', 'ru'] as const)(
    'says the sample, the tone, the longest address, the storage and the basis in %s (AC-04, AC-05)',
    async (locale) => {
      const page = await pageOf(locale);
      const entry = (tag: string) => show(page, tag).textContent!;
      const facts: Record<string, Record<'en' | 'ru', readonly string[]>> = {
        'repo-pulse': { en: ['SAMPLE'], ru: ['образец'] },
        'slot-picker': { en: ['are a sample'], ru: ['выдуманное'] },
        'poll-card': { en: ['are a sample'], ru: ['выдуманные'] },
        'whats-new': { en: ['are a sample'], ru: ['выдуманные'] },
        'launch-countdown': { en: ['29 May'], ru: ['29 мая'] },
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
    expect(show(page).querySelector('#list h2')?.textContent).toBe(messages.ru.deck.listTitle);
    expect(show(page, 'uptime-bar').querySelectorAll('.widget-reference')).toHaveLength(1);
  });
});

describe('the dialog of the reference (D269)', () => {
  const dialogOf = (page: HTMLElement) => page.querySelector<HTMLDialogElement>('.deck-dialog')!;

  it('opens at what the hash of the address names, once the page is in the document', async () => {
    const page = DeckPage(
      {
        rows: widgets,
        retired: retiredTags,
        copy: messages.en.deck,
        visit: { now, address, clip },
        longestAddress,
      },
      '#now-playing',
    );
    document.body.append(page);
    await settle();
    expect(dialogOf(page).open).toBe(true);
    expect(page.querySelector('.widget-reference h3')?.id).toBe('audio-clip');
    expect(window.location.hash).toBe('#audio-clip');
  });

  it('stays closed for a page that was left before it opened', async () => {
    const page = DeckPage(
      {
        rows: widgets,
        retired: retiredTags,
        copy: messages.en.deck,
        visit: { now, address, clip },
        longestAddress,
      },
      '#list',
    );
    await settle();
    expect(dialogOf(page).open).toBe(false);
  });

  it('keeps the address at what it shows and takes it out when it closes', async () => {
    const page = await pageOf();
    show(page, 'uptime-bar');
    expect(window.location.hash).toBe('#uptime-bar');
    page.querySelector<HTMLButtonElement>('.deck-close')!.click();
    await settle();
    expect(dialogOf(page).open).toBe(false);
    expect(window.location.hash).toBe('');
  });

  it('closes by a press on the backdrop and keeps open at a press inside', async () => {
    const page = await pageOf();
    const sheet = show(page);
    sheet.click();
    expect(dialogOf(page).open).toBe(true);
    dialogOf(page).click();
    expect(dialogOf(page).open).toBe(false);
  });

  it('goes from the list to the entry of a widget by its link', async () => {
    const page = await pageOf();
    const sheet = show(page);
    sheet.querySelector<HTMLAnchorElement>('a[href="#cart-chip"]')!.click();
    expect(sheet.querySelector('.widget-reference h3')?.id).toBe('cart-chip');
    expect(sheet.querySelector('#list')).toBeNull();
    expect(window.location.hash).toBe('#cart-chip');
  });

  it('opens at an anchor that the address gets while the page is open, and not after it was left', async () => {
    const page = await pageOf();
    /** Changes the address as typing into it does. */
    const go = (hash: string) => {
      window.history.replaceState(null, '', hash);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    };
    go('#nothing-of-this');
    expect(dialogOf(page).open).toBe(false);
    go('#now-playing');
    expect(dialogOf(page).open).toBe(true);
    expect(page.querySelector('.widget-reference h3')?.id).toBe('audio-clip');
    expect(window.location.hash).toBe('#audio-clip');
    go(window.location.pathname);
    await settle();
    expect(dialogOf(page).open).toBe(false);
    page.remove();
    go('#list');
    expect(dialogOf(page).open).toBe(false);
  });

  it('opens and closes in a browser without modal dialogs', async () => {
    const page = await pageOf();
    const root = dialogOf(page);
    Object.defineProperty(root, 'showModal', { value: undefined });
    Object.defineProperty(root, 'close', { value: undefined });
    show(page, 'uptime-bar');
    expect(root.hasAttribute('open')).toBe(true);
    page.querySelector<HTMLButtonElement>('.deck-close')!.click();
    expect(root.hasAttribute('open')).toBe(false);
    expect(window.location.hash).toBe('');
  });
});

describe('anchorTarget', () => {
  const target = (hash: string) => anchorTarget(hash, widgets, retiredTags);

  it('knows the list, the twenty-eight entries and the twenty-seven old anchors', () => {
    expect(target('#list')).toBe('list');
    // the head of the reference stands under the list in the dialog, so its anchor opens the dialog too (D271).
    expect(target('#reference')).toBe('reference');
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
