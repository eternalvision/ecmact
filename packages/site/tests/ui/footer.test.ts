import { afterEach, describe, expect, it } from 'vitest';
import { disposeRouters, makeRouter, resetLocale, useLocale } from '@tests/helpers';
import { Footer } from '@site/ui/footer';

afterEach(() => {
  disposeRouters();
  document.body.replaceChildren();
});

describe('Footer', () => {
  it('links to the guide, the building blocks and the project', () => {
    const footer = Footer(makeRouter('/'));
    document.body.append(footer);
    expect(footer.localName).toBe('footer');
    expect(footer.querySelectorAll('.footer-grid > div')).toHaveLength(4);
    const titles = [...footer.querySelectorAll('strong')].map((s) => s.textContent);
    expect(titles).toEqual(['ECMact', 'Learn', 'Build', 'Project']);
    const hrefs = [...footer.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('https://github.com/eternalvision/ecmact/tree/main/packages/site');
    expect(hrefs).toContain('https://www.npmjs.com/package/ecmact');
    expect(hrefs.some((href) => href?.endsWith('/docs/routing'))).toBe(true);
  });

  it('keeps every link of the sheet, npm among them, in order (C04)', () => {
    const footer = Footer(makeRouter('/'));
    const groups = [...footer.querySelectorAll('.footer-grid > div')].map((group) =>
      [...group.querySelectorAll('a')].map((a) => a.textContent),
    );
    expect(groups).toEqual([
      ['Read its source.'],
      ['Getting started', 'Components', 'Signals', 'Examples'],
      ['Routing', 'State management', 'HTTP client', 'Widgets'],
      ['GitHub', 'npm', 'Issues', 'Security'],
    ]);
  });

  it('loads nothing from another origin (C04)', () => {
    const footer = Footer(makeRouter('/'));
    expect(footer.querySelectorAll('img, iframe, script, link, source, video, audio')).toHaveLength(
      0,
    );
    expect(footer.querySelectorAll('[src], [srcset]')).toHaveLength(0);
  });
});

describe('Footer in Russian', () => {
  it('has the headings in Russian', async () => {
    await useLocale('ru');
    const footer = Footer(makeRouter('/'));
    expect([...footer.querySelectorAll('strong')].map((s) => s.textContent)).toEqual([
      'ECMact',
      'Изучать',
      'Строить',
      'Проект',
    ]);
    await resetLocale();
  });
});
