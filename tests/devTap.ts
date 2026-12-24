/**
 * The tool of the project `dom-dev` (AC-07): it is on the global before any test file imports the library, and reads the
 * value of every signal it is told of, so that the dom tests run a second time with a tap attached.
 */
(globalThis as { __ECMACT_DEVTOOLS__?: unknown }).__ECMACT_DEVTOOLS__ = {
  protocol: 1,
  attach: () => ({
    signal: (source: object, info: { kind: 'signal' | 'computed' }) => {
      if (info.kind === 'signal') void (source as { value: unknown }).value;
    },
    change: () => {},
  }),
};
