import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mount } from 'ecmact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { docs, docsFor, findDoc } from '@site/content/docs/index';
import { findDemo } from '@site/demos/index';
import { docsPage } from '@site/pages/docs';
import { startDocsCast } from '@site/lib/docsCast';
import { disposeRouters, makeRouter, resetLocale, useLocale } from '@tests/helpers';
import { baseline } from '@tests/pages/docAnchors';
import { topicsWide } from '@site/ui/sidebar';
import { sectionsWide } from '@site/ui/toc';

vi.mock('@site/lib/docsCast', () => ({
  startDocsCast: vi.fn(() => ({ refresh: () => {}, stop: () => {} })),
}));

afterEach(() => {
  vi.mocked(startDocsCast).mockReset();
  vi.useRealTimers();
  disposeRouters();
  document.body.replaceChildren();
});

const open = (slug: string) => {
  const router = makeRouter(`/docs/${slug}`);
  const page = docsPage(router, findDoc(slug)!);
  mount(document.body, page);
  return { page, router };
};

describe('docsPage', () => {
  it('shows the sidebar, the article and the table of contents', () => {
    const { page } = open('routing');
    expect(page.querySelector('.sidebar')).not.toBeNull();
    expect(page.querySelector('article h1')?.textContent).toBe('Routing');
    expect(page.querySelector('.eyebrow')?.textContent).toBe('Application');
    expect(page.querySelector('.lead')?.textContent).toContain('History API');
    expect(page.querySelector('.toc')).not.toBeNull();
  });

  it('is the main region, with skip links that lead into the article and to its sections', () => {
    const { page } = open('routing');
    expect(page.localName).toBe('main');
    const links = [...page.querySelectorAll<HTMLAnchorElement>('.skip-link')];
    expect(links.map((link) => link.textContent)).toEqual([
      'Skip to the article',
      'Skip to the sections of this page',
    ]);
    const [article, sections] = links.map((link) =>
      page.querySelector(link.getAttribute('href') as string),
    );
    expect(article).toBe(page.querySelector('article h1'));
    expect(sections).toBe(page.querySelector('.toc-title'));
    expect(page.firstElementChild?.className).toBe('skip-links');
  });

  it('hands the focus to the article after a topic or the next page opens', async () => {
    const { page, router } = open('routing');
    page.querySelector<HTMLAnchorElement>('.sidebar a[href="/docs/forms"]')!.click();
    await vi.waitFor(() => expect(document.activeElement).toBe(page.querySelector('article h1')));
    expect(router.location.value.path).toBe('/docs/forms');
    (document.activeElement as HTMLElement).blur();
    page.querySelector<HTMLAnchorElement>('.pager-link.next')!.click();
    await vi.waitFor(() => expect(document.activeElement).toBe(page.querySelector('article h1')));
    expect(router.location.value.path).toBe('/docs/state');
  });

  it('leaves the focus alone for a click the router did not handle', async () => {
    vi.useFakeTimers();
    const { page } = open('getting-started');
    page
      .querySelector<HTMLAnchorElement>('.sidebar a[href="/docs/forms"]')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
    page.querySelector('.sidebar-title')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    page.dispatchEvent(new MouseEvent('click'));
    vi.runAllTimers();
    expect(document.activeElement).toBe(document.body);
    vi.useRealTimers();
  });

  it('focuses the title after an in-article link opens another page, and goes to the top at once', async () => {
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const { page } = open('getting-started');
    page.querySelector<HTMLAnchorElement>('article a[data-internal="/docs/components"]')!.click();
    await vi.waitFor(() => expect(document.activeElement).toBe(page.querySelector('article h1')));
    expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
    scroll.mockRestore();
  });

  it('links to the page before and after, and to the source', () => {
    const { page } = open('routing');
    const pager = [...page.querySelectorAll('.pager a')].map((a) => a.textContent);
    expect(pager).toEqual(['← Forms', 'State management →']);
    expect(page.querySelector('.edit a')?.getAttribute('href')).toContain('docs/routing.ts');
  });

  it('has only one link at the ends', () => {
    expect(open(docs[0]!.slug).page.querySelectorAll('.pager a')).toHaveLength(1);
    document.body.replaceChildren();
    expect(open(docs.at(-1)!.slug).page.querySelectorAll('.pager a')).toHaveLength(1);
  });

  it('follows links inside the article without a reload', async () => {
    const { page, router } = open('getting-started');
    const link = page.querySelector<HTMLAnchorElement>(
      'article a[data-internal="/docs/components"]',
    )!;
    link.click();
    expect(router.location.value.path).toBe('/docs/components');
  });

  it('leaves out the table of contents for a page with a single heading', () => {
    const router = makeRouter('/docs/x');
    const page = docsPage(router, {
      slug: 'x',
      title: 'X',
      summary: 's',
      group: 'Start',
      blocks: [],
    });
    mount(document.body, page);
    expect(page.querySelector('.toc')).toBeNull();
    expect([...page.querySelectorAll('.skip-link')].map((link) => link.textContent)).toEqual([
      'Skip to the article',
    ]);
  });
});

