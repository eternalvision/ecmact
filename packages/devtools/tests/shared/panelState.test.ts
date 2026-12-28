import { describe, expect, it } from 'vitest';
import { readPanelState } from '@dev/shared/panelState';

describe('the kept state of the panel', () => {
  it.each([
    [null, { open: false, tab: 'components' }],
    ['not json', { open: false, tab: 'components' }],
    ['null', { open: false, tab: 'components' }],
    ['7', { open: false, tab: 'components' }],
    ['{"open":true,"tab":"signals"}', { open: true, tab: 'signals' }],
    ['{"open":"yes","tab":"network"}', { open: false, tab: 'components' }],
  ])('reads %s', (text, state) => {
    expect(readPanelState(text)).toEqual(state);
  });
});
