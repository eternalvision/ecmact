import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdFrames, resetLocale, useLocale } from '@tests/helpers';
import { starterPreview } from '@site/pages/starterPreview';
import { external } from '@site/ui/header';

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
    expect(out.getAttribute('href')).toBe(external.starter);
    expect(out.getAttribute('target')).toBe('_blank');
    expect(out.getAttribute('rel')).toBe('noreferrer');
    const frame = page.querySelector('.frame-box iframe')!;
    expect(asked.mock.calls).toEqual([['/ecmact/starter/']]);
    expect(frame.getAttribute('title')).toBe('The starter app, running live');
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
    expect(page.querySelector('a.starter-out')?.textContent).toContain('Открыть в новой вкладке');
    await resetLocale();
  });
});

describe('the calm view (M06)', () => {
  it('has no animation and no scroll listener', () => {
    const root = resolve(import.meta.dirname, '../..');
    ['src/pages/starterPreview.ts', 'src/ui/starterDialog.ts'].forEach((view) => {
      const source = readFileSync(resolve(root, view), 'utf8');
      expect(source).not.toMatch(/animation|keyframes|requestAnimationFrame|IntersectionObserver/i);
      expect(source).not.toMatch(/['"]scroll['"]|onscroll|scrollend/i);
    });
  });
});
