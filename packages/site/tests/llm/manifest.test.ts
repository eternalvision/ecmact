import { describe, expect, it } from 'vitest';
import { overBudget, renderManifest } from '@site/llm/manifest';

describe('overBudget', () => {
  it('names a file over its budget with its size and the budget', () => {
    expect(
      overBudget([
        { path: 'signals.md', bytes: 40 * 1024 + 1 },
        { path: 'llms.txt', bytes: 12 * 1024 + 1 },
        { path: 'types.md', bytes: 200 * 1024 },
      ]),
    ).toEqual([
      'llm/signals.md is 40961 bytes, over its budget of 40960',
      'llm/llms.txt is 12289 bytes, over its budget of 12288',
    ]);
  });
});

describe('renderManifest', () => {
  it('lists the files by path', () => {
    const file = (path: string) => ({ path, bytes: 1, sha256: 'x' });
    expect(JSON.parse(renderManifest('1.0.0', [file('b'), file('a')]))).toEqual({
      package: 'ecmact',
      version: '1.0.0',
      files: [file('a'), file('b')],
    });
  });
});
