import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as library from 'ecmact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { start } from '@site/app/app';
import { currentLocale, localeStore } from '@site/lib/i18n';
import { resetLocale } from '@tests/helpers';

beforeEach(() => {
  vi.stubEnv('BASE_URL', '/ecmact/');
});

afterEach(async () => {
  vi.unstubAllGlobals();
  vi.doUnmock('ecmact');
  await resetLocale();
  // `resetLocale` resets the newest copy of the store; the one this file imported may be an older one.
  localeStore.setState({ locale: 'en' });
  localStorage.clear();
  vi.unstubAllEnvs();
  document.body.replaceChildren();
});

describe('start', () => {
  it('mounts the header, the page and the footer into the light DOM', () => {
    window.history.replaceState(null, '', '/ecmact/');
    const target = document.createElement('div');
    document.body.append(target);
    const { stop } = start(target);
    expect(target.querySelector('header.site-header')).not.toBeNull();
    expect(target.querySelector('router-outlet.outlet > main.home .hero')).not.toBeNull();
    expect([...target.children].map((child) => child.localName)).toEqual([
      'header',
      'router-outlet',
      'footer',
    ]);
    expect(target.querySelector('footer.site-footer')).not.toBeNull();
    expect(document.title).toContain('ECMact');
    stop();
  });

  it.each([
    ['mount', '/docs/components', '#mounting', 'mounting'],
    ['signal', '/docs/signals', '', 'docs-article'],
  ])('opens the guide for %s from the home example', async (name, path, hash, focus) => {
    window.history.replaceState(null, '', '/ecmact/');
    const target = document.createElement('div');
    document.body.append(target);
    const { router, stop } = start(target);
    const link = [...target.querySelectorAll<HTMLAnchorElement>('.hero .code-reference')].find(
      (candidate) => candidate.textContent === name,
    )!;
    link.click();
    await vi.waitFor(() => {
      expect(router.location.value.path).toBe(path);
      expect(window.location.hash).toBe(hash);
      expect(document.activeElement?.id).toBe(focus);
    });
    stop();
  });

  it('opens the starter frame over the current page and also preserves its direct address', async () => {
    window.history.replaceState(null, '', '/ecmact/');
    const target = document.createElement('div');
    document.body.append(target);
    const { router, stop } = start(target);
    const link = target.querySelector<HTMLAnchorElement>('.nav a[href$="/starter-preview"]')!;
    expect(link.target).toBe('');
    const dialog = target.querySelector<HTMLDialogElement>('dialog.starter-dialog')!;
    const frame = dialog.querySelector('iframe')!;
    expect(frame.hasAttribute('src')).toBe(false);
    for (const modifier of [
      { button: 1 },
      { metaKey: true },
      { ctrlKey: true },
      { shiftKey: true },
      { altKey: true },
    ]) {
      link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...modifier }));
      expect(dialog.open).toBe(false);
    }
    link.click();
    expect(router.location.value.path).toBe('/');
    expect(dialog.open).toBe(true);
    expect(frame.getAttribute('src')).toBe('/ecmact/starter/');
    dialog.close();
    link.click();
    expect(dialog.open).toBe(true);
    dialog.close();
    await router.navigate('/starter-preview');
    expect(target.querySelector('main iframe.starter-frame')?.getAttribute('src')).toBe(
      frame.getAttribute('src'),
    );
    expect(document.title).toBe('Starter - ECMact');
    stop();
  });

  it('creates the status region once, outside the interface that is rebuilt', () => {
    window.history.replaceState(null, '', '/ecmact/');
    const target = document.createElement('div');
    document.body.append(target);
    const { stop } = start(target);
    const region = document.querySelector('.sr-status');
    expect(region).not.toBeNull();
    expect(target.contains(region)).toBe(false);
    stop();
  });

  it('keeps the title in step with the page', async () => {
    window.history.replaceState(null, '', '/ecmact/');
    const target = document.createElement('div');
    document.body.append(target);
    const { router, stop } = start(target);
    await router.navigate('/docs/routing');
    expect(document.title).toBe('Routing - ECMact docs');
    expect(target.querySelector('article h1')?.textContent).toBe('Routing');
    stop();
  });

  it('can be mounted by selector, and stops following the router', async () => {
    window.history.replaceState(null, '', '/ecmact/');
    const target = document.createElement('div');
    target.id = 'app';
    document.body.append(target);
    const { router, stop } = start('#app');
    stop();
    await router.navigate('/examples');
    expect(document.title).toContain('ECMact');
  });
});

/**
 * Loads the modules of the site again, as a reload of the page does, and starts the site at an address.
 *
 * @param address - The address of the page.
 * @returns The target and the function that stops the site.
 */
