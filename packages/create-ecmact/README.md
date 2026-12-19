<p align="center">
  <img src="https://raw.githubusercontent.com/eternalvision/ecmact/main/public/ecmact-logo.png" alt="ECMact" width="320" />
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/create-ecmact"><img src="https://img.shields.io/npm/v/create-ecmact?logo=npm&color=CB3837&label=npm" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/create-ecmact"><img src="https://img.shields.io/npm/dm/create-ecmact?logo=npm&color=CB3837" alt="npm downloads" /></a>
  <a href="https://www.npmjs.com/package/ecmact"><img src="https://img.shields.io/npm/v/ecmact?logo=npm&color=CB3837&label=ecmact" alt="ecmact version" /></a>
  <a href="https://eternalvision.github.io/ecmact/"><img src="https://img.shields.io/badge/website-docs%20and%20demos-745f44" alt="website" /></a>
</p>

# create-ecmact

Scaffold an [ECMact](https://github.com/eternalvision/ecmact) app with Vite and TypeScript. ECMact builds reactive interfaces on native Web Components, which suits widgets for other sites, small self-contained apps, internal tools and browser extensions.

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
| `-t, --template` | What to create: `app` (default) or `widget`.                  |
| `--tailwind`     | Add Tailwind CSS, wired in as a shared stylesheet (app only). |
| `--no-tailwind`  | Skip the Tailwind question.                                   |
| `-y, --yes`      | Use the defaults (`my-ecmact-app`, no Tailwind), ask nothing. |
| `-f, --force`    | Write into a directory that is not empty.                     |
| `-h, --help`     | Show the options.                                             |

The generated project is a small welcome page in the bronze tokens of the documentation site: the ECMact mark drawn inline, a hint about `src/app.ts`, a counter and a few links, dark by default and light when the system prefers light. Its font stacks name Geist first and fall back to the system; the page loads no font file, requests no other origin and no image other than its favicon. The project comes with a test and with Prettier and ESLint configured in detail (`npm run check` runs everything). The scaffolder needs Node 20.19 or newer, and the generated project needs Node 22.12 or newer (Vitest 5).

Documentation: https://github.com/eternalvision/ecmact#readme
