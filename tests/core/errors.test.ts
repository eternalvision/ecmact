import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { configure } from '@em';
import { resetConfig } from '@em/core/config';
import { captureScope, catchErrors, guard, report } from '@em/core/errors';
import { development, loadCopy, tool } from '@tests/devtools/reportsCopy';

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

describe.runIf(development)('the error records', () => {
  let copy: Awaited<ReturnType<typeof loadCopy>>;
  beforeAll(async () => {
    if (development) copy = await loadCopy();
  });
  beforeEach(() => {
    tool.reset();
    copy.warnings.resetWarnings();
  });
  afterEach(() => vi.restoreAllMocks());

  const phases = ['mounted', 'unmounted', 'cleanup', 'event'] as const;

  // AC-01
  it.each(phases)('tells of an error in the %s phase before its handler runs', (phase) => {
    const element = document.createElement('div');
    const event = phase === 'event' ? 'click' : undefined;
    const error = new Error(phase);
    let seen = 0;
    copy.errors.catchErrors(element, () => void (seen = tool.records.length));
    copy.errors.report(error, element, phase, event);
    expect(tool.records).toStrictEqual([
      ['error', error, { element, phase, event, handled: true }],
    ]);
    expect(seen).toBe(1);
    expect(tool.records[0]![1]).toBe(error);
    expect((tool.records[0]![2] as { element: Element }).element).toBe(element);
  });

  // AC-01, K11: without a handler the same error leaves, as before
  it.each(phases)('tells of an error in the %s phase that nothing takes', (phase) => {
    const element = document.createElement('div');
    const event = phase === 'event' ? 'click' : undefined;
    const error = new Error(phase);
    expect(() => copy.errors.report(error, element, phase, event)).toThrow(error);
    expect(tool.records).toStrictEqual([
      ['error', error, { element, phase, event, handled: false }],
    ]);
  });

  // AC-01: each phase as the library itself reports it
  it('tells of each error of a real component once, in its phase', async () => {
    const errors = ['mounted', 'event', 'cleanup', 'unmounted'].map((phase) => new Error(phase));
    const [mounted, event, cleanup, unmounted] = errors;
    /** Makes a hook that throws. */
    const fail = (error: unknown) => () => {
      throw error;
    };
    const button = copy.library.tags.button({ onclick: fail(event) }, 'go');
    copy.library.configure({ onError: () => {} });
    const card = copy.library.em.ReportedCard(
      {
        mounted: fail(mounted),
        unmounted: fail(unmounted),
      },
      button,
    );
    const stopping = copy.library.em.ReportedCleanup({ mounted: () => fail(cleanup) }, 'x');
    document.body.append(card, stopping);
    button.click();
    card.remove();
    stopping.remove();
    await new Promise((done) => setTimeout(done, 0));
    expect(
      tool.records.map((entry) => [entry[1], (entry[2] as { phase: string }).phase]),
    ).toStrictEqual([
      [mounted, 'mounted'],
      [event, 'event'],
      [unmounted, 'unmounted'],
      [cleanup, 'cleanup'],
    ]);
    tool.records.forEach((entry, index) =>
      expect(entry[1]).toBe([mounted, event, unmounted, cleanup][index]),
    );
    copy.library.configure({ onError: undefined });
  });

  it('counts the handler of the configuration', () => {
    const element = document.createElement('div');
    copy.library.configure({ onError: () => {} });
    copy.errors.report('oops', element, 'mounted');
    expect(tool.records[0]![2]).toMatchObject({ handled: true });
    copy.library.configure({ onError: undefined });
  });

  // AC-66
  it('subscribes the running effect to nothing a tool reads', () => {
    const element = document.createElement('div');
    const other = copy.library.signal(0);
    copy.errors.catchErrors(element, () => {});
    let read: number | undefined;
    tool.on.error = () => void (read = other.value);
    let runs = 0;
    const stop = copy.library.effect(() => {
      runs++;
      copy.errors.report('x', element, 'mounted');
    });
    expect(read).toBe(0);
    other.value = 1;
    expect(runs).toBe(1);
    stop();
  });

  // AC-03
  it('keeps the handling when the member throws, and warns once', () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const element = document.createElement('div');
    const handler = vi.fn();
    copy.errors.catchErrors(element, handler);
    tool.on.error = () => {
      throw new Error('broken tool');
    };
    copy.errors.report('a', element, 'mounted');
    copy.errors.report('b', element, 'mounted');
    expect(handler).toHaveBeenCalledTimes(2);
    expect(log).toHaveBeenCalledTimes(1);
  });
});
