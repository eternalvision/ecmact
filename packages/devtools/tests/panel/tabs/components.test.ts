// @vitest-environment happy-dom
import { tags } from 'ecmact';
import { expect, it } from 'vitest';
import { needsCopy } from '@dev/panel/empty';
import { ComponentsTab } from '@dev/panel/tabs/components';
import { model } from '@dev-tests/panel/model';

it('needs an attached copy, and with one shows the empty state of the board', () => {
  const { panel, versions } = model();
  const view = tags.div(ComponentsTab(panel));
  expect(view.textContent).toBe(needsCopy);
  versions.value = ['3.3.0'];
  expect([...view.querySelectorAll('p, code')].map((part) => part.textContent)).toEqual([
    'Nothing mounted yet',
    'Components show here once mount() runs.',
    "mount('#app', App())",
  ]);
});