describe('docsPage in Russian', () => {
  it('shows the page, the group and the links in Russian', async () => {
    await useLocale('ru');
    const router = makeRouter('/docs/routing');
    const page = docsPage(router, findDoc('routing', 'ru')!);
    mount(document.body, page);
    expect(page.querySelector('article h1')?.textContent).toBe('Роутинг');
    expect(page.querySelector('.eyebrow')?.textContent).toBe('Приложение');
    expect([...page.querySelectorAll('.pager a')].map((a) => a.textContent)).toEqual([
      '← Формы',
      'Управление состоянием →',
    ]);
    expect(page.querySelector('.edit a')?.textContent).toBe('Править эту страницу на GitHub');
    expect(page.querySelector('.toc .toc-title')?.textContent).toBe('На этой странице');
    expect([...page.querySelectorAll('.skip-link')].map((link) => link.textContent)).toEqual([
      'Перейти к статье',
      'Перейти к разделам страницы',
    ]);
    await resetLocale();
  });
});

const locales = ['en', 'ru'] as const;

describe.each(locales)('the addresses of the pages in %s', (locale) => {
  const slugs = Object.keys(baseline[locale]);

  afterEach(async () => {
    await resetLocale();
  });

  it('are the 19 pages of the baseline, in the order of the guide', () => {
    expect(docsFor(locale).map((page) => page.slug)).toEqual(slugs);
    expect(slugs).toHaveLength(19);
  });

  it.each(slugs)('%s keeps its heading ids, its demos and its sidebar link', async (slug) => {
    await useLocale(locale);
    const router = makeRouter(`/docs/${slug}`);
    const page = docsPage(router, findDoc(slug, locale)!);
    mount(document.body, page);
    const expected = baseline[locale][slug]!;
    const ids = [...page.querySelectorAll('article > h2, article > h3')].map(
      (heading) => heading.id,
    );
    const headings = [...page.querySelectorAll('article > h2, article > h3')];
    expect(ids.length).toBeGreaterThanOrEqual(expected.ids.length);
    expected.ids.forEach((id, index) => {
      expect(page.querySelector(`#${id}`)?.closest('h2, h3'), `${slug}#${id}`).toBe(
        headings[index],
      );
    });
    expect(
      [...page.querySelectorAll('.toc a')].map((link) => link.getAttribute('href')?.slice(1)),
    ).toEqual(ids.length > 1 ? ids : []);
    ids.forEach((id) => expect(page.querySelector(`#${id}`)?.localName).toMatch(/^h[23]$/));
    expect(
      [...page.querySelectorAll('article .demo .code-title')].map((title) =>
        title.textContent?.replace(/\.ts$/, ''),
      ),
    ).toEqual(expected.demos.map((id) => findDemo(id)?.id));
    expect(page.querySelector('.sidebar a[aria-current="page"]')?.getAttribute('href')).toBe(
      `/docs/${slug}`,
    );
  });
});

describe('the guide http', () => {
  it.each(['en', 'ru'] as const)('runs the telephone exchange in %s', async (locale) => {
    await useLocale(locale);
    const { page } = open('http');
    expect(page.querySelector('article .demo h3')?.textContent).toBe(
      locale === 'en' ? 'Telephone exchange' : 'Телефонная станция',
    );
    expect(page.querySelector('article .demo em-switchboard')).not.toBeNull();
    await resetLocale();
  });
});

describe('the addresses of the English headings in Russian', () => {
  afterEach(async () => {
    await resetLocale();
  });

  it.each(Object.keys(baseline.en))('%s answers to every English id', async (slug) => {
    await useLocale('ru');
    const router = makeRouter(`/docs/${slug}`);
    const page = docsPage(router, findDoc(slug, 'ru')!);
    mount(document.body, page);
    baseline.en[slug]!.ids.forEach((id) => {
      expect(page.querySelector(`#${id}`), `${slug}#${id}`).not.toBeNull();
    });
  });

  it('lands an English id on the same section, also for a repeated heading', async () => {
    await useLocale('ru');
    const page = docsPage(makeRouter('/docs/components'), findDoc('components', 'ru')!);
    mount(document.body, page);
    const russian = [...page.querySelectorAll('article > h2, article > h3')];
    baseline.en.components!.ids.forEach((id, index) => {
      expect(page.querySelector(`#${id}`)?.closest('h2, h3')).toBe(russian[index]);
    });
  });
});

