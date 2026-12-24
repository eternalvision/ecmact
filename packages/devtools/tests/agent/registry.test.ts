import { expect, it } from 'vitest';
import { createRegistry } from '@dev/agent/registry';

it('answers the owner of a signal by its given name, its mark or its number', () => {
  const registry = createRegistry('store');
  const [a, b, c] = [{}, {}, {}];
  const [first, second] = [{}, {}];
  registry.add(first, { state: a }, 'prefs');
  registry.add(second, { state: b });
  expect(registry.ownerOf(a, () => 'other')).toEqual({
    kind: 'store',
    name: 'prefs',
    member: 'state',
  });
  expect(registry.ownerOf(b, () => 'user')?.name).toBe('user');
  expect(registry.ownerOf(b, () => undefined)?.name).toBe('store #2');
  expect(registry.ownerOf(c, () => undefined)).toBeUndefined();
  registry.remove(second);
  registry.remove({});
  expect(registry.ownerOf(b, () => undefined)).toBeUndefined();
});