const reload = async (address: string) => {
  // The library stays the one copy: a second copy would meet the router-outlet element the first one defined.
  vi.resetModules();
  vi.doMock('ecmact', () => library);
  window.history.replaceState(null, '', address);
  const fresh = await import('@site/app/app');
  const target = document.createElement('div');
  document.body.append(target);
  return { target, stop: fresh.start(target).stop };
};

describe('start and the language', () => {
  const open = () => {
    window.history.replaceState(null, '', '/ecmact/');
    const target = document.createElement('div');
    document.body.append(target);
    return { target, ...start(target) };
  };

  it('builds the interface again in the other language when it changes', () => {
    const { target, stop } = open();
    expect(target.querySelector('.nav a')?.textContent).toBe('Docs');
    expect(document.documentElement.lang).toBe('en');
    localeStore.cycle();
    expect(target.querySelector('.nav a')?.textContent).toBe('Документация');
    expect(document.documentElement.lang).toBe('ru');
    expect(document.title).toContain('Виджеты для любого сайта');
    expect(target.querySelectorAll('header.site-header')).toHaveLength(1);
    expect(target.querySelectorAll('footer.site-footer')).toHaveLength(1);
    stop();
  });

  it('keeps the page open while the language changes', async () => {
    const { target, router, stop } = open();
    await router.navigate('/docs/routing');
    localeStore.cycle();
    expect(target.querySelector('article h1')?.textContent).toBe('Роутинг');
    stop();
  });

  it('opens in English with a browser in Russian and nothing stored', () => {
    vi.stubGlobal('navigator', { language: 'ru-RU', languages: ['ru-RU'] });
    const { target, stop } = open();
    expect(document.documentElement.lang).toBe('en');
    expect(target.querySelector('.nav a')?.textContent).toBe('Docs');
    stop();
  });

  it('keeps the choice of the control after a reload', async () => {
    const first = open();
    localeStore.cycle();
    first.stop();
    const { target, stop } = await reload('/ecmact/');
    expect(document.documentElement.lang).toBe('ru');
    expect(target.querySelector('.nav a')?.textContent).toBe('Документация');
    stop();
  });

  it('keeps the language of ?lang=ru for the tab session, not only for one page load', async () => {
    window.history.replaceState(null, '', '/ecmact/?lang=ru');
    const target = document.createElement('div');
    document.body.append(target);
    start(target).stop();
    const next = await reload('/ecmact/docs/signals');
    expect(document.documentElement.lang).toBe('ru');
    expect(next.target.querySelector('article h1')?.textContent).toBe('Сигналы');
    expect(localStorage.getItem('ecmact-site-locale')).toBeNull();
    next.stop();
  });

  it('shows English for ?lang=en over a stored Russian choice, without changing the choice', () => {
    localeStore.cycle();
    window.history.replaceState(null, '', '/ecmact/?lang=en');
    const target = document.createElement('div');
    document.body.append(target);
    const { stop } = start(target);
    expect(currentLocale()).toBe('en');
    expect(target.querySelector('.nav a')?.textContent).toBe('Docs');
    expect(JSON.parse(localStorage.getItem('ecmact-site-locale')!).state).toEqual({ locale: 'ru' });
    stop();
  });

  it('does not store the language of ?lang=ru, and the next visit without it is English', async () => {
    window.history.replaceState(null, '', '/ecmact/?lang=ru');
    const target = document.createElement('div');
    document.body.append(target);
    const { stop } = start(target);
    expect(currentLocale()).toBe('ru');
    expect(localStorage.getItem('ecmact-site-locale')).toBeNull();
    stop();
    localeStore.force('en');
    await localeStore.persist!.rehydrate();
    const next = open();
    expect(document.documentElement.lang).toBe('en');
    next.stop();
  });

  it('stores what the visitor sees when the control is used during a ?lang=ru visit', () => {
    window.history.replaceState(null, '', '/ecmact/?lang=ru');
    const target = document.createElement('div');
    document.body.append(target);
    const { stop } = start(target);
    target.querySelector<HTMLButtonElement>('button.chip[aria-label^="Сменить язык"]')!.click();
    expect(currentLocale()).toBe('en');
    expect(JSON.parse(localStorage.getItem('ecmact-site-locale')!).state).toEqual({ locale: 'en' });
    stop();
  });

  it('ignores ?lang=de and an empty ?lang=', () => {
    for (const search of ['?lang=de', '?lang=']) {
      window.history.replaceState(null, '', `/ecmact/${search}`);
      const target = document.createElement('div');
      document.body.append(target);
      const { stop } = start(target);
      expect(currentLocale()).toBe('en');
      expect(document.documentElement.lang).toBe('en');
      stop();
    }
  });

  it('works for the visit when the storage throws on read and on write', async () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    vi.stubGlobal('localStorage', broken);
    vi.stubGlobal('sessionStorage', broken);
    const { target, stop } = await reload('/ecmact/');
    expect(document.documentElement.lang).toBe('en');
    target
      .querySelector<HTMLButtonElement>('button.chip[aria-label^="Switch the language"]')!
      .click();
    expect(document.documentElement.lang).toBe('ru');
    expect(target.querySelector('.nav a')?.textContent).toBe('Документация');
    stop();
  });

  it('ignores a stored language it does not know and still shows a working control', async () => {
    localStorage.setItem(
      'ecmact-site-locale',
      JSON.stringify({ state: { locale: 'de' }, version: 0 }),
    );
    const { target, stop } = await reload('/ecmact/');
    expect(document.documentElement.lang).toBe('en');
    expect(target.querySelector('.nav a')?.textContent).toBe('Docs');
    expect(target.querySelector('button.chip[aria-label^="Switch the language"]')).not.toBeNull();
    stop();
  });

  it('takes the language from ?lang= in the address', () => {
    window.history.replaceState(null, '', '/ecmact/?lang=ru');
    const target = document.createElement('div');
    document.body.append(target);
    const { stop } = start(target);
    expect(currentLocale()).toBe('ru');
    expect(target.querySelector('.nav a')?.textContent).toBe('Документация');
    stop();
  });

  it('opens a documentation link in Russian with ?lang=ru and keeps the hash', () => {
    window.history.replaceState(null, '', '/ecmact/docs/signals?lang=ru#section-2');
    const target = document.createElement('div');
    document.body.append(target);
    const { stop } = start(target);
    expect(target.querySelector('article h1')?.textContent).toBe('Сигналы');
    expect(target.querySelector('#section-2')?.localName).toBe('h2');
    expect(target.querySelector('#rules')).not.toBeNull();
    expect(window.location.hash).toBe('#section-2');
    stop();
  });

  it('keeps ?lang=ru through the redirect of /docs', async () => {
    window.history.replaceState(null, '', '/ecmact/docs?lang=ru');
    const target = document.createElement('div');
    document.body.append(target);
    const { router, stop } = start(target);
    await vi.waitFor(() => expect(router.location.value.path).toMatch(/^\/docs\/.+/));
    expect(window.location.search).toBe('?lang=ru');
    expect(document.documentElement.lang).toBe('ru');
    expect(target.querySelector('article h1')?.textContent).toBe('Быстрый старт');
    stop();
  });

  it('stops following the language', () => {
    const { target, stop } = open();
    stop();
    localeStore.cycle();
    expect(target.querySelector('.nav a')?.textContent).toBe('Docs');
  });
});

