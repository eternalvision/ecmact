# {{name}}

An [ECMact](https://github.com/eternalvision/ecmact) app built with Vite and TypeScript: a router with a layout, a page that loads data, a form and a "not found" page. The sample content (the notes, the contact form) is there to be replaced.

```bash
npm install
npm run dev
```

Open the address that Vite prints and edit `src/pages/home.ts`. The scripts run with `pnpm`, `yarn run` and `bun run` too. Write `yarn run check` and not `yarn check`, which is a built-in command of Yarn 1.

## Scripts

| Command             | Description                                              |
| ------------------- | -------------------------------------------------------- |
| `npm run dev`       | Start the dev server                                     |
| `npm run build`     | Type check and build to `dist/`                          |
| `npm run preview`   | Preview the production build                             |
| `npm test`          | Run the tests (Vitest, happy-dom)                        |
| `npm run lint`      | Lint with ESLint (`lint:fix` fixes what it can)          |
| `npm run format`    | Format with Prettier (`format:check` only checks)        |
| `npm run typecheck` | Type check without building                              |
| `npm run check`     | Type check, lint, check the formatting and run the tests |

## Project

| Path                    | What it holds                                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `src/main.ts`           | The entry: loads the page stylesheets, calls `setup()` and mounts the router's outlet.                                         |
| `src/setup.ts`          | `configure({ shadow: false })`: components render into the light DOM, so the stylesheets reach them.                           |
| `src/router.ts`         | The routes: the layout, its children and the `*` child that shows "not found". Scroll restoration and view transitions are on. |
| `src/pages/layout.ts`   | The layout: the navigation of `router.link`s and the outlet.                                                                   |
| `src/pages/home.ts`     | Home, with the counter.                                                                                                        |
| `src/pages/notes.ts`    | Notes: `defineRoute` with a `load` that fetches `public/notes.json`, and three states with `match`.                            |
| `src/pages/contact.ts`  | Contact: a native form with `bind`, the browser's validation and the result shown with `show`. It sends nothing.               |
| `src/pages/notFound.ts` | The page for an address that no route matches.                                                                                 |
| `src/components/`       | The counter.                                                                                                                   |
| `src/styles.css`        | The color variables: ink and paper, light and dark by system.                                                                  |
| `src/reset.css`         | A small reset.                                                                                                                 |
| `src/app.css`           | The styles of the app, and the `prefers-reduced-motion` rule next to the view transition.                                      |
| `public/notes.json`     | Forty sample notes. Replace the file, or the address in `loadNotes`, with your data.                                           |
| `public/favicon.png`    | The favicon.                                                                                                                   |

A component is a function that returns an element. `tags.button(...)` makes a plain element, and `em.Counter(...)` wraps elements in a component. Props and children accept signals and functions, so `` () => `Count: ${count.value}` `` updates by itself. Components render into the light DOM, with no shadow root and no `css` prop: write their styles in `src/app.css`. Each page has a test next to it, and `npm test` runs them. See the [documentation](https://github.com/eternalvision/ecmact#readme) for props, signals, routing and data fetching.

## Code quality

- **Prettier** (`.prettierrc`): 100 columns, single quotes, trailing commas, semicolons, LF. `.editorconfig` and `.vscode/settings.json` make editors follow it (format on save, ESLint fixes on save).
- **ESLint** (`eslint.config.ts`): `@eslint/js` plus the strict and stylistic type-checked rule sets of `typescript-eslint`, with extra rules for correctness (`eqeqeq`, `curly`, `no-eval`, `switch-exhaustiveness-check`), safety (`innerHTML` and friends are forbidden) and style (type imports, naming, sorted import members). `eslint-config-prettier` comes last, so the two never disagree.
