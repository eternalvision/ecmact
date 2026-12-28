import type { DevtoolsCopy } from '@em/types/devtools';
import { afterEach, expect } from 'vitest';

/** What the inspect functions threw: the copy catches what a member throws, so the run has to look. */
const failures: unknown[] = [];

/** Runs the questions of a member and keeps what they throw. */
const checked = (questions: () => void) => {
  try {
    questions();
  } catch (error) {
    failures.push(error);
  }
};

/**
 * The tool of the project `dom-dev` (AC-07): it is on the global before any test file imports the library, and reads the
 * value of every signal it is told of and asks the inspect functions, so that the dom tests run a second time with a tap attached. It counts what it
 * hears, so that a test can tell that a copy did attach.
 */
const tool = {
  protocol: 1,
  attached: 0,
  told: 0,
  copy: undefined as DevtoolsCopy | undefined,
  attach: (copy: DevtoolsCopy) => {
    tool.attached++;
    tool.copy = copy;
    const { inspect } = copy;
    /** Asks all three questions, as a tool that shows a source does. */
    const ask = (source: object) =>
      checked(() => {
        inspect.read(source);
        inspect.readers(source);
      });
    /** Asks what a node and everything inside it read, its shadow root included. */
    const look = (node: Node): void => {
      inspect.sources(node);
      const { shadowRoot } = node as Element;
      if (shadowRoot) look(shadowRoot);
      node.childNodes.forEach(look);
    };
    return {
      signal: (source: object, info: { kind: 'signal' | 'computed' }) => {
        tool.told++;
        if (info.kind === 'signal') void (source as { value: unknown }).value;
        ask(source);
      },
      change: ask,
      component: () => {},
      connected: (element: Element) => checked(() => look(element)),
      disconnected: () => {},
      mount: (container: Element) => checked(() => look(container)),
      router: (_router: object, info: { signals: { location: object; match: object } }) => {
        const { location, match } = info.signals;
        void (location as { value: unknown }).value;
        ask(location);
        ask(match);
      },
      navigation: (_router: object, info: { location: { path: string } }) =>
        checked(() => void info.location.path),
      routerDisposed: () => {},
      error: () => {},
      store: (_store: object, info: { signals: { state: object } }) => {
        void (info.signals.state as { value: unknown }).value;
        ask(info.signals.state);
      },
      storeChange: () => {},
      resource: (_resource: object, info: { signals: Record<string, object> }) =>
        Object.values(info.signals).forEach((source) => {
          void (source as { value: unknown }).value;
          ask(source);
        }),
      request: () => {},
    };
  },
};
(globalThis as { __ECMACT_DEVTOOLS__?: unknown }).__ECMACT_DEVTOOLS__ = tool;

afterEach(() => {
  expect(failures.splice(0)).toEqual([]);
});
