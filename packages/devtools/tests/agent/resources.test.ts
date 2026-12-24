import { expect, it } from 'vitest';
import { createResources } from '@dev/agent/resources';

it('records a resource by the signals it handed out', () => {
  const resources = createResources();
  const source = {};
  resources.record({}, { signals: { data: source } } as never);
  expect(resources.ownerOf(source, () => undefined)).toEqual({
    kind: 'resource',
    name: 'resource #1',
    member: 'data',
  });
});
