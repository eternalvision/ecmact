import { describe, expect, it } from 'vitest';
import type { DocPage } from '@site/content/types';
import { fence, renderPage } from '@site/llm/page';

const demos = [{ id: 'exposure', title: 'Exposure', answers: ['counter'] }];

const page: DocPage = {
  slug: 'made',
  title: 'Made',
  summary: 'About [signals](/docs/signals).',
  group: 'Core',
  blocks: [
    { type: 'h2', text: 'Using `signal`' },
    { type: 'p', text: 'Read [this](/docs/signals#write).' },
    { type: 'ul', items: ['one', 'two'] },
    { type: 'ol', items: ['first', 'second'] },
    { type: 'h3', text: 'Using `signal`' },
    { type: 'code', language: 'ts', code: 'const a = 1;', title: 'main.ts' },
    { type: 'code', language: 'bash', code: 'npm i' },
    { type: 'callout', tone: 'warning', text: 'Careful.' },
    { type: 'table', head: ['Name', 'Type'], rows: [['`a`', '`string | number`']] },
    { type: 'demo', id: 'counter' },
    { type: 'demo', id: 'nothing' },
  ],
};

describe('renderPage', () => {
  it('writes every block', () => {
    expect(renderPage(page, demos)).toBe(`# Made

> About [signals](signals.md).

<a id="using-signal"></a>
## Using \`signal\`

Read [this](signals.md#write).

- one
- two

1. first
2. second

<a id="using-signal-2"></a>
### Using \`signal\`

\`\`\`ts title="main.ts"
const a = 1;
\`\`\`

\`\`\`bash
npm i
\`\`\`

> **Warning.** Careful.

| Name | Type |
| --- | --- |
| \`a\` | \`string \\| number\` |

[Example: Exposure](examples.md#exposure)

Example: \`nothing\`
`);
  });

  it('links with a base where one is given', () => {
    const full = renderPage(page, demos, 'https://ecmact.dev/llm/');
    expect(full).toContain('](https://ecmact.dev/llm/signals.md#write)');
    expect(full).toContain('](https://ecmact.dev/llm/examples.md#exposure)');
  });
});

describe('a table cell', () => {
  it('keeps a backslash and a pipe of the text', () => {
    const made: DocPage = {
      ...page,
      blocks: [{ type: 'table', head: ['Key'], rows: [['a \\ b | c `\\n`']] }],
    };
    expect(renderPage(made, demos)).toContain('| a \\\\ b \\| c `\\n` |');
  });
});

describe('fence', () => {
  it('is longer than the backticks inside', () => {
    expect(fence('text', '```\ncode\n```')).toBe('````text\n```\ncode\n```\n````');
  });
});
