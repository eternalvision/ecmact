<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/eternalvision/ecmact/main/public/ecmact-logo-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/eternalvision/ecmact/main/public/ecmact-logo-light.png" />
    <img src="https://raw.githubusercontent.com/eternalvision/ecmact/main/public/ecmact-logo.png" alt="ECMact" width="360" />
  </picture>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/ecmact"><img src="https://img.shields.io/npm/v/ecmact?logo=npm&color=CB3837&label=npm" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/ecmact"><img src="https://img.shields.io/npm/dm/ecmact?logo=npm&color=CB3837" alt="npm downloads" /></a>
  <a href="https://www.npmjs.com/package/create-ecmact"><img src="https://img.shields.io/npm/v/create-ecmact?logo=npm&color=CB3837&label=create-ecmact" alt="create-ecmact version" /></a>
  <a href="https://github.com/eternalvision/ecmact/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/eternalvision/ecmact/ci.yml?branch=main&logo=github&label=CI" alt="CI" /></a>
  <a href="https://github.com/eternalvision/ecmact/blob/main/LICENSE"><img src="https://img.shields.io/npm/l/ecmact" alt="license" /></a>
  <a href="https://ecmact.dev/"><img src="https://img.shields.io/badge/website-docs%20and%20demos-745f44" alt="website" /></a>
</p>

# ECMact

Build embeddable widgets in plain TypeScript: isolated styles, typed attributes, one script tag. No dependencies, no compiler.

