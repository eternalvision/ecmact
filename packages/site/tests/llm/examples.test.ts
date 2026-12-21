import { describe, expect, it } from 'vitest';
import { renderExamples } from '@site/llm/examples';

const example = {
  id: 'exposure',
  title: 'Exposure',
  answers: [],
  description: 'Three signals.',
  page: 'signals',
  group: 'state',
  files: [{ name: 'exposure.ts', source: 'const a = 1;' }],
};

describe('renderExamples', () => {
  it('writes each group with its examples', () => {
    expect(renderExamples([example], ['state', 'requests'])).toBe(`# Examples

## state

<a id="exposure"></a>
### Exposure

Three signals. Guide: [signals](signals.md). Running: https://ecmact.dev/examples#exposure

\`\`\`ts title="exposure.ts"
const a = 1;
\`\`\`

## requests
`);
  });
});
