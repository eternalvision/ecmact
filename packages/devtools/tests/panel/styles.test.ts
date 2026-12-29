import { expect, it } from 'vitest';
import { panelStyles } from '@dev/panel/styles';

it('takes its colours and fonts from the tokens of the host and draws no box of its own element', () => {
  expect(panelStyles).toContain('display: contents');
  expect(panelStyles).toContain('background: var(--panel)');
  expect(panelStyles).not.toContain('@font-face');
});

it('fits the viewport beside the corner of the indicator, and appears without motion when that is asked', () => {
  expect(panelStyles).toContain('max-width: calc(100% - 48px');
  expect(panelStyles).toContain('max-height: calc(100% - 108px');
  for (const side of ["[data-corner^='top']", "[data-corner$='right']"]) {
    expect(panelStyles).toContain(side);
  }
  expect(panelStyles).toMatch(/prefers-reduced-motion: reduce\)[^}]*\.panel \{\s*animation: none/);
});
