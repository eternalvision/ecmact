import { describe, expect, expectTypeOf, it } from 'vitest';
import type { ErrorInfo } from '@em/core/config';
import type { HttpErrorCode } from '@em/http/error';
import type { RouterLocation } from '@em/router/router';
import type { ReadonlySignal } from '@em/signals/signals';
import type { DevtoolsHook, DevtoolsInspect, DevtoolsTap } from '@em/types/devtools';

describe('the types of the hook', () => {
  it('lets a tool implement the hook with any part of the tap', () => {
    const hook: DevtoolsHook = {
      protocol: 1,
      attach: (copy) => {
        expectTypeOf(copy.version).toBeString();
        expectTypeOf(copy.inspect).toEqualTypeOf<DevtoolsInspect>();
        return {
          signal: (_source, info) => expectTypeOf(info.kind).toEqualTypeOf<'signal' | 'computed'>(),
          navigation: (_router, info) =>
            expectTypeOf(info.kind).toEqualTypeOf<'load' | 'push' | 'replace' | 'pop'>(),
        };
      },
    };
    expect(hook.protocol).toBe(1);
  });

  it('refuses a tap with a misspelled member', () => {
    // @ts-expect-error -- `signl` is not a member of the tap
    const tap: DevtoolsTap = { signl: () => {} };
    expect(tap).toBeDefined();
  });

  it('passes each member what section 7 names', () => {
    /** The arguments of a member of the tap. */
    type Args<K extends keyof DevtoolsTap> = Parameters<NonNullable<DevtoolsTap[K]>>;
    expectTypeOf<Args<'change'>>().toEqualTypeOf<[source: object]>();
    expectTypeOf<Args<'component'>[1]>().toEqualTypeOf<{
      kind: 'component' | 'widget';
      props?: object;
      attributes?: readonly string[];
    }>();
    expectTypeOf<Args<'mount'>>().toEqualTypeOf<
      [container: Element, info: { target: string | Element }]
    >();
    expectTypeOf<Args<'error'>[1]>().toEqualTypeOf<ErrorInfo & { handled: boolean }>();
    expectTypeOf<Args<'store'>[1]>().toEqualTypeOf<{
      name?: string;
      signals: { state: ReadonlySignal<unknown> };
    }>();
    expectTypeOf<Args<'storeChange'>[1]>().toEqualTypeOf<{ state: unknown; previous: unknown }>();
    expectTypeOf<Args<'router'>[1]>().toEqualTypeOf<{
      signals: { location: ReadonlySignal<RouterLocation>; match: ReadonlySignal<unknown> };
    }>();
    expectTypeOf<Args<'navigation'>[1]>().toEqualTypeOf<{
      kind: 'load' | 'push' | 'replace' | 'pop';
      location: RouterLocation;
      match?: { pattern: string; params: Record<string, string> };
    }>();
    expectTypeOf<Args<'resource'>[1]>().toEqualTypeOf<{
      signals: {
        data: ReadonlySignal<unknown>;
        error: ReadonlySignal<unknown>;
        loading: ReadonlySignal<boolean>;
      };
    }>();
    expectTypeOf<Args<'request'>[0]>().toEqualTypeOf<{
      id: number;
      phase: 'start' | 'end';
      method: string;
      url: string;
      status?: number;
      code?: HttpErrorCode;
      duration?: number;
    }>();
    expectTypeOf<ReturnType<DevtoolsInspect['read']>>().toEqualTypeOf<{
      value: unknown;
      state: 'fresh' | 'stale' | 'never';
    }>();
    expectTypeOf<ReturnType<DevtoolsInspect['readers']>>().toEqualTypeOf<{
      nodes: Node[];
      sources: object[];
      effects: number;
    }>();
    expectTypeOf<ReturnType<DevtoolsInspect['sources']>>().toEqualTypeOf<object[]>();
    expect(true).toBe(true);
  });

  it('has the members of the tap and no others', () => {
    expectTypeOf<keyof DevtoolsTap>().toEqualTypeOf<
      | 'signal'
      | 'change'
      | 'component'
      | 'connected'
      | 'disconnected'
      | 'mount'
      | 'error'
      | 'store'
      | 'storeChange'
      | 'router'
      | 'navigation'
      | 'routerDisposed'
      | 'resource'
      | 'request'
    >();
    expect(true).toBe(true);
  });
});
