import { afterEach, describe, expect, it, vi } from 'vitest';
import { configure } from '@em';
import { resetConfig } from '@em/core/config';
import { captureScope, catchErrors, guard, report } from '@em/core/errors';

afterEach(() => {
  resetConfig();
});

describe('report', () => {
  it('rethrows without a handler', () => {
    const error = new Error('x');
    expect(() => report(error, document.createElement('div'), 'mounted')).toThrow(error);
  });

  it('passes the error to the handler of the element', () => {
    const element = document.createElement('div');
    const handler = vi.fn();
    catchErrors(element, handler);
    report('oops', element, 'event', 'click');
    expect(handler).toHaveBeenCalledWith('oops', { element, phase: 'event', event: 'click' });
  });

  it('finds the nearest handler above, across shadow roots', () => {
    const outer = document.createElement('div');
    const host = document.createElement('div');
    const leaf = document.createElement('span');
    outer.append(host);
    host.attachShadow({ mode: 'open' }).append(leaf);
    const far = vi.fn();
    catchErrors(outer, far);
    report('a', leaf, 'event');
    expect(far).toHaveBeenCalledTimes(1);
    const near = vi.fn();
    catchErrors(host, near);
    report('b', leaf, 'event');
    expect(near).toHaveBeenCalledTimes(1);
    expect(far).toHaveBeenCalledTimes(1);
  });

  it('falls back to the configured handler', () => {
    const onError = vi.fn();
    configure({ onError });
    const element = document.createElement('div');
    report('x', element, 'unmounted');
    expect(onError).toHaveBeenCalledWith('x', { element, phase: 'unmounted', event: undefined });
  });
});

describe('captureScope', () => {
  it('keeps the nearest handler for a report made after the element has left the tree', () => {
    const outer = document.createElement('div');
    const leaf = document.createElement('span');
    outer.append(leaf);
    const handler = vi.fn();
    catchErrors(outer, handler);
    const scope = captureScope(leaf);
    leaf.remove();
    report('a', leaf, 'cleanup', undefined, scope);
    expect(handler).toHaveBeenCalledWith('a', {
      element: leaf,
      phase: 'cleanup',
      event: undefined,
    });
  });

  it('falls back to the configured handler when it kept none', () => {
    const onError = vi.fn();
    configure({ onError });
    const scope = captureScope(document.createElement('span'));
    expect(scope.handler).toBeUndefined();
    guard(
      document.createElement('span'),
      'unmounted',
      () => {
        throw new Error('x');
      },
      scope,
    );
    expect(onError).toHaveBeenCalledTimes(1);
  });
});

describe('guard with a scope', () => {
  it('uses the scope and not the live handler, also when the scope holds none', () => {
    const onError = vi.fn();
    configure({ onError });
    const outer = document.createElement('div');
    const leaf = document.createElement('span');
    outer.append(leaf);
    const live = vi.fn();
    catchErrors(outer, live);
    guard(
      leaf,
      'cleanup',
      () => {
        throw new Error('x');
      },
      { handler: undefined },
    );
    expect(onError).toHaveBeenCalledTimes(1);
    expect(live).not.toHaveBeenCalled();
  });
});

describe('guard', () => {
  it('returns the result of the function', () => {
    expect(guard(document.createElement('div'), 'mounted', () => 5)).toBe(5);
  });

  it('reports an error and returns undefined', () => {
    const element = document.createElement('div');
    const handler = vi.fn();
    catchErrors(element, handler);
    const result = guard(element, 'cleanup', () => {
      throw new Error('bad');
    });
    expect(result).toBeUndefined();
    expect(handler.mock.calls[0][1]).toEqual({ element, phase: 'cleanup', event: undefined });
  });
});
