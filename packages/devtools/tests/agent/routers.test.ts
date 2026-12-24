import { expect, it } from 'vitest';
import { createRouters } from '@dev/agent/routers';

it('records a router by the signals it handed out', () => {
  const routers = createRouters();
  const source = {};
  routers.record({}, { signals: { location: source } } as never);
  expect(routers.ownerOf(source, () => undefined)).toEqual({
    kind: 'router',
    name: 'router #1',
    member: 'location',
  });
});
