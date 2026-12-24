import { expect, it } from 'vitest';
import { createStores } from '@dev/agent/stores';

it('records a store by the signals it handed out', () => {
  const stores = createStores();
  const source = {};
  stores.record({}, { signals: { state: source } } as never);
  expect(stores.ownerOf(source, () => undefined)).toEqual({
    kind: 'store',
    name: 'store #1',
    member: 'state',
  });
});
