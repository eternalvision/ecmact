# US0.1: the spike of D172 (#298)

Measured on 2026-12-21 with [../build/spike.mjs](../build/spike.mjs) on the library build of `main` at `241d176` (runtime hash `a0c725a9835e`), macOS (darwin arm64), Node 22.21.1, Vite 8.4.2, Playwright 1.65.2: Chromium 159.0.8154.6 (the headless shell, and the full browser in new headless mode, `channel: 'chromium'`), Firefox 159.0 (also with `fission.autostart` set), WebKit 27.2. `monaco-editor` 0.58.0 and `@stackblitz/sdk` 1.11.1 are installed into a temporary folder; nothing entered `package.json` or the lock file.

Run it from the root after `npm ci`, `npm run browsers:install` and `npm run build`:

```bash
node docs/sessions/20122026-Playground/build/spike.mjs
```

The script was run three times in all engines. The answers, the policy violations, the lines of errors and the loop results were the same each time; gzip sizes moved by up to about 100 bytes.

## Result

The three gates (items 1, 2 and 9) pass in the three engines. The work goes on to US0.2. One finding goes to the owner before US1.3: the endless loop (item 6).

| Item     | Answer                                                                                                                                | Chromium                                              | Firefox | WebKit |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------- | ------ |
| 1 (gate) | Monaco's worker opens `file:///main.ts`, reports syntax errors and emits JavaScript for a module that imports `ecmact`                | pass                                                  | pass    | pass   |
| 2 (gate) | the opaque frame imports the `blob:` of the run, and `ecmact` resolves through the inline importmap                                   | pass                                                  | pass    | pass   |
| 3        | the module request of the runtime carries `Origin: null`                                                                              | yes                                                   | yes     | yes    |
| 4        | `'self'` in the policy of the opaque document matches the play origin, in `script-src` and in `frame-ancestors`                       | yes                                                   | yes     | yes    |
| 5        | what the shell's policy adds for Monaco                                                                                               | `style-src 'unsafe-inline'`, `img-src data:`          | same    | same   |
| 6        | the shell answers within 5 s while the frame loops                                                                                    | **no** in the headless shell, yes in the full browser | **no**  | **no** |
| 7        | lines of errors in a module from `blob:`                                                                                              | below                                                 | below   | below  |
| 8        | sizes and build time                                                                                                                  | below                                                 | -       | -      |
| 9 (gate) | TypeScript 5.9.3 reads the 58 declaration files without a diagnostic; `signal(1).` offers `value` and `peek`; `mount` shows its JSDoc | pass                                                  | pass    | pass   |

## What the next stories take from it

**Item 1, the compiler (US1.2, US1.3).**

- The entry points: `monaco-editor/editor`, `monaco-editor/features/register.all`, `monaco-editor/languages/definitions/typescript/register` and `monaco-editor/languages/features/typescript/register` (it exports `typescriptDefaults` and `getTypeScriptWorker`; they are not on the namespace of `monaco-editor/editor`). The workers are `monaco-editor/editor/editor.worker?worker` and `monaco-editor/languages/features/typescript/ts.worker?worker`.
- `module: Preserve` (200) and `moduleResolution: Bundler` (100) are passed as numbers.
- With the `package.json` of D175 among the extra libraries and no `outDir`, the worker reports the options diagnostic 5055 ("would overwrite input file"). `outDir: 'file:///out'` removes it.
- With `inlineSourceMap: true` the emit carries the map. Emitted lines differ from source lines (an erased `interface`, a blank line), so PG10 is needed. The script decodes the map: emitted line 2 is source line 3 for the top-level throw and 6 for the timer, 3 is 4 through the runtime, in every engine. The three modules with their emitted text are the fixture for `sourceMap.ts` in US1.3: [us0.1-emit.json](us0.1-emit.json).
- `getTypeScriptWorker()` rejects with "TypeScript not registered!" until the lazy TypeScript mode has loaded, so a call right after the first model can lose the race. `compile.ts` has to retry or wait (US1.2, US1.3).

