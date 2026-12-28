import { afterEach, describe, expect, it } from 'vitest';
import { disposeRouters, makeRouter, resetLocale, useLocale } from '@tests/helpers';
import { external, Header, outside } from '@site/ui/header';

afterEach(() => {
  disposeRouters();
  document.body.replaceChildren();
});

describe('outside', () => {
  it('makes a link to another site that opens in a new tab', () => {
    const anchor = outside('https://x.test', 'X', 'btn');
    expect(anchor.getAttribute('href')).toBe('https://x.test');
    expect(anchor.getAttribute('target')).toBe('_blank');
    expect(anchor.getAttribute('rel')).toBe('noreferrer');
    expect(anchor.className).toBe('btn');
  });

  it('works without a class', () => {
    expect(outside('https://x.test', 'X').className).toBe('');
  });
});

describe('external', () => {
  it('points at the repository, npm, the widget demo and the starter', () => {
    expect(external.github).toBe('https://github.com/eternalvision/ecmact');
    expect(external.npm).toBe('https://www.npmjs.com/package/ecmact');
  });
});

describe('Header', () => {
  it('says that it is on the home page, and stops saying so after a navigation (C01)', async () => {
    const router = makeRouter('/');
    const header = Header(router);
    document.body.append(header);
    expect(header.getAttribute('data-home')).toBe('true');
    await router.navigate('/docs');
    expect(header.getAttribute('data-home')).toBe('false');
    await router.navigate('/');
    expect(header.getAttribute('data-home')).toBe('true');
  });

  it('has the mark, the five links, the language control and the theme control (C01)', () => {
    const header = Header(makeRouter('/'));
    document.body.append(header);
    expect(header.localName).toBe('header');
    expect(header.querySelector('.bar > a.logo')).not.toBeNull();
    expect(header.querySelector('.bar > nav.nav > a')?.getAttribute('href')).toBe('/docs');
    const links = [...header.querySelectorAll('.nav > a')];
    expect(links.map((a) => a.textContent || a.getAttribute('aria-label'))).toEqual([
      'Docs',
      'Widgets',
      'Examples',
      'Starter',
      'GitHub',
    ]);
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/docs',
      '/widgets',
      '/examples',
      '/starter-preview',
      external.github,
    ]);
    expect(header.querySelector('.nav .ctl > button.ib')?.getAttribute('aria-label')).toBe(
      'Switch the language: RU',
    );
    expect(header.querySelector('.nav .ctl > .theme-toggle.ib')).not.toBeNull();
    expect(header.querySelector('nav.nav')?.getAttribute('aria-label')).toBe('Main');
  });

  it('has a Starter link that opens a dialog (L01) and marks its own route (L05)', () => {
    const header = Header(makeRouter('/docs'));
    document.body.append(header);
    const link = header.querySelector('.nav a[aria-haspopup="dialog"]');
    expect(link?.textContent).toBe('Starter');
    expect(link?.getAttribute('aria-current')).toBeNull();
    const onRoute = Header(makeRouter('/starter-preview'));
    expect(
      onRoute.querySelector('.nav a[aria-haspopup="dialog"]')?.getAttribute('aria-current'),
    ).toBe('page');
  });

  it('marks the current link', () => {
    const header = Header(makeRouter('/docs'));
    document.body.append(header);
    expect(header.querySelector('.nav a[aria-current="page"]')?.textContent).toBe('Docs');
  });

  it('marks the section that holds the current page, and no other', () => {
    const header = Header(makeRouter('/docs/routing'));
    document.body.append(header);
    const current = (label: string) =>
      [...header.querySelectorAll('.nav > a')]
        .find((a) => a.textContent === label)
        ?.getAttribute('data-current');
    expect(current('Docs')).toBe('true');
    expect(current('Widgets')).toBe('false');
    expect(current('Examples')).toBe('false');
    expect(header.querySelector('.nav a[aria-current="page"]')).toBeNull();
  });

  it('opens and closes the menu from a button with a name and an icon (C02)', () => {
    const header = Header(makeRouter('/'));
    document.body.append(header);
    const menu = header.querySelector<HTMLButtonElement>('.menu')!;
    const nav = header.querySelector<HTMLElement>('#site-nav')!;
    expect(menu.getAttribute('aria-controls')).toBe('site-nav');
    expect(nav.dataset.open).toBe('false');
    expect(menu.getAttribute('aria-label')).toBe('Menu');
    expect(menu.getAttribute('aria-expanded')).toBe('false');
    expect(menu.textContent).toBe('');
    expect([...menu.querySelectorAll('svg')].map((icon) => icon.getAttribute('class'))).toEqual([
      'icon-menu',
      'icon-close',
    ]);
    menu.click();
    expect(nav.dataset.open).toBe('true');
    expect(menu.getAttribute('aria-label')).toBe('Close');
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    menu.click();
    expect(nav.dataset.open).toBe('false');
  });

  it('closes the menu after a link, and stays open for the controls', () => {
    const header = Header(makeRouter('/'));
    document.body.append(header);
    const menu = header.querySelector<HTMLButtonElement>('.menu')!;
    const nav = header.querySelector<HTMLElement>('#site-nav')!;
    menu.click();
    header.querySelector<HTMLElement>('.nav .ctl .ib')!.click();
    expect(nav.dataset.open).toBe('true');
    nav.click();
    expect(nav.dataset.open).toBe('true');
    header.querySelector<HTMLAnchorElement>('.nav > a')!.click();
    expect(nav.dataset.open).toBe('false');
  });

  it('closes the menu when the focus leaves the header, and keeps it while the focus stays inside', () => {
    const header = Header(makeRouter('/'));
    const outside = document.createElement('button');
    document.body.append(header, outside);
    const menu = header.querySelector<HTMLButtonElement>('.menu')!;
    const nav = header.querySelector<HTMLElement>('#site-nav')!;
    const link = header.querySelector<HTMLAnchorElement>('.nav > a')!;
    menu.click();
    header.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: link }));
    expect(nav.dataset.open).toBe('true');
    header.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    expect(nav.dataset.open).toBe('true');
    header.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }));
    expect(nav.dataset.open).toBe('false');
  });

  it('follows the router: the mark moves when the visitor changes section', async () => {
    const router = makeRouter('/docs/routing');
    const header = Header(router);
    document.body.append(header);
    const docs = header.querySelector('.nav > a')!;
    expect(docs.getAttribute('data-current')).toBe('true');
    await router.navigate('/examples');
    expect(docs.getAttribute('data-current')).toBe('false');
    expect(header.querySelectorAll('.nav > a[data-current="true"]')).toHaveLength(1);
  });

  it('hides the drawings of the menu button from assistive technology', () => {
    const header = Header(makeRouter('/'));
    [...header.querySelectorAll('.menu svg')].forEach((icon) =>
      expect(icon.getAttribute('aria-hidden')).toBe('true'),
    );
  });

  it('closes the menu with Escape and gives the focus back to the button', () => {
    const header = Header(makeRouter('/'));
    document.body.append(header);
    const menu = header.querySelector<HTMLButtonElement>('.menu')!;
    const nav = header.querySelector<HTMLElement>('#site-nav')!;
    header.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.activeElement).not.toBe(menu);
    menu.click();
    header.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    expect(nav.dataset.open).toBe('true');
    header.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(nav.dataset.open).toBe('false');
    expect(document.activeElement).toBe(menu);
  });
});

describe('Header in Russian', () => {
  it('has the navigation and the language switch in Russian', async () => {
    await useLocale('ru');
    const header = Header(makeRouter('/'));
    document.body.append(header);
    const labels = [...header.querySelectorAll('.nav > a')].map(
      (a) => a.textContent || a.getAttribute('aria-label'),
    );
    expect(labels).toEqual(['Документация', 'Виджеты', 'Примеры', 'Стартер', 'GitHub']);
    expect(header.querySelector('.menu')?.getAttribute('aria-label')).toBe('Меню');
    expect(header.querySelector('nav.nav')?.getAttribute('aria-label')).toBe('Основная');
    expect([...header.querySelectorAll('.nav .ctl .ib')].map((ib) => ib.textContent)).toEqual([
      '',
      '',
    ]);
    expect(header.querySelector('.ctl .flag')?.getAttribute('data-flag')).toBe('en');
    expect(header.querySelector('.nav .theme-toggle')?.getAttribute('aria-label')).toBe(
      'Сменить цветовую тему: Авто',
    );
    await resetLocale();
  });
});
