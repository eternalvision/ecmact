import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mount } from 'ecmact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '@site/content/messages';
import { entryName, source } from '@site/demos/estimate';
import { home } from '@site/pages/home';
import { external } from '@site/ui/header';
import { disposeRouters, makeRouter, resetLocale, useLocale } from '@tests/helpers';

const execCommand = document.execCommand;

afterEach(() => {
  (document as { execCommand?: unknown }).execCommand = execCommand;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  disposeRouters();
  document.body.replaceChildren();
});

const fanTags = ['team-clock', 'price-toggle', 'whats-new', 'cart-chip', 'slot-picker'];

describe('home', () => {
  const build = () => {
    const router = makeRouter('/');
    const page = home(router);
    mount(document.body, page);
    return { page, router };
  };

  it('has the four blocks of H07 in order and no other, with one h1 and its sections headed in order (H10)', () => {
    const { page } = build();
    expect([...page.children].map((block) => block.className)).toEqual([
      'cast',
      'reveal',
      'fan',
      'closing',
    ]);
    expect(
      [...page.querySelectorAll('h1, h2, h3, h4')].map((heading) => heading.localName),
    ).toEqual(['h1', 'h2', 'h2']);
    expect(page.querySelectorAll('h1')).toHaveLength(1);
    expect(page.querySelector('.fan h2')?.textContent).toBe(
      'Widgets that keep their look on any page',
    );
    expect(page.querySelector('.closing h2')?.textContent).toBe('Start a project');
  });

  it('has the cast panel with the prototype copy, the main action and the install line (H01, H02)', () => {
    const { page } = build();
    const cast = page.querySelector('.cast')!;
    expect(cast.querySelector('h1')?.textContent).toBe('Reactive UI right on the DOM');
    expect(cast.querySelector('.lead')?.textContent).toBe(
      "Typed elements, signals and Web Components in one small package. Build a page, or embed a widget in someone else's.",
    );
    const start = cast.querySelector<HTMLAnchorElement>('.acts a.pill.solid')!;
    expect(start.textContent).toBe('Get started');
    expect(cast.querySelector('.install code')?.textContent).toBe('$ npm create ecmact@latest');
    expect(cast.querySelectorAll('.acts a')).toHaveLength(1);
  });

  it('sends a visitor to the app guide from the main action', () => {
    const { page, router } = build();
    page.querySelector<HTMLAnchorElement>('.cast .acts a')!.click();
    expect(router.location.value.path).toBe('/docs/getting-started');
  });

  it('shows the source of the example as main.ts in the card, and runs it from the card (H03)', () => {
    const { page } = build();
    const card = page.querySelector('.cast .float .code-card')!;
    expect(card.getAttribute('role')).toBe('group');
    expect(card.getAttribute('aria-label')).toBe('A runnable ECMact example');
    expect(card.querySelector('.code-title')?.textContent).toBe(entryName);
    expect(card.querySelector('.code-note')?.textContent).toBe('runs in the page');
    expect(card.querySelector('pre')?.textContent).toBe(source);
    const run = card.querySelector('.run')!;
    expect(run.getAttribute('aria-label')).toBe('Result');
    const button = run.querySelector('button')!;
    const output = run.querySelector('output')!;
    expect(button.textContent).toBe('Add an hour');
    expect(output.textContent).toBe('$49');
    button.click();
    expect(output.textContent).toBe('$98');
    expect(card.querySelector('.try-sample')?.textContent).toBe(
      'Sample data: an illustrative $49 per hour.',
    );
  });

  it('follows a linked name of the card through the router, with no reload', async () => {
    const { page, router } = build();
    const link = page.querySelector<HTMLAnchorElement>('.code a.code-link[data-internal]')!;
    expect(link).not.toBeNull();
    link.click();
    await vi.waitFor(() => expect(router.location.value.path).toBe(link.dataset.internal));
  });

  it('copies the install command without its prompt and the example without line labels', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const { page } = build();
    page.querySelector<HTMLButtonElement>('.cast .install .code-copy')!.click();
    page.querySelector<HTMLButtonElement>('.cast .code-card .code-copy')!.click();
    page.querySelector<HTMLButtonElement>('.closing .install .code-copy')!.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledTimes(3));
    expect(writeText).toHaveBeenNthCalledWith(1, 'npm create ecmact@latest');
    expect(writeText).toHaveBeenNthCalledWith(2, source);
    expect(writeText).toHaveBeenNthCalledWith(3, 'npm create ecmact@latest');
  });

  it('gives each copy button its own name', () => {
    const { page } = build();
    expect(
      [...page.querySelectorAll('.code-copy')].map((b) => b.getAttribute('aria-label')),
    ).toEqual([
      'Copy to the clipboard: install command',
      'Copy to the clipboard: main.ts',
      'Copy to the clipboard: install command',
    ]);
  });

  it('says so on the copy button and to assistive technology when the clipboard is denied', async () => {
    vi.stubGlobal('navigator', {
      clipboard: { writeText: () => Promise.reject(new Error('denied')) },
    });
    document.execCommand = vi.fn(() => false);
    const { page } = build();
    const copy = page.querySelector<HTMLButtonElement>('.cast .install .code-copy')!;
    copy.click();
    await vi.waitFor(() => expect(copy.textContent).toBe('Failed'));
    await vi.waitFor(() =>
      expect(document.querySelector('.sr-status')?.textContent).toBe('Failed'),
    );
  });

  it('sets the sentence of the reveal as one paragraph with every word lit and the marked words hot (H04)', () => {
    const { page } = build();
    const reveal = page.querySelector('.reveal')!;
    const paragraph = reveal.querySelector('p')!;
    expect(reveal.querySelectorAll('p')).toHaveLength(1);
    expect(paragraph.textContent).toBe(
      'A signal changes. Only the text that reads it updates. Nothing else renders again.',
    );
    const words = [...paragraph.querySelectorAll('span')];
    expect(words).toHaveLength(14);
    expect(words.every((word) => word.classList.contains('on'))).toBe(true);
    expect(
      words.filter((word) => word.classList.contains('hot')).map((w) => w.textContent),
    ).toEqual(['Only', 'reads', 'Nothing']);
    expect(reveal.querySelector('[aria-hidden]')).toBeNull();
  });

  it('opens the fan of five widget cards, each leading to its entry in the gallery (H05)', () => {
    const { page, router } = build();
    const fan = page.querySelector('.fan')!;
    expect(fan.querySelector('h2 + p')?.textContent).toBe(
      'Each one is a custom element with its own Shadow DOM.',
    );
    const cards = [...fan.querySelectorAll<HTMLAnchorElement>('.cards > a.cd')];
    expect(cards.map((card) => card.querySelector('code')?.textContent)).toEqual(
      fanTags.map((tag) => `<${tag}>`),
    );
    expect(cards.map((card) => card.getAttribute('href'))).toEqual(
      fanTags.map((tag) => `/widgets#${tag}`),
    );
    expect(fan.querySelector('.cards')?.getAttribute('role')).toBe('group');
    expect(fan.querySelector('.cards')?.getAttribute('aria-label')).toBe(
      'Widgets, each a link to its entry in the gallery',
    );
    cards.forEach((card, index) => expect(card.style.getPropertyValue('--i')).toBe(`${index - 2}`));
    cards[1]!.click();
    expect(router.location.value.path).toBe('/widgets');
    expect(router.location.value.hash).toBe('#price-toggle');
  });

  it('has the closing call with the guide, the starter, the install line and the four badges (H07)', () => {
    const { page, router } = build();
    const closing = page.querySelector('.closing')!;
    expect(closing.querySelector('.install code')?.textContent).toBe('$ npm create ecmact@latest');
    const [guide, starter] = [...closing.querySelectorAll<HTMLAnchorElement>('.acts a')];
    expect(guide!.textContent).toBe('Read the guide');
    expect(guide!.className).toBe('pill ghost');
    expect(starter!.textContent).toBe('Try the starter');
    expect(starter!.className).toContain('pill solid');
    expect(starter!.getAttribute('aria-haspopup')).toBe('dialog');
    expect(starter!.getAttribute('href')).toBe('/starter-preview');
    guide!.click();
    expect(router.location.value.path).toBe('/docs/getting-started');
    const badges = closing.querySelector('.badges')!;
    expect(badges.getAttribute('role')).toBe('group');
    expect(badges.getAttribute('aria-label')).toBe('Project status');
    expect(badges.querySelectorAll('a')).toHaveLength(4);
    expect([...badges.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual([
      external.npm,
      external.npm,
      `${external.github}/actions`,
      `${external.github}/blob/main/LICENSE`,
    ]);
  });

  it('opens the starter dialog from "Try the starter" and does not navigate (AC-03)', () => {
    const { page, router } = build();
    const starter = page.querySelector<HTMLAnchorElement>('.closing .acts a.pill.solid')!;
    starter.click();
    expect(router.location.value.path).toBe('/');
    expect(document.querySelector('dialog')).not.toBeNull();
  });

  it('gives each badge its text as alt, a fixed size and lazy loading (H13)', () => {
    const { page } = build();
    const images = [...page.querySelectorAll<HTMLImageElement>('.badges img')];
    expect(images.map((image) => image.alt)).toEqual([
      'npm version',
      'npm downloads',
      'CI status',
      'MIT license',
    ]);
    images.forEach((image) => {
      expect(new URL(image.src).origin).toBe('https://img.shields.io');
      expect(image.getAttribute('width')).toMatch(/^\d+$/);
      expect(image.getAttribute('height')).toBe('20');
      expect(image.getAttribute('loading')).toBe('lazy');
    });
  });

  it('shows the text of a badge in place of its picture when the service does not answer (H13)', () => {
    const { page } = build();
    const link = page.querySelector<HTMLAnchorElement>('.badges a')!;
    const picture = link.querySelector('img')!;
    const fallback = link.querySelector<HTMLElement>('.badge-text')!;
    expect(fallback.hidden).toBe(true);
    expect(fallback.textContent).toBe('npm version');
    picture.dispatchEvent(new Event('error'));
    expect(picture.hidden).toBe(true);
    expect(fallback.hidden).toBe(false);
  });

  it('asks no origin but the one of the badges (PL22), and names the dropped blocks nowhere', () => {
    const file = readFileSync(resolve(import.meta.dirname, '../../src/pages/home.ts')).toString();
    const origins = new Set([...file.matchAll(/https?:\/\/[^/'"`\s]+/g)].map((match) => match[0]));
    expect([...origins]).toEqual(['https://img.shields.io']);
    expect(file).not.toMatch(/fetch\(|WebSocket|XMLHttpRequest/);
    expect(file).not.toMatch(/widget\/embed|bundle|<iframe|iframe\(/);
  });

  it('hides the canvas of the shader and the CSS lights from assistive technology and holds no drawing that is read (A04)', () => {
    const { page } = build();
    const canvas = page.querySelector('.cast > .cast-back > canvas.cast-gl')!;
    expect(canvas.getAttribute('aria-hidden')).toBe('true');
    expect(canvas.textContent).toBe('');
    expect(page.querySelectorAll('.cast canvas')).toHaveLength(1);
    expect(page.querySelector('.cast > .cast-back > .melt')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    expect(page.querySelectorAll('.cast .melt > span')).toHaveLength(3);
  });

  it('keeps the CSS lights where the browser gives no WebGL: the canvas is not shown (M08, AC-07)', () => {
    const { page } = build();
    expect(page.querySelector('.cast')?.classList.contains('has-gl')).toBe(false);
    expect(page.querySelectorAll('.cast .melt > span')).toHaveLength(3);
  });

  it('leaves none of the blocks that left the page (H12)', () => {
    const { page } = build();
    ['.flow', '.starter', '.facts', '.cards .card', '.demo', '.split', '.uses'].forEach(
      (selector) => expect(page.querySelector(selector), selector).toBeNull(),
    );
    expect(page.querySelector('#features')).toBeNull();
  });
});

describe('home motion (US3.2)', () => {
  afterEach(() => {
    localStorage.clear();
  });

  const build = () => {
    const page = home(makeRouter('/'));
    mount(document.body, page);
    return page;
  };

  it('draws each card of the fan as a drawing that holds no text and is hidden from assistive technology (H05, H06, A04)', () => {
    const page = build();
    const cards = [...page.querySelectorAll('.cards > a.cd')];
    expect(cards.map((card) => card.querySelector('.art')?.className)).toEqual(
      fanTags.map((tag) => `art ${tag}`),
    );
    cards.forEach((card) => {
      const art = card.querySelector('.art')!;
      expect(art.getAttribute('aria-hidden')).toBe('true');
      expect(art.textContent).toBe('');
      expect(card.textContent).toBe(`<${card.getAttribute('href')!.slice(9)}>`);
    });
  });

  it('has a pause control in the cast panel: a button with its state in aria-pressed, named in the language (M09, AC-04)', () => {
    const page = build();
    const control = page.querySelector<HTMLButtonElement>('.cast button.pause')!;
    expect(control.type).toBe('button');
    expect(control.textContent).toBe('Pause motion');
    expect(control.getAttribute('aria-pressed')).toBe('false');
    expect(page.getAttribute('data-paused')).toBe('false');
    expect(control.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('pauses on a press, keeps the choice under ecmact-site-motion and reads it after a reload (M09, AC-04)', () => {
    const page = build();
    const control = page.querySelector<HTMLButtonElement>('.cast button.pause')!;
    control.click();
    expect(control.getAttribute('aria-pressed')).toBe('true');
    expect(page.getAttribute('data-paused')).toBe('true');
    expect(localStorage.getItem('ecmact-site-motion')).toBe('paused');
    document.body.replaceChildren();
    const again = build();
    expect(again.querySelector('.cast button.pause')?.getAttribute('aria-pressed')).toBe('true');
    expect(again.getAttribute('data-paused')).toBe('true');
    again.querySelector<HTMLButtonElement>('.cast button.pause')!.click();
    expect(localStorage.getItem('ecmact-site-motion')).toBeNull();
    expect(again.getAttribute('data-paused')).toBe('false');
  });

  it('works for the visit when the storage throws (M09, AC-06)', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const page = build();
    const control = page.querySelector<HTMLButtonElement>('.cast button.pause')!;
    expect(() => control.click()).not.toThrow();
    expect(control.getAttribute('aria-pressed')).toBe('true');
    expect(page.getAttribute('data-paused')).toBe('true');
  });

  it('can be reached by keyboard: a button with no tabindex that takes focus (M09)', () => {
    const control = build().querySelector<HTMLButtonElement>('.cast button.pause')!;
    expect(control.hasAttribute('tabindex')).toBe(false);
    control.focus();
    expect(document.activeElement).toBe(control);
  });

  it('starts the scroll motion when the page is in the document, and stops it when it leaves (M03)', () => {
    class Observer {
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', Observer);
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const page = build();
    expect(page.dataset.motion).toBe('live');
    expect(page.querySelector('.closing')?.getAttribute('data-rise')).toBe('wait');
    document.body.replaceChildren();
    expect(page.dataset.motion).toBeUndefined();
    expect(page.querySelectorAll('.reveal span.on')).toHaveLength(14);
  });

  it('leaves every word lit, the fan open and the closing call in place under reduced motion (M04, AC-06)', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const page = build();
    expect(page.dataset.motion).toBeUndefined();
    expect(page.querySelectorAll('.reveal span.on')).toHaveLength(14);
    expect(page.querySelector('.cards')?.hasAttribute('data-stacked')).toBe(false);
    expect(page.querySelector('.closing')?.hasAttribute('data-rise')).toBe(false);
  });

  it('names the pause control in Russian', async () => {
    await useLocale('ru');
    const page = build();
    expect(page.querySelector('.cast button.pause')?.textContent).toBe('Остановить движение');
    await resetLocale();
  });
});

describe('home in Russian', () => {
  it('has the copy, the reveal and the fan in Russian, with the marked words of the language (H08)', async () => {
    await useLocale('ru');
    const page = home(makeRouter('/'));
    mount(document.body, page);
    expect(page.querySelector('h1')?.textContent).toBe('Реактивный UI прямо на DOM');
    expect(page.querySelector('.lead')?.textContent).toBe(messages.ru.home.lead);
    expect(page.querySelector('.acts a')?.textContent).toBe('Начать');
    expect(page.querySelector('.code-note')?.textContent).toBe('работает на этой странице');
    expect(page.querySelector('.run')?.getAttribute('aria-label')).toBe('Результат');
    expect(page.querySelector('.try-sample')?.textContent).toBe(
      'Пример данных: условные $49 в час.',
    );
    const words = [...page.querySelectorAll('.reveal span')];
    expect(words).toHaveLength(13);
    expect(
      words.filter((word) => word.classList.contains('hot')).map((w) => w.textContent),
    ).toEqual(['только', 'читает.', 'ничего']);
    expect(page.querySelector('.fan h2')?.textContent).toBe(
      'Виджеты, которые сохраняют свой вид на любой странице',
    );
    expect(page.querySelector('.closing h2')?.textContent).toBe('Начать проект');
    const [guide, starter] = [...page.querySelectorAll('.closing .acts a')];
    expect([guide!.textContent, starter!.textContent]).toEqual([
      'Читать руководство',
      'Попробовать стартер',
    ]);
    expect(page.querySelector('.install .code-copy')?.getAttribute('aria-label')).toBe(
      'Копировать в буфер обмена: команда установки',
    );
    await resetLocale();
  });
});

describe('home light (US3.3)', () => {
  let frames: FrameRequestCallback[];
  let seen: ((entries: Partial<IntersectionObserverEntry>[]) => void)[];
  let draws: ReturnType<typeof vi.fn>;
  let lose: ReturnType<typeof vi.fn>;
  let sheet: HTMLStyleElement;

  beforeEach(() => {
    frames = [];
    seen = [];
    draws = vi.fn();
    lose = vi.fn();
    sheet = document.createElement('style');
    sheet.textContent =
      '.cast { --cast-deep: #6b2d12; --cast-mid: #b0651f; --cast-vein: #f2b66b; --cast-light: #c97a2c; --cast-ink: #0b0806; --page: #0b0806; }';
    document.head.append(sheet);
    const context = new Proxy(
      { drawArrays: draws, getExtension: () => ({ loseContext: lose }) },
      {
        get: (target, name) =>
          name in target
            ? target[name as keyof typeof target]
            : typeof name === 'string' && /^[A-Z_]+$/.test(name)
              ? 1
              : () => ({}),
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as RenderingContext,
    );
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
          seen.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
    vi.stubGlobal('cancelAnimationFrame', () => frames.splice(0));
  });

  afterEach(() => {
    sheet.remove();
    localStorage.clear();
  });

  it('shows the canvas only while the program works, takes no pointer event, and hides the CSS lights behind it (A01, M01, M08)', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../../src/styles/site.css')).toString();
    const rule = (selector: string) =>
      css.match(
        new RegExp(`${selector.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')} \\{([^}]*)\\}`),
      )?.[1] ?? '';
    expect(rule('.cast-gl')).toMatch(/pointer-events: none/);
    expect(rule('.cast-gl')).toMatch(/display: none/);
    expect(rule('.cast-gl')).toMatch(/z-index: -1/);
    expect(rule('.cast.has-gl .cast-gl')).toMatch(/display: block/);
    expect(rule('.cast.has-gl .melt')).toMatch(/display: none/);
  });

  const build = () => {
    const page = home(makeRouter('/'));
    mount(document.body, page);
    return page;
  };
  const flush = () => frames.splice(0).forEach((frame) => frame(1000));

  it('shows the canvas and draws while the panel is in the window, and puts the CSS lights back when the page leaves (M01, M08)', () => {
    const page = build();
    const panel = page.querySelector('.cast')!;
    expect(panel.classList.contains('has-gl')).toBe(true);
    seen.forEach((callback) => callback([{ isIntersecting: true }]));
    flush();
    expect(draws).toHaveBeenCalled();
    document.body.replaceChildren();
    expect(panel.classList.contains('has-gl')).toBe(false);
    expect(lose).toHaveBeenCalledTimes(1);
    expect(frames).toHaveLength(0);
  });

  it('draws one still frame at rest when the pause control is pressed, and goes on when it is released (M09, AC-03)', () => {
    const page = build();
    seen.forEach((callback) => callback([{ isIntersecting: true }]));
    flush();
    const control = page.querySelector<HTMLButtonElement>('.cast button.pause')!;
    control.click();
    draws.mockClear();
    flush();
    expect(draws).toHaveBeenCalledTimes(1);
    expect(frames).toHaveLength(0);
    control.click();
    flush();
    expect(frames).toHaveLength(1);
  });

  it('starts paused when the choice was kept: one still frame and no loop (M09)', () => {
    localStorage.setItem('ecmact-site-motion', 'paused');
    build();
    seen.forEach((callback) => callback([{ isIntersecting: true }]));
    flush();
    expect(draws).toHaveBeenCalledTimes(1);
    expect(frames).toHaveLength(0);
  });
});