ECMact is a small library for reactive interfaces on the DOM. You build the page from function calls that return real DOM elements, and signals keep those elements up to date. There is no virtual DOM, no template language and no build step that the library depends on. The [website](https://ecmact.dev/) has the documentation in English and Russian, with live examples.

## Quick start

```bash
npm create ecmact@latest my-app
cd my-app
npm install
npm run dev
```

The command asks for the template and for Tailwind CSS; Enter keeps the defaults (app, no Tailwind). Open the address that Vite prints, usually `http://localhost:5173`. The page says **Your app is running.** and has a counter in a panel. Edit the heading in `src/app.ts`, save, and the page follows. `yarn create ecmact`, `pnpm create ecmact` and `bun create ecmact` work too. The scaffolder needs Node 20.19 or newer, and the generated project needs Node 22.12 or newer (Vitest 5). The `template` job of CI installs, checks and builds each generated project on Node 22 with npm 10.0.0, pnpm 10.0.0, Yarn 1.22.0, Yarn 4.11.0 and Bun 1.1.0, and with the latest version of each. Other versions are not checked.

### What you get

A [Vite](https://vite.dev) project in TypeScript with a welcome page in the style of this site ([live starter](https://starter.ecmact.dev/)): `src/app.ts` is the page, `src/components/` holds the logo and a counter built from a signal, `src/main.ts` mounts the app. It comes with a Vitest test, Prettier and ESLint, and `npm run check` runs the type check, lint, format check and tests together. The generated `README.md` lists every script. The options of the scaffolder are in the [tooling guide](https://ecmact.dev/docs/tooling#create-ecmact).

### App or widget

| You want to build                                       | Run                                                       | Read next                                                                                                                                                                 |
| ------------------------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An application or a page: components, signals, a router | `npm create ecmact@latest my-app`                         | [Getting started](https://ecmact.dev/docs/getting-started), [Elements and components](https://ecmact.dev/docs/components)                                                 |
| A widget that any page embeds with one script tag       | `npm create ecmact@latest my-widget -- --template widget` | [Embedding as a widget](https://ecmact.dev/docs/widgets), [live widget](https://widget.ecmact.dev/) and the [gallery of twenty-eight widgets](https://ecmact.dev/widgets) |

## Install

To add ECMact to an existing project:

```bash
npm install ecmact
```

```ts
import { mount, tags } from 'ecmact';
```

The package ships ES and CommonJS builds and its own type declarations, has no runtime dependencies and is marked `sideEffects: false`. CommonJS works too: `const { mount, tags } = require('ecmact');`.

## First elements

Put this in `src/main.ts`, in your project or in the starter in place of its content (the starter's `index.html` already has the `#app` element). The page shows a heading and a button, and each click rewrites only the text of the button: `Clicked 1 times`, `Clicked 2 times`, and so on.

```ts
import { mount, signal, tags } from 'ecmact';

const { button, h1 } = tags;

const count = signal(0);

mount(
  '#app',
  h1('Hello, ECMact'),
  button({ onclick: () => count.value++ }, () => `Clicked ${count.value} times`),
);
```

`tags.button(...)` returns a real `<button>`. A child that is a function is rendered again when a signal it reads changes. `mount` puts the elements into the element that the selector finds. The [getting started guide](https://ecmact.dev/docs/getting-started) goes on from here: it changes the starter, runs its test and explains each line.

## Documentation

<a id="table-of-contents"></a>The reference lives on the website, one guide per task, each with runnable examples in English and Russian. The [examples](https://ecmact.dev/examples) run on their own stages, and every one can be copied. A coding agent can start at [llms.txt](https://ecmact.dev/llms.txt), the index of the same guides in Markdown.

| Task                                                           | Guide                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Start, install, upgrade from 2.x<a id="migrating-from-2x"></a> | [Getting started](https://ecmact.dev/docs/getting-started), [Migrating from 2.x](https://ecmact.dev/docs/getting-started#migrating-from-2-x), [Tooling and testing](https://ecmact.dev/docs/tooling)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Build elements<a id="elements"></a>                            | [Elements and components](https://ecmact.dev/docs/components): <a id="children"></a>[children](https://ecmact.dev/docs/components#children), <a id="props"></a>[props](https://ecmact.dev/docs/components#props), <a id="attributes"></a>[attributes](https://ecmact.dev/docs/components#attributes), <a id="reactive-props"></a>[reactive props](https://ecmact.dev/docs/components#reactive-props), <a id="events"></a>[events](https://ecmact.dev/docs/components#events), <a id="refs"></a>[refs](https://ecmact.dev/docs/components#refs), <a id="custom-tags"></a>[custom tags](https://ecmact.dev/docs/components#custom-tags), <a id="components"></a><a id="names"></a>[components](https://ecmact.dev/docs/components#components), <a id="lists"></a><a id="large-lists"></a>[lists](https://ecmact.dev/docs/components#lists), <a id="mounting"></a>[mounting](https://ecmact.dev/docs/components#mounting) |
| React to change<a id="signals"></a>                            | [Signals](https://ecmact.dev/docs/signals)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Style an element or a component                                | [Styling](https://ecmact.dev/docs/styling): <a id="classes"></a>[classes](https://ecmact.dev/docs/styling#the-class-prop), <a id="inline-styles"></a>[inline styles](https://ecmact.dev/docs/styling#the-style-prop), <a id="the-css-of-a-component"></a>[the css of a component](https://ecmact.dev/docs/styling#the-css-of-a-component), <a id="shared-stylesheets"></a>[shared stylesheets](https://ecmact.dev/docs/styling#shared-stylesheets), <a id="tailwind-css"></a>[Tailwind CSS](https://ecmact.dev/docs/styling#tailwind-css), <a id="light-dom"></a>[Light DOM](https://ecmact.dev/docs/styling#light-dom), <a id="global-configuration"></a>[global configuration](https://ecmact.dev/docs/styling#global-configuration)                                                                                                                                                                                 |
| Write CSS in template literals with themes and animations      | <a id="styled-components"></a>[Styled components](https://ecmact.dev/docs/styled)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Run code when a part appears and leaves, and handle errors     | <a id="lifecycle"></a>[Lifecycle and errors](https://ecmact.dev/docs/lifecycle): <a id="error-handling"></a>[handling errors](https://ecmact.dev/docs/lifecycle#handling-errors), <a id="warnings"></a>[warnings](https://ecmact.dev/docs/lifecycle#warnings)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Hand a value down the tree                                     | <a id="context"></a>[Context](https://ecmact.dev/docs/context)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Bind a form to signals                                         | <a id="form-controls"></a>[Forms](https://ecmact.dev/docs/forms), <a id="fields-inside-a-form"></a>[fields inside a component](https://ecmact.dev/docs/forms#fields-inside-a-component)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Move between views                                             | <a id="routing"></a>[Routing](https://ecmact.dev/docs/routing)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Keep shared state, persist it, watch it in DevTools            | <a id="state-management"></a>[State management](https://ecmact.dev/docs/state)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Call a server                                                  | <a id="http-client"></a>[HTTP client](https://ecmact.dev/docs/http), <a id="data-fetching"></a>[Data fetching](https://ecmact.dev/docs/data)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Ship a custom element for other sites                          | <a id="embedding-as-a-widget"></a>[Embedding as a widget](https://ecmact.dev/docs/widgets)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Check types, exports, security and limits                      | <a id="typescript"></a>[TypeScript](https://ecmact.dev/docs/typescript), [API reference](https://ecmact.dev/docs/api), <a id="security-model"></a>[Security model](https://ecmact.dev/docs/security), [Limitations](https://ecmact.dev/docs/limitations)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

## What it is for

ECMact fits best where an interface has to live inside something else: a page you do not control, an existing application, a browser extension. Elements are real DOM elements, components and widgets are custom elements with an isolated Shadow DOM, there are no runtime dependencies, and nothing needs a framework on the host page: widgets for other sites, interactive blocks in a CMS, browser utilities, internal tools, extensions and new modules of an older application. Widgets come first: Shadow DOM keeps the styles of a widget apart from the page, and a widget talks to the page with ordinary DOM events. See [where it fits](https://ecmact.dev/docs/limitations#where-it-fits).

### When it is not the right tool

ECMact is young, and a large application would have to build part of the infrastructure itself. There is no server-side rendering or hydration<a id="server-side-rendering"></a> (importing `ecmact` is safe without a DOM, but creating elements needs one), the router is small, lists are not virtualized, and Shadow DOM needs care with forms. [The full list](https://ecmact.dev/docs/limitations#when-it-is-not-the-right-tool) is in the limitations guide.

## Compared with other libraries

The same widget, a custom element with a Shadow DOM, one style rule and a button that counts its clicks, was written in VanJS, Lit, Solid and ECMact and built with Vite as one minified script with the library inside. For ECMact 3.0.1 that script is 10.2 kB minified, 4.3 kB gzip and 3.8 kB brotli (`npm run size`, measured on 3 December 2026 on macOS with Node 22 and Vite 8.3.8). The numbers are for this small widget, not for the libraries as a whole. The [comparison page](https://ecmact.dev/docs/comparison) has all four sources, the sizes of the others and when to pick which.

## Stability

Version 3.0 is the baseline. Within 3.x nothing that the documentation describes is removed or changes its behaviour: code written for 3.0 keeps working on every later 3.x release. New features come in minor versions and fixes in patch versions.

## Browser support

The floor of 3.x is the set of Baseline widely available features at the release of 3.0.0. Calls made by the library itself use only that floor. Newer features, such as scoped custom element registries and Trusted Types, are used only where the browser has them, so the minimum browser does not rise within 3.x. Components and widgets use Custom Elements v1 and Shadow DOM, and styled components use native CSS nesting (Chrome 120, Safari 17.2, Firefox 117 and newer). The table of [Invoker attributes and `closedby`](https://ecmact.dev/docs/limitations#invoker-attributes-and-closedby) gives the minimums of attributes that you write yourself; ECMact adds no check and no fallback for them. No polyfills are included. The library tests run in Chromium, Firefox and WebKit through Playwright, headless, in CI. Details are in [Requirements](https://ecmact.dev/docs/getting-started#requirements).

## Limitations

The design limits, the limits that other guides describe and the known issues of the current release, each with its issue number, are in the [limitations guide](https://ecmact.dev/docs/limitations).

## Contributing

Bug reports and small, focused pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) has the setup, the scripts, the repository layout, the conventions and the release process<a id="development"></a><a id="repository-layout"></a><a id="imports"></a><a id="documentation-comments"></a><a id="test-rules"></a><a id="release"></a>. Report vulnerabilities privately, as the [security policy](SECURITY.md) describes.

## License

MIT