describe('site palette', () => {
  const stylesheet = () =>
    readFileSync(resolve(import.meta.dirname, '../../src/styles/site.css')).toString();

  /**
   * Reads the custom properties declared in the body of the first rule that starts with a selector.
   *
   * @param selector - The text before the opening brace.
   * @returns The properties by name.
   */
  const tokens = (selector: string) => {
    const css = stylesheet();
    const open = css.indexOf(`${selector} {`);
    expect(open).toBeGreaterThan(-1);
    const body = css.slice(open, css.indexOf('}', open));
    return Object.fromEntries(
      [...body.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6});/g)].map((match) => [match[1], match[2]]),
    ) as Record<string, string>;
  };

  /**
   * Computes the WCAG contrast ratio of two colors.
   *
   * @param a - A color as `#rrggbb`.
   * @param b - Another color.
   * @returns The ratio, from 1 to 21.
   */
  const contrast = (a: string, b: string) => {
    const luminance = (hex: string) => {
      const [r, g, bl] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      }) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    };
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };

  it('uses one palette for all system color preferences', () => {
    expect(stylesheet()).toContain('color-scheme: dark');
    expect(stylesheet()).not.toMatch(/prefers-color-scheme|data-theme/);
  });

  it('keeps text and accents readable throughout the palette', () => {
    const theme = tokens(':root');
    const surfaces = [
      '--bg',
      '--bg-soft',
      '--surface',
      '--surface-hover',
      '--example-panel',
    ] as const;
    for (const surface of surfaces) {
      for (const ink of ['--text', '--muted', '--primary-bright', '--slate', '--warning']) {
        expect(
          contrast(theme[ink]!, theme[surface]!),
          `${ink} on ${surface}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrast(theme['--primary-bright']!, theme['--tint']!)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(theme['--danger']!, theme['--surface']!)).toBeGreaterThanOrEqual(4.5);
    for (const fill of ['--primary', '--primary-hover']) {
      expect(contrast(theme['--on-primary']!, theme[fill]!), fill).toBeGreaterThanOrEqual(4.5);
    }
    for (const ink of Object.keys(theme).filter(
      (name) => name.startsWith('--tok-') || name === '--code-text',
    )) {
      expect(contrast(theme[ink]!, theme['--code-bg']!), ink).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(theme['--focus']!, theme['--bg']!)).toBeGreaterThanOrEqual(3);
  });
});
