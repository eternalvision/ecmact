import { describe, expect, it } from 'vitest';
import { slugify } from '@site/lib/dom';

describe('slugify', () => {
  it('lowers the case, joins words with dashes and drops everything else', () => {
    expect(slugify('Content and `children`')).toBe('content-and-children');
    expect(slugify('  --Hello, World!--  ')).toBe('hello-world');
    expect(slugify('???')).toBe('');
  });
});
