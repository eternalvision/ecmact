import { describe, expect, it } from 'vitest';
import { dev } from '@em/devtools/devOn';

describe('devOn', () => {
  it('says that the copy is a development one', () => {
    expect(dev).toBe(true);
  });
});
