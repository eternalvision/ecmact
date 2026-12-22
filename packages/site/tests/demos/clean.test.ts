import { describe, expect, it } from 'vitest';
import { cleanSource } from '@site/demos/clean';
import { cleanSource as fromIndex } from '@site/demos/index';

describe('cleanSource', () => {
  it('removes documentation comments and trims', () => {
    expect(cleanSource('/**\n * Doc.\n */\nexport const a = 1;\n')).toBe('export const a = 1;');
    expect(cleanSource('a /** x */ b')).toBe('a  b');
  });

  it('is the function that the registry re-exports', () => {
    expect(fromIndex).toBe(cleanSource);
  });
});
