import { expect, it } from 'vitest';

it('marks the document of the shell when its entry runs', async () => {
  await import('@play/main');

  expect(document.body.dataset.ready).toBe('true');
});
