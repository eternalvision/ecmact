import { describe, expect, it } from 'vitest';
import { grainNoise, grainTokens } from '@site/lib/grainShader';
import { skyFragment } from '@site/lib/skyShader';

describe('the smoke ring', () => {
  it('has the shared noise, a ring under the cap, the colours of the grain and none of its own', () => {
    expect(skyFragment).toContain(grainNoise);
    expect(skyFragment).toContain('float ring =');
    expect(skyFragment).toContain('if (lum > knee)');
    expect(skyFragment).toContain('#error');
    expect(skyFragment).not.toMatch(/#[0-9a-f]{6}/i);
    grainTokens.forEach(([uniform]) => expect(skyFragment).toContain(`uniform vec3 ${uniform};`));
  });
});
