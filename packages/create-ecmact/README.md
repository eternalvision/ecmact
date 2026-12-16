<p align="center">
  <img src="https://raw.githubusercontent.com/eternalvision/ecmact/main/public/ecmact-logo.png" alt="ECMact" width="320" />
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/create-ecmact"><img src="https://img.shields.io/npm/v/create-ecmact?logo=npm&color=CB3837&label=npm" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/create-ecmact"><img src="https://img.shields.io/npm/dm/create-ecmact?logo=npm&color=CB3837" alt="npm downloads" /></a>
  <a href="https://www.npmjs.com/package/ecmact"><img src="https://img.shields.io/npm/v/ecmact?logo=npm&color=CB3837&label=ecmact" alt="ecmact version" /></a>
  <a href="https://eternalvision.github.io/ecmact/"><img src="https://img.shields.io/badge/website-docs%20and%20demos-1e7bff" alt="website" /></a>
</p>

# create-ecmact

Scaffold an [ECMact](https://github.com/eternalvision/ecmact) app with Vite and TypeScript: a small app with a router, a page that loads data and a form, or an embeddable widget. ECMact builds reactive interfaces on native Web Components, which suits widgets for other sites, small self-contained apps, internal tools and browser extensions.

```bash
npm create ecmact@latest my-app
cd my-app
npm install
npm run dev
```

With pnpm: `pnpm create ecmact my-app`. `yarn create ecmact` and `bun create ecmact` work too. The `template` job of CI installs, checks and builds each generated project on Node 22 with npm 10.0.0, pnpm 10.0.0, Yarn 1.22.0, Yarn 4.11.0 and Bun 1.1.0, and with the latest version of each. Other versions are not checked. Run it without arguments to be asked for the name, the template and, for an app, for Tailwind CSS.

For an embeddable custom element instead of an app: `npm create ecmact@latest my-widget -- --template widget`.

| Option           | Description                                                   |
| ---------------- | ------------------------------------------------------------- |
| `[directory]`    | Where to create the project. `.` uses the current directory.  |
| `-t, --template` | What to create: `app` (default, a router app) or `widget`.    |
| `--tailwind`     | Add Tailwind CSS, wired in as a shared stylesheet (app only). |
| `--no-tailwind`  | Skip the Tailwind question.                                   |
| `-y, --yes`      | Use the defaults (`my-ecmact-app`, no Tailwind), ask nothing. |
| `-f, --force`    | Write into a directory that is not empty.                     |
| `-h, --help`     | Show the options.                                             |

The `app` template is a small single-page application in the black and white of the documentation site, in the light or the dark color scheme of the system. It has a layout route with a navigation of `router.link`s and an outlet, and three pages: Home with a counter, Notes, which loads `public/notes.json` with `defineRoute` and `load` and shows the loading, the error and the loaded state with `match`, and Contact, a native form with `bind` and the browser's own validation whose result is shown with `show`. An address that no route matches shows a "not found" page inside the layout. The router restores the scroll position on Back and runs a navigation in a view transition, and the stylesheet turns the transition off for people who ask for less motion. Components render into the light DOM (`configure({ shadow: false })`), so one page stylesheet styles all of them; with `--tailwind` it is the same app with utility classes, and Tailwind is a page stylesheet too. The sample content is visibly sample: replace it. The project needs `ecmact` 3.2.0 or newer. It comes with tests (the counter, the form, the Notes page, the setup) and with Prettier and ESLint configured in detail (`npm run check` runs everything). The page requests no web font and no image other than its favicon. The scaffolder needs Node 20.19 or newer, and the generated project needs Node 22.12 or newer (Vitest 5).

The `widget` template is unchanged: an embeddable custom element with its shadow root, a dev page and a build of one script.

Documentation: https://github.com/eternalvision/ecmact#readme
