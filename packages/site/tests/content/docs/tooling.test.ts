import { describe, expect, it } from 'vitest';
import { page } from '@site/content/docs/tooling';
import { validatePage } from '@tests/content/validate';

describe('docs: tooling', () => {
  it('is a valid page with working demos, links and tables', () => {
    expect(validatePage(page, 'tooling')).toEqual([]);
  });

  it('says in one sentence that the tests cover 100% and the gate fails below it', () => {
    const sentences = page.blocks.flatMap((block) => (block.type === 'p' ? [block.text] : []));
    const fact = sentences.filter((text) => text.includes('100%'));
    expect(fact).toHaveLength(1);
    expect(fact[0]).toMatch(/library/);
    expect(fact[0]).toMatch(/site/);
    expect(fact[0]).toMatch(/`npm test` fails/);
  });

  it('links the index and the full text of the reference for language models', () => {
    const text = page.blocks.flatMap((block) => (block.type === 'p' ? [block.text] : [])).join(' ');
    expect(text).toContain('](https://ecmact.dev/llms.txt)');
    expect(text).toContain('](https://ecmact.dev/llms-full.txt)');
  });
});
