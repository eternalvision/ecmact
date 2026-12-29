import { afterEach, describe, expect, it, vi } from 'vitest';
import { docs, groups } from '@site/content/docs/index';
import { disposeRouters, makeRouter, resetLocale, useLocale } from '@tests/helpers';
import { foldKey } from '@site/ui/foldCard';
import { matchesTopic, searchable, Sidebar, topicsWide } from '@site/ui/sidebar';
import { createRouter, mount } from 'ecmact';

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
  disposeRouters();
  document.body.replaceChildren();
});

describe('Sidebar', () => {
  it('lists every page under its group', () => {
    const sidebar = Sidebar(makeRouter('/docs/routing'));
    document.body.append(sidebar);
    expect([...sidebar.querySelectorAll('.sidebar-title')].map((h) => h.textContent)).toEqual(
      groups,
    );
    expect(sidebar.querySelectorAll('.sidebar-group li > a')).toHaveLength(docs.length);
    expect(sidebar.querySelectorAll('.sidebar-group > ul')).toHaveLength(groups.length);
    expect(sidebar.localName).toBe('nav');
  });

  it('marks the page that is open', () => {
    const sidebar = Sidebar(makeRouter('/docs/routing'));
    document.body.append(sidebar);
    const current = sidebar.querySelector('a[aria-current="page"]');
    expect(current?.textContent).toBe('Routing');
    expect(sidebar.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
  });

  it('links every page by its address', () => {
    const sidebar = Sidebar(makeRouter('/docs/routing'));
    document.body.append(sidebar);
    const hrefs = [...sidebar.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(docs.map((page) => `/docs/${page.slug}`));
  });
});

/**
 * Replaces matchMedia with one whose answer the test controls.
 *
 * @param matches - Whether the screen is wide.
 * @returns A function that changes the answer and tells the listeners.
 */
const stubWidth = (matches: boolean) => {
  const listeners = new Set<() => void>();
  const query = {
    matches,
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  };
  vi.stubGlobal('matchMedia', (text: string) => {
    if (text !== topicsWide) throw new Error(`unexpected query ${text}`);
    return query;
  });
  return {
    set: (value: boolean) => {
      query.matches = value;
      [...listeners].forEach((listener) => listener());
    },
  };
};

/**
 * Puts the navigation in the page.
 *
 * @param path - The address.
 * @returns The navigation and its parts.
 */
const show = (path = '/docs/routing') => {
  const sidebar = Sidebar(makeRouter(path));
  document.body.append(sidebar);
  const head = sidebar.querySelector<HTMLButtonElement>('.fold-head')!;
  return {
    sidebar,
    head,
    open: () => head.getAttribute('aria-expanded'),
    search: sidebar.querySelector<HTMLInputElement>('.sidebar-search')!,
  };
};

/**
 * Types in the search field.
 *
 * @param search - The field.
 * @param value - The words.
 */
const type = (search: HTMLInputElement, value: string) => {
  search.value = value;
  search.dispatchEvent(new Event('input'));
};

/**
 * Lists the titles of the topics that are shown.
 *
 * @param sidebar - The navigation.
 * @returns The titles.
 */
const shown = (sidebar: Element) =>
  [
    ...sidebar.querySelectorAll<HTMLElement>(
      '.sidebar-group:not([hidden]) ul:not([hidden]) li:not([hidden]) > a',
    ),
  ].map((a) => a.textContent);

describe('the groups of the topics', () => {
  const title = (sidebar: Element, group: string) =>
    [...sidebar.querySelectorAll<HTMLButtonElement>('button.sidebar-title')].find(
      (button) => button.textContent === group,
    )!;

  it('open the group of the current page only, and unfold and fold from their titles', () => {
    const { sidebar } = show('/docs/routing');
    const states = () =>
      [...sidebar.querySelectorAll('.sidebar-title')].map((b) => b.getAttribute('aria-expanded'));
    expect(states()).toEqual(groups.map((group) => String(group === 'Application')));
    const start = title(sidebar, 'Start');
    const list = document.getElementById(start.getAttribute('aria-controls')!)!;
    expect(list.hidden).toBe(true);
    start.click();
    expect(start.getAttribute('aria-expanded')).toBe('true');
    expect(list.hidden).toBe(false);
    start.click();
    expect(list.hidden).toBe(true);
  });

  it('show the matches of a search also in a folded group, and fold again after it', () => {
    const { sidebar, search } = show('/docs/routing');
    type(search, 'getting');
    expect(shown(sidebar)).toContain('Getting started');
    expect(title(sidebar, 'Start').getAttribute('aria-expanded')).toBe('true');
    type(search, '');
    expect(title(sidebar, 'Start').getAttribute('aria-expanded')).toBe('false');
  });
});

describe('the groups the reader opened', () => {
  const expanded = (sidebar: Element, group: string) =>
    [...sidebar.querySelectorAll<HTMLButtonElement>('button.sidebar-title')]
      .find((button) => button.textContent === group)!
      .getAttribute('aria-expanded');
  const press = (sidebar: Element, group: string) =>
    [...sidebar.querySelectorAll<HTMLButtonElement>('button.sidebar-title')]
      .find((button) => button.textContent === group)!
      .click();

  it('stay open on the next topic, until they are folded', () => {
    const first = show('/docs/routing').sidebar;
    press(first, 'Start');
    const next = show('/docs/signals').sidebar;
    expect(expanded(next, 'Start')).toBe('true');
    expect(expanded(next, 'Application')).toBe('false');
    press(next, 'Start');
    expect(expanded(show('/docs/routing').sidebar, 'Start')).toBe('false');
  });

  it('are not changed by a press on a title during a search', () => {
    const { sidebar, search } = show('/docs/routing');
    type(search, 'getting');
    press(sidebar, 'Start');
    press(sidebar, 'Application');
    type(search, '');
    expect(expanded(sidebar, 'Start')).toBe('false');
    expect(expanded(sidebar, 'Application')).toBe('true');
  });

  it('still unfold where the storage cannot be reached', () => {
    const denied = () => {
      throw new Error('denied');
    };
    vi.stubGlobal('sessionStorage', {
      getItem: denied,
      setItem: denied,
      removeItem: denied,
      clear: () => {},
    });
    const { sidebar } = show('/docs/routing');
    press(sidebar, 'Start');
    expect(expanded(sidebar, 'Start')).toBe('true');
  });

  it('include the group of the current page behind a trailing slash', () => {
    const { sidebar } = show('/docs/routing/');
    expect(expanded(sidebar, 'Application')).toBe('true');
    expect(sidebar.querySelector('.fold-note')?.textContent).toBe('Routing');
    const current = sidebar.querySelectorAll('a[aria-current="page"]');
    expect([...current].map((a) => a.textContent)).toEqual(['Routing']);
  });
});

describe('the card of the topics', () => {
  it('is folded below 861 px, names the current page on its button and hides its content', () => {
    stubWidth(false);
    const { sidebar, head, open } = show();
    expect(open()).toBe('false');
    expect(head.querySelector('.fold-title')?.textContent).toBe('Topics');
    expect(head.querySelector('.fold-note')?.textContent).toBe('Routing');
    expect(sidebar.querySelector<HTMLElement>('.fold-body')!.hidden).toBe(true);
    expect(head.getAttribute('aria-controls')).toBe(sidebar.querySelector('.fold-body')!.id);
  });

  it('is open on a wide screen, and follows the width when it changes', () => {
    const width = stubWidth(true);
    const { open } = show();
    expect(open()).toBe('true');
    width.set(false);
    expect(open()).toBe('false');
  });

  it('folds again after a topic is followed on a narrow screen, and not on a wide one', () => {
    stubWidth(false);
    const narrow = show();
    narrow.head.click();
    narrow.sidebar.querySelector<HTMLElement>('.sidebar-title')!.click();
    expect(narrow.open()).toBe('true');
    narrow.sidebar.querySelector<HTMLAnchorElement>('a[href="/docs/forms"]')!.click();
    expect(narrow.open()).toBe('false');
    sessionStorage.clear();
    document.body.replaceChildren();
    stubWidth(true);
    const wide = show();
    wide.sidebar.querySelector<HTMLAnchorElement>('a[href="/docs/forms"]')!.click();
    expect(wide.open()).toBe('true');
  });
});

describe('following a topic on a narrow screen', () => {
  it('shows the next page with the topics folded and keeps no choice of the visitor', async () => {
    stubWidth(false);
    const router = createRouter({
      routes: [{ path: '/docs/:slug', view: () => Sidebar(router) }],
    });
    window.history.replaceState(null, '', '/docs/signals');
    router.navigate('/docs/signals');
    mount(document.body, router.outlet());
    const head = () => document.querySelector<HTMLButtonElement>('.sidebar .fold-head')!;
    head().click();
    const before = head();
    document.querySelector<HTMLAnchorElement>('.sidebar a[href="/docs/forms"]')!.click();
    expect(head()).not.toBe(before);
    expect(head().getAttribute('aria-expanded')).toBe('false');
    expect(sessionStorage.getItem(foldKey('topics'))).toBeNull();
    router.dispose();
  });
});

describe('the search of the topics', () => {
  it('keeps the topics whose title holds the words and hides the groups left empty', () => {
    const { sidebar, search } = show();
    expect(search.getAttribute('aria-label')).toBe('Search the topics');
    type(search, '  ROUT ');
    expect(shown(sidebar)).toContain('Routing');
    expect(shown(sidebar).length).toBeLessThan(docs.length);
    expect(sidebar.querySelectorAll('.sidebar-group[hidden]').length).toBeGreaterThan(0);
  });

  it('finds a topic by a heading of the page', () => {
    const page = docs.find((entry) => entry.slug === 'signals')!;
    const heading = page.blocks.find((block) => block.type === 'h2')!;
    expect(matchesTopic(page, searchable((heading as { text: string }).text))).toBe(true);
    expect(matchesTopic(page, 'no such words')).toBe(false);
  });

  it('says when nothing is left, and Escape clears the field', () => {
    const { sidebar, search } = show();
    const none = sidebar.querySelector('.sidebar-none')!;
    expect(none.getAttribute('role')).toBe('status');
    type(search, 'zzzz');
    expect(shown(sidebar)).toEqual([]);
    expect(none.textContent).toBe('No topic matches');
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(search.value).toBe('zzzz');
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(search.value).toBe('');
    expect(shown(sidebar)).toEqual(
      docs.filter((page) => page.group === 'Application').map((page) => page.title),
    );
    expect(none.textContent).toBe('');
  });

  it('searches in Russian, with ё and е alike', async () => {
    await useLocale('ru');
    const { sidebar, search } = show();
    type(search, 'роутинг');
    expect(shown(sidebar)).toContain('Роутинг');
    expect(searchable('Ещё **раз** `x`')).toBe('еще раз x');
    await resetLocale();
  });
});

describe('Sidebar in Russian', () => {
  it('has the groups, the pages and the card in Russian', async () => {
    await useLocale('ru');
    const { sidebar, search } = show();
    expect([...sidebar.querySelectorAll('.sidebar-title')].map((h) => h.textContent)).toEqual([
      'Начало',
      'Основы',
      'Приложение',
      'Поставка',
      'Справочник',
    ]);
    expect(sidebar.querySelector('a[aria-current="page"]')?.textContent).toBe('Роутинг');
    expect(sidebar.querySelector('.fold-title')?.textContent).toBe('Темы');
    expect(search.getAttribute('placeholder')).toBe('Поиск по темам');
    await resetLocale();
  });
});
