// @vitest-environment happy-dom
import { tags } from 'ecmact';
import { expect, it } from 'vitest';
import { ErrorsTab } from '@dev/panel/tabs/errors';
import { model } from '@dev-tests/panel/model';

it('shows its empty state without a copy too, and not beside a count', () => {
  const { panel, errors } = model();
  const view = tags.div(ErrorsTab(panel));
  expect([...view.querySelectorAll('p, code')].map((part) => part.textContent)).toEqual([
    'No errors',
    'Errors from event listeners, lifecycle hooks and uncaught errors show here.',
    'all good',
  ]);
  errors.value = 2;
  expect(view.textContent).toBe('');
});
