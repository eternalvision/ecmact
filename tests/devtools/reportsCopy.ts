/// <reference types="vite/client" />
import { inject, vi } from 'vitest';
import type { DevtoolsCopy, DevtoolsTap } from '@em/types/devtools';

/**
 * A development copy with a tool that records, for the tests of the call sites (US1.4, US1.5). It is made as in
 * `records.test.ts` (D246): under `dom-dev` the alias supplies the switched flag, in an engine a query makes a copy of its
 * own. Under `dom` there is no development copy.
 */
const engine = inject('engine') !== undefined;
export const development = engine || inject('copy') === 'development';

const modules = {
  index: import.meta.glob<typeof import('@em')>('/src/index.ts'),
  errors: import.meta.glob<typeof import('@em/core/errors')>('/src/core/errors.ts'),
  warn: import.meta.glob<typeof import('@em/utils/warn')>('/src/utils/warn.ts'),
};
const engineModules = {
  index: import.meta.glob<typeof import('@em')>('/src/index.ts', { query: '?ecmact-copy=reports' }),
  errors: import.meta.glob<typeof import('@em/core/errors')>('/src/core/errors.ts', {
    query: '?ecmact-copy=reports',
  }),
  warn: import.meta.glob<typeof import('@em/utils/warn')>('/src/utils/warn.ts', {
    query: '?ecmact-copy=reports',
  }),
};
const source = engine ? engineModules : modules;

/** Loads the one module of a glob. */
const load = <T>(glob: Record<string, () => Promise<T>>) => Object.values(glob)[0]!();

/** The members the tool has: those of US1.4 and US1.5, and `signal`, so that a test sees the library's own signals are not told. */
const members = [
  'signal',
  'error',
  'store',
  'storeChange',
  'resource',
  'request',
  'router',
  'navigation',
  'routerDisposed',
] as const satisfies (keyof DevtoolsTap)[];

/** What the tool was told, as `[member, ...arguments]`, and what a member does besides. */
export const tool = {
  records: [] as unknown[][],
  on: {} as Partial<Record<(typeof members)[number], (...args: never[]) => void>>,
  /** Forgets the records and what the members do. */
  reset: () => {
    tool.records.length = 0;
    tool.on = {};
  },
};

/** Puts the tool on the global and loads a development copy of the library that attaches to it. */
export const loadCopy = async () => {
  let copy!: DevtoolsCopy;
  vi.stubGlobal('__ECMACT_DEVTOOLS__', {
    protocol: 1,
    attach: (next: DevtoolsCopy) => {
      copy = next;
      return Object.fromEntries(
        members.map((name) => [
          name,
          (...args: never[]) => {
            tool.records.push([name, ...(args as unknown[])]);
            tool.on[name]?.(...args);
          },
        ]),
      );
    },
  });
  if (!engine) vi.resetModules();
  const library = await load(source.index);
  const errors = await load(source.errors);
  const warnings = await load(source.warn);
  vi.unstubAllGlobals();
  return { library, errors, warnings, inspect: copy.inspect };
};
