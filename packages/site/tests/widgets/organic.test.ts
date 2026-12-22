import { describe, expect, it } from 'vitest';
import {
  organicCss,
  organicFace,
  organicFonts,
  organicGround,
  organicInk,
  organicShape,
  useOrganic,
} from '@site/widgets/organic';
import { defineReadMeter } from '@site/widgets/readMeter';
import { fontFamily } from '@site/widgets/kit';

defineReadMeter();

describe('the organic family (L02)', () => {
  it('names earth colours, an uneven round shape in percent and Fraunces', () => {
    expect(organicGround).toBe('#DDE5CF');
    expect(organicInk).toBe('#2F4A2A');
    expect(organicShape).toMatch(/^\d+% \d+% \d+% \d+% \/ \d+% \d+% \d+% \d+%$/);
    expect(organicFonts).toEqual(['fraunces']);
    expect(organicFace).toContain(fontFamily('fraunces'));
    expect(organicFace).toContain('Fraunces');
  });

  it('draws the shape, the ground and the ink with room for the text, and the italic', () => {
    expect(organicCss).toContain(`var(--w-radius, ${organicShape})`);
    expect(organicCss).toContain(`var(--w-bg, ${organicGround})`);
    expect(organicCss).toContain(`var(--w-fg, ${organicInk})`);
    expect(organicCss).toContain('padding: 40px 32px');
    expect(organicCss).toContain('font-style: italic');
  });

  it('gives the page the font without throwing, where fonts cannot be loaded', () => {
    expect(() => useOrganic()).not.toThrow();
  });

  it('is the rule that a widget of the family uses: its stylesheet holds the shared shape', () => {
    const element = document.createElement('read-meter');
    document.body.append(element);
    const rules = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(rules).toContain(organicShape);
    element.remove();
  });
});