describe('the addresses of the Russian headings in English', () => {
  it.each(Object.keys(baseline.ru))('%s answers to every Russian id', (slug) => {
    const page = docsPage(makeRouter(`/docs/${slug}`), findDoc(slug)!);
    mount(document.body, page);
    baseline.ru[slug]!.ids.forEach((id) => {
      expect(page.querySelector(`#${id}`), `${slug}#${id}`).not.toBeNull();
    });
  });

  it('lands #section-2 on the second section of the English page', () => {
    const page = docsPage(makeRouter('/docs/getting-started'), findDoc('getting-started')!);
    mount(document.body, page);
    const english = [...page.querySelectorAll('article > h2')];
    expect(page.querySelector('#section-2')?.closest('h2')).toBe(english[1]);
  });
});

describe('the skip link to the sections', () => {
  it('opens the closed list of sections, so the next Tab reaches its links', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const { page } = open('routing');
    const box = page.querySelector<HTMLDetailsElement>('.toc-box')!;
    expect(box.open).toBe(false);
    page.querySelector<HTMLElement>('#docs-toc')!.focus();
    expect(box.open).toBe(true);
    vi.unstubAllGlobals();
  });
});

describe('the layout of a guide (G01 to G05, G09)', () => {
  const root = resolve(import.meta.dirname, '../..');
  const sheet = readFileSync(
    resolve(import.meta.dirname, '../../src/styles/site.css'),
    'utf8',
  ).replace(/\/\*[\s\S]*?\*\//g, '');
  /**
   * Reads the declarations of the first rule with this exact selector.
   *
   * @param selector - The selector.
   * @returns The text between the braces.
   */
  const rule = (selector: string) =>
    sheet.match(
      new RegExp(`(?:^|\\n)${selector.replace(/[\\^$.*+?()[\]{}|>]/g, '\\$&')} \\{([^}]*)\\}`),
    )?.[1] ?? '';

  it('has three columns of 15rem, 43rem and 13rem with a 40px gap (G01)', () => {
    const docs = rule('.docs');
    expect(docs).toContain('grid-template-columns: 15rem minmax(0, 43rem) 13rem');
    expect(docs).toContain('gap: 40px');
  });

  it('marks the current topic with a tint and a 2px bar, and a section with a bronze line (G02, G03)', () => {
    const topic = rule(".sidebar a[aria-current='page']");
    expect(topic).toContain('color-mix(in srgb, var(--bronze) 16%, transparent)');
    expect(topic).toContain('inset 2px 0 0 var(--bronze)');
    expect(rule(".toc a[aria-current='location']")).toContain('border-left-color: var(--bronze)');
  });

  it('sets the type of G04', () => {
    expect(rule('.prose > h1')).toContain('font-size: 2.4rem');
    expect(rule('.prose .lead')).toContain('font-size: 1.15rem');
    expect(rule('.prose .lead')).toContain('color: var(--muted)');
    expect(rule('.prose > h2')).toContain('font-size: 1.35rem');
    expect(rule('.prose')).toContain('font-size: 1rem');
    expect(rule('.prose')).toContain('line-height: 1.6');
    expect(rule('code')).toContain('background: var(--panel-2)');
  });

  it('moves the sections at 1099px and folds the topics at 860px (G05)', () => {
    expect(sheet).toMatch(
      /@media \(max-width: 1099px\) \{\s*\.docs \{\s*grid-template-columns: 13rem/,
    );
    expect(sheet).toMatch(
      /@media \(max-width: 860px\) \{\s*\.docs \{\s*grid-template-columns: minmax\(0, 1fr\)/,
    );
  });

  it('uses in the script the exact complement of the breakpoints of the stylesheet', () => {
    expect(topicsWide).toBe('(width > 860px)');
    expect(sectionsWide).toBe('(width > 1099px)');
    expect(sheet).toContain('@media (max-width: 860px) {\n  .docs {');
    expect(sheet).toContain('@media (max-width: 1099px) {\n  .docs {');
  });

  it('leaves the sections after the article in the layout, as they are in the page (G05)', () => {
    const narrow = sheet.slice(
      sheet.indexOf('@media (max-width: 1099px)'),
      sheet.indexOf('@media (max-width: 860px) {\n  .docs'),
    );
    expect(narrow).not.toMatch(/\.toc \{[^}]*grid-row/);
    expect(narrow).not.toMatch(/\.docs > article \{[^}]*grid-row/);
    expect(sheet).toContain('.toc {\n  font-size: 0.8125rem;');
  });

  it('paints callouts in patina and bronze (G09)', () => {
    expect(rule('.callout')).toContain('var(--patina)');
    expect(rule('.callout-warning')).toContain('var(--bronze)');
    expect(rule('.callout-warning strong')).toContain('var(--bronze)');
  });

  it('is a calm view: only the table of contents watches the scroll, and no guide file animates (M06)', () => {
    ['src/pages/docs.ts', 'src/ui/sidebar.ts', 'src/ui/toc.ts'].forEach((file) => {
      const source = readFileSync(resolve(root, file), 'utf8');
      expect(source).not.toMatch(
        /animation|keyframes|requestAnimationFrame|addEventListener\('scroll'/,
      );
    });
    ['src/pages/docs.ts', 'src/ui/sidebar.ts'].forEach((file) => {
      expect(readFileSync(resolve(root, file), 'utf8')).not.toContain('IntersectionObserver');
    });
    const guide = sheet.slice(sheet.indexOf('.docs {'), sheet.indexOf('.page-simple {'));
    expect(guide).not.toMatch(/animation|transition|@keyframes/);
  });
});

describe('the back of a docs page (AC-01, D221)', () => {
  it('holds one hidden layer with one canvas, and takes no place in the grid of the page', () => {
    const stop = vi.fn();
    vi.mocked(startDocsCast).mockReturnValue({ refresh: vi.fn(), stop });
    const page = docsPage(makeRouter('/docs/routing'), findDoc('routing')!);
    mount(document.body, page);
    expect(page.querySelectorAll('.docs-back')).toHaveLength(1);
    expect(page.querySelectorAll('canvas')).toHaveLength(1);
    const back = page.querySelector('.docs-back')!;
    expect(back.getAttribute('aria-hidden')).toBe('true');
    expect(back.querySelector('canvas.docs-gl')).not.toBeNull();
    expect(back.parentElement).not.toBe(page);
    expect(back.parentElement?.parentElement).toBe(page);
  });

  it('starts the band on the page while it is in the document, and stops it when it leaves', () => {
    const stop = vi.fn();
    vi.mocked(startDocsCast).mockReturnValue({ refresh: vi.fn(), stop });
    const page = docsPage(makeRouter('/docs/routing'), findDoc('routing')!);
    mount(document.body, page);
    expect(startDocsCast).toHaveBeenCalledTimes(1);
    expect(startDocsCast).toHaveBeenCalledWith(page, expect.any(Function));
    expect(stop).not.toHaveBeenCalled();
    document.body.replaceChildren();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('has a pause control in the page that keeps the shared choice and refreshes the band (WCAG 2.2.2)', () => {
    const refresh = vi.fn();
    vi.mocked(startDocsCast).mockReturnValue({ refresh, stop: vi.fn() });
    localStorage.clear();
    const page = docsPage(makeRouter('/docs/routing'), findDoc('routing')!);
    mount(document.body, page);
    const control = page.querySelector<HTMLButtonElement>('button.docs-pause')!;
    expect(control.textContent).toBe('Pause motion');
    expect(control.getAttribute('aria-pressed')).toBe('false');
    const isPaused = vi.mocked(startDocsCast).mock.calls[0]![1]!;
    expect(isPaused()).toBe(false);
    const calls = refresh.mock.calls.length;
    control.click();
    expect(control.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('ecmact-site-motion')).toBe('paused');
    expect(isPaused()).toBe(true);
    expect(refresh.mock.calls.length).toBeGreaterThan(calls);
    control.click();
    expect(localStorage.getItem('ecmact-site-motion')).toBeNull();
    localStorage.clear();
  });

  it('starts paused where the home page kept the choice', () => {
    localStorage.setItem('ecmact-site-motion', 'paused');
    const page = docsPage(makeRouter('/docs/routing'), findDoc('routing')!);
    mount(document.body, page);
    expect(page.querySelector('.docs-pause')?.getAttribute('aria-pressed')).toBe('true');
    localStorage.clear();
  });

  it('paints the footer above the back, and the callouts on the page colour, and prints no back', () => {
    const sheetText = readFileSync(
      resolve(import.meta.dirname, '../../src/styles/site.css'),
      'utf8',
    );
    expect(sheetText).toMatch(/\.site-footer \{\s*position: relative;/);
    expect(sheetText).toMatch(/\.callout \{[^}]*var\(--patina\) 10%, var\(--page\)/);
    expect(sheetText).toMatch(/\.callout-warning \{[^}]*var\(--bronze\) 12%, var\(--page\)/);
    expect(sheetText).toMatch(/@media print \{\s*\.docs-back \{\s*display: none;/);
  });
});
