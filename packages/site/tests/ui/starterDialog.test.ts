import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { disposeRouters, holdFrames, makeRouter, resetLocale, useLocale } from '@tests/helpers';
import { Header } from '@site/ui/header';
import { openStarter, starterAddress, StarterLink } from '@site/ui/starterDialog';

/** Makes the page in a frame readable, as a page of this site is, or not, as an error page is. */
const answer = (target: HTMLIFrameElement, readable: boolean) => {
  Object.defineProperty(target, 'contentDocument', {
    value: readable ? document : null,
    configurable: true,
  });
  Object.defineProperty(target, 'contentWindow', {
    value: readable ? window : null,
    configurable: true,
  });
};

const dialog = () => document.querySelector<HTMLDialogElement>('dialog.starter-dialog');
let asked: ReturnType<typeof holdFrames>;
const frame = () => dialog()?.querySelector('iframe') ?? null;

beforeEach(() => {
  vi.stubEnv('BASE_URL', '/ecmact/');
  asked = holdFrames();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  disposeRouters();
  document.body.replaceChildren();
});

const click = (element: Element, init: MouseEventInit = {}) => {
  const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
  element.dispatchEvent(event);
  return event;
};

describe('starterAddress', () => {
  it('is the live starter under the base path (L07)', () => {
    expect(starterAddress()).toBe('/ecmact/starter/');
  });

  it('is the address of its Worker when the build was given one', () => {
    vi.stubEnv('VITE_STARTER_URL', 'https://starter.example/');
    expect(starterAddress()).toBe('https://starter.example/');
  });
});

describe('StarterLink (L01)', () => {
  const make = (path = '/') => {
    const router = makeRouter(path);
    const link = StarterLink(router, 'Starter', 'pill');
    document.body.append(link);
    return { router, link };
  };

  it('is a link to /starter-preview that says it opens a dialog', () => {
    const { link } = make();
    expect(link.getAttribute('href')).toBe('/starter-preview');
    expect(link.getAttribute('aria-haspopup')).toBe('dialog');
    expect(link.className).toBe('pill');
    expect(link.textContent).toBe('Starter');
  });

  it('opens the dialog on a plain click and does not navigate', () => {
    const { router, link } = make('/docs');
    const event = click(link);
    expect(event.defaultPrevented).toBe(true);
    expect(dialog()?.open).toBe(true);
    expect(router.location.value.path).toBe('/docs');
  });

  it.each([
    ['control', { ctrlKey: true }],
    ['meta', { metaKey: true }],
    ['shift', { shiftKey: true }],
    ['alt', { altKey: true }],
    ['the middle button', { button: 1 }],
  ])('follows the link on a click with %s', (_name, init) => {
    const { link } = make('/docs');
    const event = click(link, init);
    expect(event.defaultPrevented).toBe(false);
    expect(dialog()).toBeNull();
  });

  it('does not open the dialog on its own route, where it marks the page (L05)', () => {
    const { router, link } = make('/starter-preview');
    expect(link.getAttribute('aria-current')).toBe('page');
    const event = click(link);
    expect(dialog()).toBeNull();
    expect(event.defaultPrevented).toBe(true);
    expect(router.location.value.path).toBe('/starter-preview');
  });

  it('follows the link where showModal is missing, and throws nothing (L08)', () => {
    vi.spyOn(
      HTMLDialogElement.prototype as unknown as Record<string, unknown>,
      'showModal',
      'get',
    ).mockReturnValue(undefined);
    const { router, link } = make('/docs');
    expect(() => click(link)).not.toThrow();
    expect(dialog()).toBeNull();
    expect(router.location.value.path).toBe('/starter-preview');
  });
});

describe('openStarter, the dialog (L02)', () => {
  const opener = () => {
    const button = document.createElement('button');
    document.body.append(button);
    return button;
  };

  it('is a native modal dialog named by its title, with a close button, a link to a new tab and a titled frame', () => {
    openStarter(opener());
    const root = dialog()!;
    expect(root.open).toBe(true);
    const heading = root.querySelector('h2')!;
    expect(heading.textContent).toBe('Starter');
    expect(root.getAttribute('aria-labelledby')).toBe(heading.id);
    const close = root.querySelector('button.starter-close')!;
    expect(close.textContent).toContain('Close');
    const out = root.querySelector('a.starter-out')!;
    expect(out.getAttribute('href')).toBe('/ecmact/starter/');
    expect(out.getAttribute('target')).toBe('_blank');
    expect(out.getAttribute('rel')).toBe('noreferrer');
    expect(out.textContent).toContain('Open in a new tab');
    expect(frame()?.getAttribute('title')).toBe('The starter app, running live');
  });

  it('puts the focus inside the dialog on opening', () => {
    openStarter(opener());
    expect(dialog()!.contains(document.activeElement)).toBe(true);
  });

  it('hides the icons from assistive technology', () => {
    openStarter(opener());
    dialog()!
      .querySelectorAll('svg')
      .forEach((icon) => expect(icon.getAttribute('aria-hidden')).toBe('true'));
  });

  it('stays open, and does not open twice, when it is asked to open while it is open', () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    openStarter(opener());
    openStarter(opener());
    expect(showModal).toHaveBeenCalledTimes(1);
    expect(dialog()!.open).toBe(true);
  });

  it('is one dialog, however many times it opens', () => {
    openStarter(opener());
    dialog()!.close();
    openStarter(opener());
    expect(document.querySelectorAll('dialog.starter-dialog')).toHaveLength(1);
  });
});

