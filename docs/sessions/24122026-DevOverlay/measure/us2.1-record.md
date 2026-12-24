# US2.1 (#370): the page agent

Model: Sonnet 5.6 (`claude-sonnet-5-6`), review by `sdd-reviewer` on Opus 5.6 (`claude-opus-5-6`), 24 December 2026. macOS, Node 22.21.1, Vite 8.4.2, Vitest 5.1.2, Playwright 1.65.2.

## What the agent is

`dist/agent.js` (classic script) puts `{ protocol: 1, attach, mark, overlay }` on `globalThis.__ECMACT_DEVTOOLS__`, or wraps the tool that is there (rule 2). `overlay.connect(receive)` is the channel of the interface: `copies` (versions) and `errors` (the list), each in a later task; `send({ type: 'clear' })` empties the list. Nothing is sent while no one listens.

## Criteria

| Item  | Verified by (`tests/agent/install.test.ts` unless named)                                                                                                  |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-65 | fake copy: order of two taps, unknown member on its own tap, a class tap, a first tool that throws, stays silent or throws in `attach`, another protocol  |
| AC-28 | `Date.now` throws inside a record: the caller sees nothing, the list is as before, one `console.warn`, also with a `console.warn` that throws             |
| AC-27 | agent part: markup as text, a string from a listener once, 2 000 characters, the 101st drops the oldest. The display part is US2.5                        |
| AC-38 | every message of the tests passes `structuredClone`; `tests/shared/messages.test.ts` names the types. The part with 1 000 changing signals is US2.9       |
| AC-68 | agent part: getters on `config`, `response`, `request`, `cause`, `toJSON` and `ownKeys` are never touched; header, body and token are in no message       |
| E08   | no strong reference: the error is collected after `gc()`                                                                                                  |
| twice | the plugin listed twice gives two tags: the second run changes nothing (`installs once`)                                                                  |
| P12   | `tests/shared/mask.test.ts`: user and password, the seven words, encoded names, an address inside an address, position after a value, linear on long text |

Each of these was removed once by hand and a test failed each time: the mask, the read of `config`, an enumeration of the error, the `try` of a tap member, the `try` of a window listener, the `try` around a property, the filter of the tools' own errors, and a strong reference to the error.

## Numbers

- `dist/agent.js`: 5.54 kB, 2.67 kB gzip (`vite build --mode agent`). N04 allows 3 kB; US2.7 and US2.9 add to the same script, so about 0.3 kB is left for them.
- A smoke by hand on the built `agent.js` and `dist/index.js` (not committed): Chromium, Firefox and WebKit, a routed page with a real `HttpError` of a POST with `Authorization`, a body and `?access_token=`, two equal throws, `throw 'text'`, `throw null`, a rejection with an address in its message. No secret in any message, no warning, one entry with count 2.

## Choices inside the story (D243)

- A mark is kept for an element also before the library reports it (the note of D240 on `em.X()`).
- Files beyond the list of the plan: `agent/{guard,marks,registry,combine}.ts`, and `shared/mask.ts` from PO7, because AC-68 cannot be met without it: the message of `invalid url "…"` holds the address. `copies.ts` holds the taps.
- `plugin.ts` adds `data-root` to the tag of the agent; `editorFile` joins it to the file of a mark (D240). The root of the project is in the served HTML of the dev server.
- The whole stack is at most 50 lines and 2 000 characters (E06 and E08 together). Only frame lines are kept.
- A harmless parameter whose value holds a secret when decoded (up to three levels) is hidden as a whole.

## Known limits

- A secret outside a query or a fragment (in a path, in words of a message) is not found; P12 names query parameters.
- A thrown value that is not an object and reaches the window in a later task than `report` (a rejection) may count twice.
- A plain object that was thrown is shown as `String(value)`, which calls its `toString` (E06).

## Not verified

The agent against the real development build (US2.2: no copy attaches before US1.2), a real second tool, the cost of N03 (US2.9, US3.2), Windows paths.
