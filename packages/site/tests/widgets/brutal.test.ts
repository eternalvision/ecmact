import { describe, expect, it } from 'vitest';
import {
  brutalCss,
  brutalFace,
  brutalFonts,
  brutalGround,
  brutalInk,
  brutalLoud,
  brutalMono,
  useBrutal,
} from '@site/widgets/brutal';
import { defineRepoPulse } from '@site/widgets/repoPulse';
import { fontFamily } from '@site/widgets/kit';

defineRepoPulse();

describe('the brutal family (L02)', () => {
  it('names white and black with one loud colour, and Archivo Black with Space Mono', () => {
    expect(brutalGround).toBe('#FFFFFF');
    expect(brutalInk).toBe('#000000');
    expect(brutalLoud).toBe('#FFE500');
    expect(brutalFonts).toEqual(['archivo-black', 'space-mono']);
    expect(brutalFace).toContain(fontFamily('archivo-black'));
    expect(brutalFace).toContain('Archivo Black');
    expect(brutalMono).toContain(fontFamily('space-mono'));
    expect(brutalMono).toContain('Space Mono');
  });

  it('draws a black border of 3 pixels, no radius and a hard black shadow with no blur', () => {
    expect(brutalCss).toContain(`border: 3px solid var(--w-fg, ${brutalInk})`);
    expect(brutalCss).toContain('border-radius: var(--w-radius, 0)');
    expect(brutalCss).toContain(`var(--w-shadow, 10px 10px 0 var(--w-fg, ${brutalInk}))`);
    expect(brutalCss).toContain('border-radius: var(--w-control-radius, 0)');
    expect(brutalCss).not.toMatch(/blur|gradient/);
  });

  it('reads the ground, the ink and the faces through the common properties', () => {
    expect(brutalCss).toContain(`var(--w-bg, ${brutalGround})`);
    expect(brutalCss).toContain('var(--w-font,');
  });

  it('gives the page the fonts without throwing, where fonts cannot be loaded', () => {
    expect(() => useBrutal()).not.toThrow();
  });

  it('is the rule that a widget of the family uses: its stylesheet holds the shared text', () => {
    const element = document.createElement('repo-pulse');
    document.body.append(element);
    const rules = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(rules).toContain('solid');
    expect(rules).toContain('10px 10px 0');
    element.remove();
  });
});
