// @vitest-environment happy-dom
import { tags } from 'ecmact';
import { expect, it } from 'vitest';
import { needsCopy } from '@dev/panel/empty';
import { SignalsTab } from '@dev/panel/tabs/signals';
import { model } from '@dev-tests/panel/model';

it('needs an attached copy, and with one shows the empty state of the board', () => {
  const { panel, versions } = model();
  const view = tags.div(SignalsTab(panel));
  expect(view.textContent).toBe(needsCopy);
  versions.value = ['3.3.0'];
  expect([...view.querySelectorAll('p, code')].map((part) => part.textContent)).toEqual([
    'No signals yet',
    'A signal shows here once it is created.',
    'const count = signal(0)',
  ]);
});
