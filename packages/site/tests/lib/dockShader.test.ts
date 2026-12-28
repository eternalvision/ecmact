import { describe, expect, it } from 'vitest';
import { dockFragment, dockTokens } from '@site/lib/dockShader';
import { castNoise } from '@site/lib/motion';

describe('the shader of the dock', () => {
  it('has the shared noise, a grain under the cap, a pointer and no colour of its own', () => {
    expect(dockFragment).toContain(castNoise);
    expect(dockFragment).toContain('fract(sin(');
    expect(dockFragment).toContain('lin *= min(1.0, uCap / max(lum, 0.00001))');
    expect(dockFragment).toContain('uniform vec2 uPointer');
    expect(dockFragment).toContain('#error');
    expect(dockFragment).not.toMatch(/#[0-9a-f]{6}/i);
  });

  it('declares a colour uniform for each token it names', () => {
    dockTokens.forEach(([uniform, token]) => {
      expect(dockFragment).toContain(`uniform vec3 ${uniform};`);
      expect(token).toMatch(/^--cast-/);
    });
  });
});
