import { mount } from 'ecmact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { disposeRouters, makeRouter, resetLocale, useLocale } from '@tests/helpers';
import { startDockCast } from '@site/lib/dockCast';
import { external } from '@site/lib/links';
import { Dock } from '@site/ui/dock';

vi.mock('@site/lib/dockCast', () => ({ startDockCast: vi.fn(() => ({ stop: vi.fn() })) }));

afterEach(async () => {
  disposeRouters();
  document.body.replaceChildren();
  await resetLocale();
});

/**
 * Puts a dock in the document.
 *
 * @param path - The address the router is at.
 * @returns The dock and the router.
 */
const show = (path: string) => {
  const router = makeRouter(path);
  const dock = Dock(router);
  mount(document.body, dock);
  return { dock, router };
};

/** The name of each item, in order. */
const names = (dock: Element) =>
  [...dock.querySelectorAll('.dock-nav > *')].map(
    (item) => item.getAttribute('aria-label') ?? item.textContent,
  );

describe('Dock', () => {
  it('holds the mark, the links, the repository, the language and the theme, all in the document', () => {
    const { dock } = show('/');
    expect(dock.localName).toBe('header');
    expect(dock.querySelector('nav')?.getAttribute('aria-label')).toBe('Main');
    expect(names(dock)).toEqual([
      'ECMact, home',
      'Docs',
      'Widgets',
      'Starter',
      'GitHub',
      'Switch the language: RU',
      'Change the color theme: Auto',
    ]);
    expect([...dock.querySelectorAll('.dock-nav > a')].map((a) => a.getAttribute('href'))).toEqual([
      '/',
      '/docs',
      '/widgets',
      '/starter-preview',
      external.github,
    ]);
    dock.querySelectorAll('.dock-nav > *').forEach((item) => {
      expect(item.firstElementChild).not.toBeNull();
      expect(item.getAttribute('tabindex')).toBeNull();
    });
    expect(dock.querySelector('.dock-back')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('marks the home mark on the home page', () => {
    const { dock } = show('/');
    expect(dock.querySelector('.logo')?.getAttribute('aria-current')).toBe('page');
  });

  it('marks the section that holds the current page, and follows the router', async () => {
    const { dock, router } = show('/docs/routing');
    const current = () =>
      [...dock.querySelectorAll('[data-current="true"]')].map((a) => a.textContent);
    expect(current()).toEqual(['Docs']);
    expect(dock.querySelector('[aria-current="page"]')).toBeNull();
    await router.navigate('/widgets');
    expect(current()).toEqual(['Widgets']);
    expect(dock.querySelector('[aria-current="page"]')?.textContent).toBe('Widgets');
  });

  it('has a Starter link that opens a dialog (L01) and marks its own route (L05)', () => {
    const { dock } = show('/docs');
    const link = dock.querySelector('a[aria-haspopup="dialog"]')!;
    expect(link.textContent).toBe('Starter');
    expect(link.getAttribute('aria-current')).toBeNull();
    document.body.replaceChildren();
    const onRoute = show('/starter-preview').dock;
    expect(onRoute.querySelector('a[aria-haspopup="dialog"]')?.getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it('runs the liquid while it is in the document and stops it when it leaves', () => {
    vi.mocked(startDockCast).mockClear();
    const { dock } = show('/');
    expect(startDockCast).toHaveBeenCalledWith(dock);
    const { stop } = vi.mocked(startDockCast).mock.results[0]!.value;
    dock.remove();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('is in Russian', async () => {
    await useLocale('ru');
    const { dock } = show('/');
    expect(dock.querySelector('nav')?.getAttribute('aria-label')).toBe('Основная');
    expect(names(dock).slice(1, 4)).toEqual(['Документация', 'Виджеты', 'Стартер']);
    expect(dock.querySelector('.flag')?.getAttribute('data-flag')).toBe('en');
  });
});
