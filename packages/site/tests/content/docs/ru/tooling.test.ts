import { describe, expect, it } from 'vitest';
import { checkTranslation } from '@tests/content/translation';

describe('docs in Russian: tooling', () => {
  it('has a translation for every string, nothing left in English and no broken links', () => {
    const { page, translated, problems } = checkTranslation('tooling');
    expect(problems).toEqual([]);
    expect(translated.blocks.map((block) => block.type)).toEqual(
      page.blocks.map((block) => block.type),
    );
  });

  it('has the added block', () => {
    expect(
      checkTranslation('tooling').translated.blocks.some((block) =>
        JSON.stringify(block).includes('100%'),
      ),
    ).toBe(true);
  });
});
