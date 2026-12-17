import { describe, expect, it } from 'vitest';
import { anchorIds } from '@site/lib/anchors';
import { checkTranslation } from '@tests/content/translation';

describe('docs in Russian: routing', () => {
  it('has a translation for every string, nothing left in English and no broken links', () => {
    const { page, translated, problems } = checkTranslation('routing');
    expect(problems).toEqual([]);
    expect(translated.blocks.map((block) => block.type)).toEqual(
      page.blocks.map((block) => block.type),
    );
  });

  it('has the added block', () => {
    expect(
      checkTranslation('routing').translated.blocks.some((block) =>
        JSON.stringify(block).includes('Целое приложение'),
      ),
    ).toBe(true);
  });

  it('keeps the Russian heading ids of today and gives the new section its own', () => {
    const headings = checkTranslation('routing').translated.blocks.flatMap((block) =>
      block.type === 'h2' || block.type === 'h3' ? [block.text] : [],
    );
    expect(anchorIds(headings)).toEqual([
      'section',
      'outlet',
      'section-2',
      'section-3',
      'ecmact',
      'section-4',
    ]);
  });
});
