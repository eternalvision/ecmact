import type { DevtoolsCopy } from '@em/types/devtools';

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
    const ask = (source: object) => {
      inspect.read(source);
      inspect.readers(source);
    };
    return {
      signal: (source: object, info: { kind: 'signal' | 'computed' }) => {
        tool.told++;
        if (info.kind === 'signal') void (source as { value: unknown }).value;
        ask(source);
      },
      change: ask,
      component: () => {},
      connected: (element: Element) => {
        inspect.sources(element);
        element.childNodes.forEach((node) => inspect.sources(node));
      },
      disconnected: () => {},
      mount: (container: Element) => void inspect.sources(container),
    };
  },
};
(globalThis as { __ECMACT_DEVTOOLS__?: unknown }).__ECMACT_DEVTOOLS__ = tool;