describe('openStarter, the frame (L04)', () => {
  const opener = () => document.body.appendChild(document.createElement('button'));

  it('has no address before the first opening', () => {
    expect(frame()).toBeNull();
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('gets its address on the first opening and keeps it on the second', () => {
    openStarter(opener());
    expect(asked.mock.calls).toEqual([['/ecmact/starter/']]);
    const first = frame()!;
    dialog()!.close();
    openStarter(opener());
    expect(frame()).toBe(first);
    expect(asked).toHaveBeenCalledTimes(1);
  });

  it('shows Loading until the frame loads, then nothing', () => {
    openStarter(opener());
    expect(dialog()!.dataset.state).toBe('loading');
    expect(dialog()!.querySelector('.starter-status')?.textContent).toContain('Loading');
    answer(frame()!, true);
    frame()!.dispatchEvent(new Event('load'));
    expect(dialog()!.dataset.state).toBe('loaded');
  });

  it('counts a readable page with no window as loaded, and listens to nothing', () => {
    openStarter(opener());
    Object.defineProperty(frame()!, 'contentDocument', { value: document, configurable: true });
    Object.defineProperty(frame()!, 'contentWindow', { value: null, configurable: true });
    frame()!.dispatchEvent(new Event('load'));
    expect(dialog()!.dataset.state).toBe('loaded');
  });

  it('takes the answer of a starter of another origin as it is, since its page cannot be read', () => {
    vi.stubEnv('VITE_STARTER_URL', 'https://starter.example/');
    const opener = document.body.appendChild(document.createElement('button'));
    vi.spyOn(opener, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    openStarter(opener);
    const listen = vi.fn();
    Object.defineProperty(frame()!, 'contentDocument', { value: null, configurable: true });
    Object.defineProperty(frame()!, 'contentWindow', {
      value: { addEventListener: listen },
      configurable: true,
    });
    frame()!.dispatchEvent(new Event('load'));
    expect(dialog()!.dataset.state).toBe('loaded');
    expect(listen).not.toHaveBeenCalled();
  });

  it('is requested once across a change of language, which writes the texts again and keeps the frame', async () => {
    openStarter(opener());
    const first = frame();
    dialog()!.close();
    await useLocale('ru');
    openStarter(opener());
    expect(frame()).toBe(first);
    expect(asked).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('dialog.starter-dialog')).toHaveLength(1);
    await resetLocale();
  });
});

describe('openStarter, a frame that cannot load (L08)', () => {
  const failures: [string, () => void][] = [
    ['fires error', () => frame()!.dispatchEvent(new Event('error'))],
    [
      'answers with a page that cannot be read (the error page of Chromium)',
      () => {
        answer(frame()!, false);
        frame()!.dispatchEvent(new Event('load'));
      },
    ],
    [
      'does not answer in time (Firefox and WebKit fire nothing)',
      () => {
        vi.advanceTimersByTime(15000);
      },
    ],
    [
      'throws when its page is read',
      () => {
        Object.defineProperty(frame()!, 'contentDocument', {
          get: () => {
            throw new Error('cross-origin');
          },
          configurable: true,
        });
        frame()!.dispatchEvent(new Event('load'));
      },
    ],
  ];

  it('does not call a slow frame failed before the time is up, and not once it has loaded', () => {
    vi.useFakeTimers();
    openStarter(document.body.appendChild(document.createElement('button')));
    vi.advanceTimersByTime(14000);
    expect(dialog()!.dataset.state).toBe('loading');
    answer(frame()!, true);
    frame()!.dispatchEvent(new Event('load'));
    vi.advanceTimersByTime(60000);
    expect(dialog()!.dataset.state).toBe('loaded');
    vi.useRealTimers();
  });

  it.each(failures)(
    'says so when the frame %s, and offers to try again, with the dialog and its link still working',
    (_name, fail) => {
      vi.useFakeTimers();
      const opener = document.body.appendChild(document.createElement('button'));
      openStarter(opener);
      fail();
      vi.useRealTimers();
      const root = dialog()!;
      expect(root.dataset.state).toBe('failed');
      expect(root.querySelector('.starter-failed h3')?.textContent).toBe(
        'The starter did not load',
      );
      expect(root.querySelector('a.starter-out')?.getAttribute('href')).toBe('/ecmact/starter/');
      const retry = root.querySelector<HTMLButtonElement>('.starter-failed button')!;
      expect(retry.textContent).toBe('Try again');
      retry.click();
      expect(root.dataset.state).toBe('loading');
      expect(asked.mock.calls).toEqual([['/ecmact/starter/'], ['/ecmact/starter/']]);
      root.querySelector<HTMLButtonElement>('button.starter-close')!.click();
      expect(root.open).toBe(false);
    },
  );
});

describe('openStarter, closing (L03)', () => {
  it('closes with the close button and gives the focus back to the control that opened it', () => {
    const opener = document.body.appendChild(document.createElement('button'));
    vi.spyOn(opener, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    openStarter(opener);
    dialog()!.querySelector<HTMLButtonElement>('button.starter-close')!.click();
    expect(dialog()!.open).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it('gives the focus back whenever the dialog closes, by Escape or any other way', () => {
    const opener = document.body.appendChild(document.createElement('button'));
    vi.spyOn(opener, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    openStarter(opener);
    dialog()!.dispatchEvent(new Event('close'));
    expect(document.activeElement).toBe(opener);
  });

  it('closes on Escape pressed inside the frame, where the key never reaches the page (L03)', () => {
    const opener = document.body.appendChild(document.createElement('button'));
    vi.spyOn(opener, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    openStarter(opener);
    answer(frame()!, true);
    frame()!.dispatchEvent(new Event('load'));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    expect(dialog()!.open).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(dialog()!.open).toBe(false);
    expect(document.activeElement).toBe(opener);
  });

  it('gives the focus to the menu button when the control is not visible any more', () => {
    const router = makeRouter('/docs');
    const header = Header(router);
    document.body.append(header);
    const link = header.querySelector<HTMLAnchorElement>('a[aria-haspopup="dialog"]')!;
    vi.spyOn(link, 'getClientRects').mockReturnValue([] as unknown as DOMRectList);
    openStarter(link);
    dialog()!.querySelector<HTMLButtonElement>('button.starter-close')!.click();
    expect(document.activeElement).toBe(header.querySelector('button.menu'));
  });

  it('gives the focus to nothing when there is neither control nor menu button', () => {
    const opener = document.createElement('button');
    openStarter(opener);
    expect(() =>
      dialog()!.querySelector<HTMLButtonElement>('button.starter-close')!.click(),
    ).not.toThrow();
  });
});

describe('openStarter, in Russian', () => {
  it('has its strings in Russian, also when the language changed since the first opening', async () => {
    const opener = document.body.appendChild(document.createElement('button'));
    openStarter(opener);
    dialog()!.close();
    await useLocale('ru');
    openStarter(opener);
    const root = dialog()!;
    expect(root.querySelector('h2')?.textContent).toBe('Стартер');
    expect(root.querySelector('button.starter-close')?.textContent).toContain('Закрыть');
    expect(root.querySelector('a.starter-out')?.textContent).toContain('Открыть в новой вкладке');
    expect(root.querySelector('iframe')?.getAttribute('title')).toBe(
      'Приложение стартера, запущенное вживую',
    );
    await resetLocale();
  });
});

describe('the calm dialog (M06, L08)', () => {
  const root = resolve(import.meta.dirname, '../..');
  const sheet = readFileSync(resolve(root, 'src/styles/site.css'), 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  );
  const rules = [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((match) =>
    /\.(starter-|preview-)/.test(match[1]!),
  );

  it('is drawn by rules of its own', () => {
    expect(rules.length).toBeGreaterThan(8);
  });

  it('has no animation, and no transition over 200 ms', () => {
    rules.forEach((match) => {
      expect(match[2], match[1]).not.toMatch(/animation/);
      [...match[2]!.matchAll(/transition:[^;]*/g)].forEach((transition) =>
        [...transition[0].matchAll(/([\d.]+)(m?s)/g)].forEach((time) =>
          expect(Number(time[1]) * (time[2] === 's' ? 1000 : 1), match[1]).toBeLessThanOrEqual(200),
        ),
      );
    });
  });

  it('gives the frame the colour scheme of the theme in use, in the stylesheet (L06)', () => {
    expect(sheet).toMatch(/\.starter-body iframe\s*\{[^}]*color-scheme:\s*light dark/);
    expect(sheet).toMatch(
      /:root\[data-theme='dark'\] \.starter-body iframe\s*\{[^}]*color-scheme:\s*dark/,
    );
    expect(sheet).toMatch(
      /:root\[data-theme='light'\] \.starter-body iframe\s*\{[^}]*color-scheme:\s*light/,
    );
  });

  it('fills the window at 360 px, and keeps the page behind it from scrolling', () => {
    expect(sheet).toMatch(
      /@media \(max-width: 600px\) \{\s*\.starter-dialog \{[^}]*width: 100%;[^}]*height: 100%/,
    );
    expect(sheet).toMatch(/:has\(\.starter-dialog\[open\]\)\s*\{[^}]*overflow:\s*hidden/);
  });
});