**Item 2, the bridge (US1.1, US1.3).** A throw at the top level of the run rejects `import()` and fires no `error` event in any of the three engines. The bridge has to report the rejection of the import itself.

**Item 3.** The runtime needs `Access-Control-Allow-Origin: *` (H04), as planned. The request of `/preview` itself sends no `Origin`.

**Item 4.** `'self'` works too, but the policies keep naming the origin (H03). Controls: without the hash of the bridge in `script-src` the frame sends nothing, and without `Access-Control-Allow-Origin` on the runtime the import of the run is rejected.

**Item 5, the shell's policy (US0.2, US1.2).** This policy showed no violation in the shell in the three engines, with the editor open, the suggestion list shown and a type error underlined. Two narrower policies are run as controls: without `'unsafe-inline'` the violations are `style-src-elem` and `style-src-attr`, and with it but without `data:` the only one is `img-src data`.

```text
default-src 'none'; script-src <origin>; style-src <origin> 'unsafe-inline'; worker-src <origin>;
connect-src <origin>; img-src <origin> data:; font-src <origin>; frame-src <origin>/preview;
frame-ancestors 'none'; base-uri 'none'; form-action https://stackblitz.com
```

- `'unsafe-inline'` for styles: Monaco writes `<style>` elements and `style` attributes (`style-src-elem`, `style-src-attr`); hashes cannot cover them.
- `data:` for images: the wavy underline of an error is an SVG in a `data:` address. A run without an error in the editor does not ask for it.
- No `blob:` for workers and no `'unsafe-eval'`. `font-src` is for the icon font.
- Not tried: `form-action`, because the spike does not call `openProject`.

**Item 6, the endless loop (R2, AC-16; before US1.3).** The frame runs `while (true) {}`; 1.5 s later the script types into a field of the shell and presses a button that removes the frame, each with 5 s.

| Browser                               | Shell                         | Time of the steps |
| ------------------------------------- | ----------------------------- | ----------------- |
| Chromium, full browser (new headless) | answers, the frame is removed | under 0.1 s       |
| Chromium, headless shell              | frozen                        | no answer         |
| Firefox, without and with the pref    | frozen                        | no answer         |
| WebKit                                | frozen                        | no answer         |

