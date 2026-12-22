import { describe, expect, it } from 'vitest';
import {
  hiTechCss,
  hiTechFace,
  hiTechFonts,
  hiTechGround,
  hiTechNeon,
  useHiTech,
} from '@site/widgets/hiTech';
import { defineUptimeBar } from '@site/widgets/uptimeBar';
import { fontFamily } from '@site/widgets/kit';

defineUptimeBar();

describe('the hi-tech family (L02)', () => {
  it('names a near-black ground, one neon hue and Chakra Petch', () => {
    expect(hiTechGround).toBe('#05080A');
    expect(hiTechNeon).toBe('#3CF0FF');
    expect(hiTechFonts).toEqual(['chakra-petch']);
    expect(hiTechFace).toContain(fontFamily('chakra-petch'));
    expect(hiTechFace).toContain('Chakra Petch');
  });

  it('draws the ground, the neon, the scan lines and the brackets on three corners, and keeps the fourth free', () => {
    expect(hiTechCss).toContain(`var(--w-bg, ${hiTechGround})`);
    expect(hiTechCss).toContain(`var(--w-accent, ${hiTechNeon})`);
    expect(hiTechCss).toContain('repeating-linear-gradient');
    expect(hiTechCss.match(/ no-repeat/g)).toHaveLength(6);
    expect(hiTechCss).not.toMatch(/right 10px top/);
    expect(hiTechCss).toContain('pointer-events: none');
  });

  it('gives the page the font without throwing, where fonts cannot be loaded', () => {
    expect(() => useHiTech()).not.toThrow();
  });

  it('is the rule that a widget of the family uses: its stylesheet holds the shared text', () => {
    const element = document.createElement('uptime-bar');
    document.body.append(element);
    const rules = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(rules).toContain('repeating-linear-gradient');
    expect(rules).toContain('#05080A');
    element.remove();
  });
});
