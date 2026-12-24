import { describe, expect, it } from 'vitest';
import { dev } from '@em/devtools/devOff';

describe('devOff', () => {
  it('says that the copy is a production one', () => {
    expect(dev).toBe(false);
  });
});