- The full Chromium answers and the headless shell, which `chromium.launch()` uses, does not; the likely reason is that only the full browser puts the opaque frame into another process. So the browser project of the playground launches Chromium with `channel: 'chromium'` (US0.2, PG4), or AC-16 would fail where a user of Chrome sees no freeze.
- The pref `fission.autostart` was set; its effect was not checked.
- Not verified: that the process is what differs (the script measures the answer of the shell, not processes), stock Firefox and Safari by hand (Playwright's builds may differ), Chrome on Android, and a low-memory machine.
- Q3 said no loop guard, and AC-16 says that the story stops and returns to the owner if a loop freezes the shell. So US1.3 does not start before the owner's answer.

**Item 7, lines of errors (PG10).** Lines are those of the emitted blob.

| Case                             | Chromium                                   | Firefox                                    | WebKit                               |
| -------------------------------- | ------------------------------------------ | ------------------------------------------ | ------------------------------------ |
| top-level throw: how it arrives  | import rejection, position only in `stack` | import rejection, `lineNumber` and `stack` | import rejection, `line` and `stack` |
| throw in a timer: `lineno:colno` | 2:11                                       | 2:11                                       | 2:29 (`stack` says 2:20)             |
| stack frame of the run           | `at blob:null/<id>:2:7`                    | `@blob:null/<id>:2:7`                      | `module code@blob:null/<id>:2:16`    |
| first line of `stack`            | `Error: <text>`                            | a frame                                    | a frame                              |

- The line agrees in the three engines, the column does not. Map lines, and do not show a column as exact.
- `stack` of an error thrown through the runtime has the frames of `/runtime/<hash>/index.js`, and a `console.error` override has the frame of the preview page first. Take the first frame whose address is the `blob:` of the run (PG10 says so).

**Item 8, sizes and build (PG15, R-P1).** `gzip -9` of each file of the spike's build, bytes. The spike's shell is a few lines, so these are Monaco, the SDK and the loader.

| Part                                                | gzip          |
| --------------------------------------------------- | ------------- |
| main chunk (Monaco and the SDK)                     | 1 049 521     |
| CSS                                                 | 27 753        |
| icon font                                           | 76 112        |
| TypeScript mode and language chunks                 | 14 506        |
| `index.html`                                        | 308           |
| `types.json`                                        | 38 483        |
| **first load without the workers**                  | **1 206 683** |
| editor worker                                       | 99 147        |
| TypeScript worker                                   | 1 490 197     |
| **first load, all**                                 | **2 796 027** |
| runtime `index.js` (loaded by the preview at a run) | 25 723        |

The budgets of PG15, measured plus 10%: first load on the main thread (without the two workers) 1.33 MB, editor worker 110 kB, TypeScript worker 1.64 MB. The budget of the shell without Monaco stays at the provisional 40 kB: the spike has no shell to measure.

A cold `vite build` of the spike took 0.8 to 1.1 s on this machine, without the install of the packages. The time in `browsers.yml` is measured in US0.2.

**Item 9, completion (R3).** Checked with `skipLibCheck: false`: the 58 files and a module that imports every export of `ecmact` give no syntactic, semantic or options diagnostic, while a broken declaration file added as a control gives one. Captures: [../captures/us0.1/](../captures/us0.1/).

## Output of one run

The report of the script, without the lists of requested files and the texts of console messages.

```json
{
  "node": "v22.21.1",
  "system": "darwin arm64",
  "vite": "8.4.2",
  "runtimeHash": "a0c725a9835e",
  "runtimeGzip": 25723,
  "typesGzip": 38483,
  "coldBuildSeconds": 0.8,
  "engines": {
    "chromium": {
      "version": "159.0.8154.6",
      "policy strict": {
        "initAndTypeError": ["ok", "2322"],
        "earlyWorkerCalls": 1,
        "violations": ["style-src-attr inline", "style-src-elem inline"]
      },
      "policy no-data": {
        "initAndTypeError": ["ok", "2322"],
        "earlyWorkerCalls": 0,
        "violations": ["img-src data"]
      },
      "tsVersion": "5.9.3",
      "declarationFiles": 58,
      "libDiagnostics": [],
      "everyExport": {
        "syntactic": [],
        "semantic": [],
        "options": []
      },
      "syntaxError": {
        "syntactic": ["1005: \"'}' expected.\""],
        "emitted": false
      },
      "compile": {
        "syntactic": [],
        "semantic": [],
        "keepsImport": true,
        "dropsInterface": true,
        "inlineSourceMap": true
      },
      "editorMarkers": [],
      "typeError": {
        "markers": ["2322: Type 'number' is not assignable to type 'string'."],
        "underlined": 1
      },
      "completion": {
        "value": true,
        "peek": true
      },
      "hover": "Appends children to a container, given as a selector or an element.",
      "run": ["ready [null]", "blob [null]", "console marker true [null]", "done [null]"],
      "moduleRequests": [
        "/preview origin=undefined dest=iframe",
        "/runtime/a0c725a9835e/index.js origin=null dest=script"
      ],
      "self": {
        "script": ["ready", "blob", "console marker true", "done"],
        "ancestors": ["ready", "blob", "console marker true", "done"]
      },
      "controls": {
        "bridge hash missing from script-src": [],
        "runtime without Access-Control-Allow-Origin": ["ready", "blob", "import-rejected"],
        "a broken declaration file": [
          "file:///node_modules/ecmact/dist/broken.d.ts: \"Cannot find name 'Missing'.\""
        ],
        "no outDir": ["5055"]
      },
      "errors": {
        "top-level throw": {
          "emittedLine": 2,
          "sourceLine": 3,
          "reports": [
            {
              "kind": "import-rejected",
              "stack": "Error: top 1\n    at <blob>:2:7"
            }
          ]
        },
        "throw in a timer": {
          "emittedLine": 2,
          "sourceLine": 6,
          "reports": [
            {
              "kind": "error-event",
              "line": 2,
              "column": 11,
              "stack": "Error: later\n    at <blob>:2:11"
            }
          ]
        },
        "unhandled rejection": {
          "emittedLine": 1,
          "sourceLine": 1,
          "reports": [
            {
              "kind": "unhandledrejection",
              "stack": "Error: rejected\n    at <blob>:1:21"
            }
          ]
        },
        "throw through the runtime": {
          "emittedLine": 3,
          "sourceLine": 4,
          "reports": [
            {
              "kind": "import-rejected",
              "stack": "Error: inside\n    at <blob>:3:11\n    at collect (<origin>/runtime/a0c725a9835e/index.js:42:10)\n    at #compute (<origin>/runtime/a0c725a9835e/index.js:165:17)\n    at #read (<origin>/runtime/a0c725a9835e/index.js:155:33)\n    at get value (<origin>/runtime/a0c725a9835e/index.js:122:20)\n    at <blob>:4:3"
            }
          ]
        },
        "console.error": {
          "emittedLine": 1,
          "sourceLine": 1,
          "reports": [
            {
              "kind": "console",
              "stack": "Error\n    at console.<computed> [as error] (<origin>/preview?run=10:20:42)\n    at <blob>:1:9"
            }
          ]
        }
      },
      "sourceMaps": {
        "top-level throw": {
          "emittedLine": 2,
          "mappedLine": 3,
          "sourceLine": 3
        },
        "throw in a timer": {
          "emittedLine": 2,
          "mappedLine": 6,
          "sourceLine": 6
        },
        "throw through the runtime": {
          "emittedLine": 3,
          "mappedLine": 4,
          "sourceLine": 4
        }
      },
      "violations": [],
      "topLevelOrigin": "null"
    },
    "chromium-new-headless": {
      "version": "159.0.8154.6",
      "policy strict": {
        "initAndTypeError": ["ok", "2322"],
        "earlyWorkerCalls": 1,
        "violations": ["style-src-attr inline", "style-src-elem inline"]
      },
      "policy no-data": {
        "initAndTypeError": ["ok", "2322"],
        "earlyWorkerCalls": 0,
        "violations": ["img-src data"]
      },
      "tsVersion": "5.9.3",
      "declarationFiles": 58,
      "libDiagnostics": [],
      "everyExport": {
        "syntactic": [],
        "semantic": [],
        "options": []
      },
      "syntaxError": {
        "syntactic": ["1005: \"'}' expected.\""],
        "emitted": false
      },
      "compile": {
        "syntactic": [],
        "semantic": [],
        "keepsImport": true,
        "dropsInterface": true,
        "inlineSourceMap": true
      },
      "editorMarkers": [],
      "typeError": {
        "markers": ["2322: Type 'number' is not assignable to type 'string'."],
        "underlined": 1
      },
      "completion": {
        "value": true,
        "peek": true
      },
      "hover": "Appends children to a container, given as a selector or an element.",
      "run": ["ready [null]", "blob [null]", "console marker true [null]", "done [null]"],
      "moduleRequests": [
        "/preview origin=undefined dest=iframe",
        "/runtime/a0c725a9835e/index.js origin=null dest=script"
      ],
      "self": {
        "script": ["ready", "blob", "console marker true", "done"],
        "ancestors": ["ready", "blob", "console marker true", "done"]
      },
      "controls": {
        "bridge hash missing from script-src": [],
        "runtime without Access-Control-Allow-Origin": ["ready", "blob", "import-rejected"],
        "a broken declaration file": [
          "file:///node_modules/ecmact/dist/broken.d.ts: \"Cannot find name 'Missing'.\""
        ],
        "no outDir": ["5055"]
      },
      "errors": {
        "top-level throw": {
          "emittedLine": 2,
          "sourceLine": 3,
          "reports": [
            {
              "kind": "import-rejected",
              "stack": "Error: top 1\n    at <blob>:2:7"
            }
          ]
        },
        "throw in a timer": {
          "emittedLine": 2,
          "sourceLine": 6,
          "reports": [
            {
              "kind": "error-event",
              "line": 2,
              "column": 11,
              "stack": "Error: later\n    at <blob>:2:11"
            }
          ]
        },
        "unhandled rejection": {
          "emittedLine": 1,
          "sourceLine": 1,
          "reports": [
            {
              "kind": "unhandledrejection",
              "stack": "Error: rejected\n    at <blob>:1:21"
            }
          ]
        },
        "throw through the runtime": {
          "emittedLine": 3,
          "sourceLine": 4,
          "reports": [
            {
              "kind": "import-rejected",
              "stack": "Error: inside\n    at <blob>:3:11\n    at collect (<origin>/runtime/a0c725a9835e/index.js:42:10)\n    at #compute (<origin>/runtime/a0c725a9835e/index.js:165:17)\n    at #read (<origin>/runtime/a0c725a9835e/index.js:155:33)\n    at get value (<origin>/runtime/a0c725a9835e/index.js:122:20)\n    at <blob>:4:3"
            }
          ]
        },
        "console.error": {
          "emittedLine": 1,
          "sourceLine": 1,
          "reports": [
            {
              "kind": "console",
              "stack": "Error\n    at console.<computed> [as error] (<origin>/preview?run=10:20:42)\n    at <blob>:1:9"
            }
          ]
        }
      },
      "sourceMaps": {
        "top-level throw": {
          "emittedLine": 2,
          "mappedLine": 3,
          "sourceLine": 3
        },
        "throw in a timer": {
          "emittedLine": 2,
          "mappedLine": 6,
          "sourceLine": 6
        },
        "throw through the runtime": {
          "emittedLine": 3,
          "mappedLine": 4,
          "sourceLine": 4
        }
      },
      "violations": [],
      "topLevelOrigin": "null"
    },
    "firefox": {
      "version": "159.0",
      "policy strict": {
        "initAndTypeError": ["ok", "2322"],
        "earlyWorkerCalls": 0,
        "violations": ["style-src-attr inline", "style-src-elem inline"]
      },
      "policy no-data": {
        "initAndTypeError": ["ok", "2322"],
        "earlyWorkerCalls": 0,
        "violations": ["img-src data"]
      },
      "tsVersion": "5.9.3",
      "declarationFiles": 58,
      "libDiagnostics": [],
      "everyExport": {
        "syntactic": [],
        "semantic": [],
        "options": []
      },
      "syntaxError": {
        "syntactic": ["1005: \"'}' expected.\""],
        "emitted": false
      },
      "compile": {
        "syntactic": [],
        "semantic": [],
        "keepsImport": true,
        "dropsInterface": true,
        "inlineSourceMap": true
      },
      "editorMarkers": [],
      "typeError": {
        "markers": ["2322: Type 'number' is not assignable to type 'string'."],
        "underlined": 1
      },
      "completion": {
        "value": true,
        "peek": true
      },
      "hover": "Appends children to a container, given as a selector or an element.",
      "run": ["ready [null]", "blob [null]", "console marker true [null]", "done [null]"],
      "moduleRequests": [
        "/preview origin=undefined dest=iframe",
        "/runtime/a0c725a9835e/index.js origin=null dest=script"
      ],
      "self": {
        "script": ["ready", "blob", "console marker true", "done"],
        "ancestors": ["ready", "blob", "console marker true", "done"]
      },
      "controls": {
        "bridge hash missing from script-src": [],
        "runtime without Access-Control-Allow-Origin": ["ready", "blob", "import-rejected"],
        "a broken declaration file": [
          "file:///node_modules/ecmact/dist/broken.d.ts: \"Cannot find name 'Missing'.\""
        ],
        "no outDir": ["5055"]
      },
      "errors": {
        "top-level throw": {
          "emittedLine": 2,
          "sourceLine": 3,
          "reports": [
            {
              "kind": "import-rejected",
              "line": 2,
              "column": 7,
              "stack": "@<blob>:2:7"
            }
          ]
        },
        "throw in a timer": {
          "emittedLine": 2,
          "sourceLine": 6,
          "reports": [
            {
              "kind": "error-event",
              "line": 2,
              "column": 11,
              "stack": "@<blob>:2:11\nsetTimeout handler*@<blob>:1:11"
            }
          ]
        },
        "unhandled rejection": {
          "emittedLine": 1,
          "sourceLine": 1,
          "reports": [
            {
              "kind": "unhandledrejection",
              "stack": "@<blob>:1:21"
            }
          ]
        },
        "throw through the runtime": {
          "emittedLine": 3,
          "sourceLine": 4,
          "reports": [
            {
              "kind": "import-rejected",
              "line": 3,
              "column": 11,
              "stack": "@<blob>:3:11\ncollect@<origin>/runtime/a0c725a9835e/index.js:42:10\n#compute@<origin>/runtime/a0c725a9835e/index.js:165:24\n#read@<origin>/runtime/a0c725a9835e/index.js:155:33\nget value@<origin>/runtime/a0c725a9835e/index.js:122:20\n@<blob>:2:9"
            }
          ]
        },
        "console.error": {
          "emittedLine": 1,
          "sourceLine": 1,
          "reports": [
            {
              "kind": "console",
              "stack": "console[level]@<origin>/preview?run=10:20:42\n@<blob>:1:9"
            }
          ]
        }
      },
      "sourceMaps": {
        "top-level throw": {
          "emittedLine": 2,
          "mappedLine": 3,
          "sourceLine": 3
        },
        "throw in a timer": {
          "emittedLine": 2,
          "mappedLine": 6,
          "sourceLine": 6
        },
        "throw through the runtime": {
          "emittedLine": 3,
          "mappedLine": 4,
          "sourceLine": 4
        }
      },
      "violations": [],
      "topLevelOrigin": "null"
    },
    "webkit": {
      "version": "27.2",
      "policy strict": {
        "initAndTypeError": ["ok", "2322"],
        "earlyWorkerCalls": 0,
        "violations": ["style-src-attr inline", "style-src-elem inline"]
      },
      "policy no-data": {
        "initAndTypeError": ["ok", "2322"],
        "earlyWorkerCalls": 0,
        "violations": ["img-src data"]
      },
      "tsVersion": "5.9.3",
      "declarationFiles": 58,
      "libDiagnostics": [],
      "everyExport": {
        "syntactic": [],
        "semantic": [],
        "options": []
      },
      "syntaxError": {
        "syntactic": ["1005: \"'}' expected.\""],
        "emitted": false
      },
      "compile": {
        "syntactic": [],
        "semantic": [],
        "keepsImport": true,
        "dropsInterface": true,
        "inlineSourceMap": true
      },
      "editorMarkers": [],
      "typeError": {
        "markers": ["2322: Type 'number' is not assignable to type 'string'."],
        "underlined": 1
      },
      "completion": {
        "value": true,
        "peek": true
      },
      "hover": "Appends children to a container, given as a selector or an element.",
      "run": ["ready [null]", "blob [null]", "console marker true [null]", "done [null]"],
      "moduleRequests": [
        "/preview origin=undefined dest=iframe",
        "/runtime/a0c725a9835e/index.js origin=null dest=script"
      ],
      "self": {
        "script": ["ready", "blob", "console marker true", "done"],
        "ancestors": ["ready", "blob", "console marker true", "done"]
      },
      "controls": {
        "bridge hash missing from script-src": [],
        "runtime without Access-Control-Allow-Origin": ["ready", "blob", "import-rejected"],
        "a broken declaration file": [
          "file:///node_modules/ecmact/dist/broken.d.ts: \"Cannot find name 'Missing'.\""
        ],
        "no outDir": ["5055"]
      },
      "errors": {
        "top-level throw": {
          "emittedLine": 2,
          "sourceLine": 3,
          "reports": [
            {
              "kind": "import-rejected",
              "line": 2,
              "column": 16,
              "stack": "module code@<blob>:2:16"
            }
          ]
        },
        "throw in a timer": {
          "emittedLine": 2,
          "sourceLine": 6,
          "reports": [
            {
              "kind": "error-event",
              "line": 2,
              "column": 29,
              "stack": "@<blob>:2:20"
            }
          ]
        },
        "unhandled rejection": {
          "emittedLine": 1,
          "sourceLine": 1,
          "reports": [
            {
              "kind": "unhandledrejection",
              "stack": "module code@<blob>:1:30"
            }
          ]
        },
        "throw through the runtime": {
          "emittedLine": 3,
          "sourceLine": 4,
          "reports": [
            {
              "kind": "import-rejected",
              "line": 3,
              "column": 20,
              "stack": "@<blob>:3:20\ncollect@<origin>/runtime/a0c725a9835e/index.js:42:12\n#compute@<origin>/runtime/a0c725a9835e/index.js:165:24\n#read@<origin>/runtime/a0c725a9835e/index.js:155:33\nmodule code@<blob>:4:3"
            }
          ]
        },
        "console.error": {
          "emittedLine": 1,
          "sourceLine": 1,
          "reports": [
            {
              "kind": "console",
              "stack": "@<origin>/preview:20:51\nmodule code@<blob>:1:14"
            }
          ]
        }
      },
      "sourceMaps": {
        "top-level throw": {
          "emittedLine": 2,
          "mappedLine": 3,
          "sourceLine": 3
        },
        "throw in a timer": {
          "emittedLine": 2,
          "mappedLine": 6,
          "sourceLine": 6
        },
        "throw through the runtime": {
          "emittedLine": 3,
          "mappedLine": 4,
          "sourceLine": 4
        }
      },
      "violations": [],
      "topLevelOrigin": "null"
    }
  },
  "loop": {
    "chromium": {
      "version": "159.0.8154.6",
      "evaluate": "hung",
      "type": "hung",
      "reset": "hung",
      "value": "hung",
      "frames": "hung",
      "ms": 25010
    },
    "chromium-new-headless": {
      "version": "159.0.8154.6",
      "evaluate": "ready blob",
      "type": "ok",
      "reset": "ok",
      "value": "alive",
      "frames": 0,
      "ms": 53
    },
    "firefox": {
      "version": "159.0",
      "evaluate": "hung",
      "type": "hung",
      "reset": "hung",
      "value": "hung",
      "frames": "hung",
      "ms": 25008
    },
    "firefox-fission": {
      "version": "159.0",
      "evaluate": "hung",
      "type": "hung",
      "reset": "hung",
      "value": "hung",
      "frames": "hung",
      "ms": 25042
    },
    "webkit": {
      "version": "27.2",
      "evaluate": "hung",
      "type": "hung",
      "reset": "hung",
      "value": "hung",
      "frames": "hung",
      "ms": 25007
    }
  },
  "sizes": [
    {
      "file": "assets/ts.worker-6C4636xT.js",
      "raw": 6963023,
      "gzip": 1490197
    },
    {
      "file": "assets/index-l_utylf3.js",
      "raw": 4092088,
      "gzip": 1049521
    },
    {
      "file": "assets/editor.worker-9yALF1G_.js",
      "raw": 341280,
      "gzip": 99147
    },
    {
      "file": "assets/codicon-MIjLT6Vj.ttf",
      "raw": 154520,
      "gzip": 76112
    },
    {
      "file": "assets/index-DGUF3Ctp.css",
      "raw": 190749,
      "gzip": 27753
    },
    {
      "file": "assets/tsMode-Nc9La80_.js",
      "raw": 42658,
      "gzip": 12557
    },
    {
      "file": "assets/typescript-C8eEzm6o.js",
      "raw": 4708,
      "gzip": 1949
    },
    {
      "file": "index.html",
      "raw": 499,
      "gzip": 308
    }
  ]
}
```
