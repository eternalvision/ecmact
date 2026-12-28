import { describe, expect, it } from 'vitest';
import {
  tellFailure,
  tellRequest,
  tellResource,
  tellResponse,
  tellStore,
  tellStoreChange,
} from '@em/devtools/data';
import { signal } from '@em/signals/signals';

// What the functions tell a tool is tested at their call sites (US1.4), in a development copy. Here: nothing they do
// without one, or for what a tool was never told of, can throw.
describe('the records of data', () => {
  it('takes a change of a store no tool was told of, and the end of a request that was never sent', () => {
    const attempt = new AbortController().signal;
    const state = signal(0);
    expect(() => {
      tellStoreChange({}, 1, 0);
      tellResponse(attempt, 200);
      tellFailure(attempt, new Error('x'), false, undefined);
      tellStore({}, undefined, state);
      tellResource({}, state, state, signal(false));
      tellRequest(attempt, 'get', '/x');
      tellResponse(attempt, 200);
    }).not.toThrow();
  });
});
