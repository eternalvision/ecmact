import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdFrames, resetLocale, useLocale } from '@tests/helpers';
import { starterPreview } from '@site/pages/starterPreview';

beforeEach(() => {
  vi.stubEnv('BASE_URL', '/ecmact/');
  asked = holdFrames();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  document.body.replaceChildren();
});

let asked: ReturnType<typeof holdFrames>;

describe('starterPreview (L05)', () => {
  it('is the main region with a heading, the same link to a new tab and the frame', () => {
    const page = starterPreview();
    expect(page.localName).toBe('main');
    expect(page.querySelector('h1')?.textContent).toBe('Starter');
    const out = page.querySelector('a.starter-out')!;
    expect(out.getAttribute('href')).toBe('/ecmact/starter/');
    expect(out.getAttribute('target')).toBe('_blank');
    expect(out.getAttribute('rel')).toBe('noreferrer');
    const frame = page.querySelector('.frame-box iframe')!;
    expect(asked.mock.calls).toEqual([['/ecmact/starter/']]);
    expect(frame.getAttribute('title')).toBe('The starter app, running live');
  });

  it('sets the command in the lead, and shows it as an install line with a copy button (W14)', () => {
    const page = starterPreview();
    expect(page.querySelector('.lead')?.textContent).toBe(
      'The app that npm create ecmact@latest makes, running live.',
    );
    expect(page.querySelector('.lead code')?.textContent).toBe('npm create ecmact@latest');
    expect(page.querySelector('.install code')?.textContent).toBe('$ npm create ecmact@latest');
    expect(page.querySelector('.install button.code-copy')).not.toBeNull();
  });

  it('is loaded when its frame answers with a page it can read, and has no key to listen to', () => {
    const page = starterPreview();
    Object.defineProperty(page.querySelector('iframe')!, 'contentDocument', {
      value: document,
      configurable: true,
    });
    page.querySelector('iframe')!.dispatchEvent(new Event('load'));
    expect(page.dataset.state).toBe('loaded');
  });

  it('says that the frame did not load, with a way out', () => {
    const page = starterPreview();
    page.querySelector('iframe')!.dispatchEvent(new Event('error'));
    expect(page.querySelector('.starter-failed')).not.toBeNull();
    expect(page.dataset.state).toBe('failed');
  });

  it('is in Russian when the language is', async () => {
    await useLocale('ru');
    const page = starterPreview();
    expect(page.querySelector('h1')?.textContent).toBe('Стартер');
    expect(page.querySelector('.lead')?.textContent).toBe(
      'Приложение, которое создаёт npm create ecmact@latest, запущенное вживую.',
    );
    expect(page.querySelector('a.starter-out')?.textContent).toContain('Открыть в новой вкладке');
    await resetLocale();
  });
});
