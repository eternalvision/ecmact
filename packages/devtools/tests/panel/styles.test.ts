import { expect, it } from 'vitest';
import { panelStyles } from '@dev/panel/styles';

it('takes its colours and fonts from the tokens of the host and draws no box of its own element', () => {
  expect(panelStyles).toContain('display: contents');
  expect(panelStyles).toContain('background: var(--panel)');
  expect(panelStyles).not.toContain('@font-face');
});
