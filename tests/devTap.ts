/**
 * The tool of the project `dom-dev` (AC-07): it is on the global before any test file imports the library, and reads the
 * value of every signal it is told of, so that the dom tests run a second time with a tap attached. It counts what it
 * hears, so that a test can tell that a copy did attach.
 */
const tool = {
  protocol: 1,
  attached: 0,
  told: 0,
  attach: () => {
    tool.attached++;
    return {
      signal: (source: object, info: { kind: 'signal' | 'computed' }) => {
        tool.told++;
        if (info.kind === 'signal') void (source as { value: unknown }).value;
      },
      change: () => {},
    };
  },
};
(globalThis as { __ECMACT_DEVTOOLS__?: unknown }).__ECMACT_DEVTOOLS__ = tool;
