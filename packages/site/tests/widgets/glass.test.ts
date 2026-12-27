import { describe, expect, it } from 'vitest';
import {
  glassAccent,
  glassCss,
  glassFace,
  glassFonts,
  glassMono,
  glassTones,
  useGlass,
} from '@site/widgets/glass';
import { fontFamily } from '@site/widgets/kit';
import { masksOutsideSupports, movesOutsideMotionBlock, without } from '@tests/widgetGuards';

const supports = '@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))';
const reduced = '@media (prefers-reduced-transparency: reduce)';
/** The declarations of the first rule of a selector in a piece of the sheet. */
const rule = (css: string, selector: string) => {
  const open = `${selector} {`;
  const start = css.indexOf(open);
  expect(start, selector).toBeGreaterThanOrEqual(0);
  return css.slice(start + open.length, css.indexOf('}', start));
};
const light = `:host(:is([tone='light'], [data-tone='light']))`;
const lightGlass = `${light} .glass`;
const block = (head: string) => {
  const rest = without(glassCss, `${head} {`);
  return glassCss.slice(
    glassCss.indexOf(head),
    glassCss.length - (rest.length - glassCss.indexOf(head)),
  );
};

describe('the glass (E01)', () => {
  it('names the accent, Inter Tight for text and JetBrains Mono for labels', () => {
    expect(glassAccent).toBe('#5FE3FF');
    expect(glassFonts).toEqual(['inter-tight', 'jetbrains-mono']);
    expect(glassFace).toContain(fontFamily('inter-tight'));
    expect(glassMono).toContain(fontFamily('jetbrains-mono'));
  });

  it('draws the translucent gradient, the light border and the inner highlight of the board', () => {
    expect(glassCss).toContain('linear-gradient(160deg, #ffffff1c, #ffffff10 70%)');
    expect(glassCss).toContain('border: 1px solid #ffffff3d');
    expect(glassCss).toContain('inset 0 1px 0 #ffffff66, inset 0 -1px 0 #ffffff14');
  });

  it('blurs 22 pixels and saturates 170%, with and without the prefix, inside @supports', () => {
    const filter = 'backdrop-filter: blur(var(--w-glass-blur, 22px)) saturate(170%);';
    expect(block(supports)).toContain(`-webkit-${filter}`);
    expect(block(supports)).toContain(`      ${filter}`);
    expect(masksOutsideSupports(glassCss)).toBe(false);
  });

  it('gives the page its fonts without throwing, and moves nothing', () => {
    expect(() => useGlass()).not.toThrow();
    expect(movesOutsideMotionBlock(glassCss)).toBe(false);
  });
});

describe('the two tones (E03, AC-03)', () => {
  it('holds the colours and the floor that were measured (AC-02)', () => {
    expect(glassTones.dark).toEqual({
      base: '7 16 22',
      floor: 0.84,
      ink: '#F2FBFF',
      muted: '#D6EEF5B3',
      accent: '#5FE3FF',
      hover: '#ffffff26',
    });
    expect(glassTones.light).toEqual({
      base: '255 255 255',
      floor: 0.74,
      ink: '#0B1A22',
      muted: '#33454F',
      accent: '#00566A',
      hover: '#0000000f',
    });
  });

  it('draws dark by default and light under tone="light"', () => {
    expect(rule(glassCss, '  :host')).toContain('--glass-ink: #F2FBFF;');
    expect(rule(glassCss, light)).toContain('--glass-ink: #0B1A22;');
  });

  it('keeps the tint of each tone at its floor at least, and lets --w-glass-tint only add to it', () => {
    for (const [selector, base, floor] of [
      ['.glass', '7 16 22', 0.84],
      [lightGlass, '255 255 255', 0.74],
    ] as const) {
      const declarations = rule(block(supports), selector);
      expect(declarations).toContain(`background-color: rgb(${base} / ${floor});`);
      expect(declarations).toContain(
        `rgb(${base} / calc((max(var(--w-glass-tint, 0), ${floor}) - ${floor}) / (1 - ${floor})))`,
      );
    }
    expect(glassCss).not.toContain('--glass-floor');
  });

  it('marks the focus of a button with the accent', () => {
    expect(rule(glassCss, '.gbtn:focus-visible')).toContain(
      'outline: 2px solid var(--glass-accent);',
    );
  });
});

describe('the glass of the board (attribute clear)', () => {
  const clear = `:host([clear]:not([tone='light'], [data-tone='light'])) .glass`;

  it('has no tint but the one that --w-glass-tint adds, for the dark tone, inside @supports', () => {
    expect(block(supports)).toContain(`${clear} {`);
    expect(block(supports)).toContain('background-color: transparent;');
    expect(block(supports)).toContain('rgb(7 16 22 / var(--w-glass-tint, 0))');
    expect(without(glassCss, `${supports} {`)).not.toContain('clear');
  });

  it('gives way to the opaque surface of a visitor who asks for less transparency', () => {
    expect(block(reduced)).toContain(`.glass, ${clear} {`);
    expect(block(supports).indexOf(reduced)).toBeGreaterThan(block(supports).indexOf(`${clear} {`));
  });
});

describe('the opaque surface (E04, AC-04)', () => {
  const outside = without(glassCss, `${supports} {`);

  it('is the surface without a backdrop filter', () => {
    expect(rule(outside, '.glass')).toContain('background-color: rgb(7 16 22);');
    expect(rule(outside, lightGlass)).toContain('background-color: rgb(255 255 255);');
    expect(outside).not.toContain('backdrop-filter');
  });

  it('is the surface for a visitor who asks for less transparency, after the rule of the glass', () => {
    expect(block(reduced)).toContain('background-color: rgb(7 16 22);');
    expect(rule(block(reduced), lightGlass)).toContain('background-color: rgb(255 255 255);');
    expect(block(reduced)).toContain(' -webkit-backdrop-filter: none;');
    expect(block(reduced)).toContain(' backdrop-filter: none;');
    expect(block(supports).indexOf(reduced)).toBeGreaterThan(
      block(supports).indexOf('saturate(170%)'),
    );
  });
});
