# US2.1 (#370): the page agent

Model: Sonnet 5.6 (`claude-sonnet-5-6`), review by `sdd-reviewer` on Opus 5.6 (`claude-opus-5-6`), 24 December 2026. macOS, Node 22.21.1, Vite 8.4.2, Vitest 5.1.2, Playwright 1.65.2.

## What the agent is

`dist/agent.js` (classic script) puts `{ protocol: 1, attach, mark, ecmactOverlay }` on `globalThis.__ECMACT_DEVTOOLS__`, or wraps the tool that is there (rule 2). `ecmactOverlay.connect(receive)` is the channel of the interface: `copies` (versions) and `errors` (the list), each in a microtask after the change; `send({ type: 'clear' })` empties the list. Nothing is sent while no one listens.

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

Each of these was removed once by hand and a test failed each time: the mask, the read of `config`, an enumeration of the error, the `try` of a tap member, the `try` of a window listener, of `mark` and around a property, the filter of the tools' own errors, and every weak reference (the error, the element, the owner, `members`, `told`, `marks`).

## The review

`sdd-reviewer` on Opus 5.6: nine findings to fix and four to choose, all worked in. The serious ones: a password left in `https:/user:pw@host` (the form the library itself quotes) or with a raw `#`; a secret kept because it looked like a line and column; an encoded address outside a parameter; `attach` that threw on a hostile earlier tap, and an earlier getter that silenced the agent; the tools' errors with a builtin on top; weak references with no test.

## Numbers

- `dist/agent.js`: 6.17 kB, 2.95 kB gzip (`vite build --mode agent`). N04 allows 3 kB, and US2.7 and US2.9 add to the same script: it will not hold them as it is. Masking and the rules of the error list are the larger parts. The owner's to decide before US2.7: raise the limit, or move the masking into a second script.
- A smoke by hand on the built `agent.js` and `dist/index.js` (not committed), repeated after the review at `03ff01c`: Chromium, Firefox and WebKit, a routed page with a real `HttpError` of a POST with `Authorization`, a body and `?access_token=`, two equal throws, `throw 'text'`, `throw null`, a rejection with an address in its message. No secret in any message, no warning, one entry with count 2.

## Choices inside the story (D243)

- A mark is kept for an element also before the library reports it (the note of D240 on `em.X()`).
- Files beyond the list of the plan: `agent/{guard,marks,registry,combine}.ts`, and `shared/mask.ts` from PO7, because AC-68 cannot be met without it: the message of `invalid url "…"` holds the address. `copies.ts` holds the taps.
- `plugin.ts` adds `data-root` to the tag of the agent; `editorFile` joins it to the file of a mark (D240). The root of the project is in the served HTML of the dev server.
- The whole stack is at most 50 lines and 2 000 characters (E06 and E08 together). Only whole frame lines are kept.
- The line and column after a secret value stay only in a stack; in any other text the value goes whole.
- The member of the interface is `ecmactOverlay`, so that another tool's member of a common name does not turn the agent off.
- A harmless parameter whose value holds a secret when decoded (up to three levels) is hidden as a whole.

## Known limits

- A secret outside a query or a fragment (in a path, in words of a message) is not found; P12 names query parameters.
- A value written with a space or a quote ends there (`?password=a b` keeps `b`); free text cannot be split reliably.
- A password of digits followed by a raw `/`, `?` or `#` reads as a port.
- An `&` escaped as `\u0026` in JSON text, and an address with no slash after the scheme (`https:user:pw@host`), are not masked.
- A member that another tool adds to its tap after `attach` is not passed on.
- A thrown value that is not an object and reaches the window in a later task than `report` (a rejection) may count twice.
- A plain object that was thrown is shown as `String(value)`, which calls its `toString` (E06).

## Not verified

The agent against the real development build (US2.2: no copy attaches before US1.2), a real second tool, the cost of N03 (US2.9, US3.2), Windows paths.
