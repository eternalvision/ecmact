import { describe, expect, it } from 'vitest';
import { grainFragment, grainNoise, grainTokens, grainVertex } from '@site/lib/grainShader';

describe('the grain gradient', () => {
  it('has the shared noise, a grain under the cap, a pointer and no colour of its own', () => {
    expect(grainFragment).toContain(grainNoise);
    expect(grainNoise).toContain('float snoise(vec2 v)');
    expect(grainVertex).toContain('gl_Position');
    expect(grainFragment).toContain('fract(sin(');
    expect(grainFragment).toContain(
      'lin *= uCap * (1.0 - exp(-lum / (uCap * 1.6))) / max(lum, 0.00001)',
    );
    expect(grainFragment).toContain('uniform vec2 uPointer');
    expect(grainFragment).toContain('#error');
    expect(grainFragment).not.toMatch(/#[0-9a-f]{6}/i);
  });

  it('declares a colour uniform for each token it names', () => {
    grainTokens.forEach(([uniform, token]) => {
      expect(grainFragment).toContain(`uniform vec3 ${uniform};`);
      expect(token).toMatch(/^--cast-/);
    });
  });
});
