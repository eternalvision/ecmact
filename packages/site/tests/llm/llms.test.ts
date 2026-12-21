import { describe, expect, it } from 'vitest';
import type { DocPage } from '@site/content/types';
import { renderFull, renderIndex } from '@site/llm/llms';

const page = (slug: string, group: DocPage['group']): DocPage => ({
  slug,
  title: slug.toUpperCase(),
  summary: 'See [more](/docs/more).',
  group,
  blocks: [],
});

describe('renderIndex', () => {
  it('writes the groups in order with absolute links', () => {
    const text = renderIndex(
      { description: 'A library.', version: '1.2.3' },
      [page('two', 'Core'), page('one', 'Start')],
      ['Start', 'Core'],
    );
    expect(text).toContain('# ECMact\n\n> A library.\n\nThis is the reference of ecmact 1.2.3.');
    expect(text).toContain(
      '## Start\n\n- [ONE](https://ecmact.dev/llm/one.md): See [more](https://ecmact.dev/llm/more.md).\n\n## Core',
    );
    expect(text).toContain('(https://ecmact.dev/llm/types.md)');
    expect(text).toContain('(https://ecmact.dev/llm/examples.md)');
  });
});

describe('renderFull', () => {
  it('puts each file under its address', () => {
    expect(
      renderFull([
        ['a.md', '# A\n'],
        ['b.md', '# B\n'],
      ]),
    ).toBe('<https://ecmact.dev/llm/a.md>\n\n# A\n\n<https://ecmact.dev/llm/b.md>\n\n# B\n');
  });
});
