import { expect, it } from 'vitest';
import { transformSource } from '@dev/plugin/transform';

it('changes nothing yet', () => {
  expect(transformSource('const count = signal(0);', '/app/src/a.ts', '/app')).toBeUndefined();
});
