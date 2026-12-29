import { describe, expect, it } from 'vitest';
import { apiNames } from '@site/content/api';
import { page } from '@site/content/docs/routing';
import { validatePage } from '@tests/content/validate';

describe('docs: routing', () => {
  it('is a valid page with working demos, links and tables', () => {
    expect(validatePage(page, 'routing')).toEqual([]);
  });

  it('has a whole-app sample, before the next step, whose imports are exports of the library', () => {
    const index = page.blocks.findIndex(
      (block) => block.type === 'h2' && block.text === 'A whole app with ECMact',
    );
    expect(index).toBeGreaterThan(0);
    const next = page.blocks.findIndex(
      (block) => block.type === 'h2' && block.text === 'Next step',
    );
    expect(next).toBeGreaterThan(index);
    const sample = page.blocks.slice(index, next).find((block) => block.type === 'code');
    expect(sample?.type === 'code' ? sample.title : '').toBe('src/main.ts');
    const source = sample?.type === 'code' ? sample.code : '';
    const imported = /import \{([^}]*)\} from 'ecmact'/.exec(source)?.[1] ?? '';
    const names = imported.split(',').flatMap((name) => name.trim() || []);
    expect(names).toEqual(expect.arrayContaining(['createRouter', 'createStore', 'createHttp']));
    expect(apiNames()).toEqual(expect.arrayContaining(names));
  });
});
