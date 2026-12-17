import { describe, expect, it } from 'vitest';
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
});
