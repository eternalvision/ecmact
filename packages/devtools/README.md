# ecmact-devtools

The dev tools of ECMact: a Vite plugin that adds an overlay to the dev server. Not published yet; today it injects
its two scripts, which do nothing.

```ts
// vite.config.ts
import { devtools } from 'ecmact-devtools';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [devtools()] });
```

| Option     | Default         | What it is                                                                         |
| ---------- | --------------- | ---------------------------------------------------------------------------------- |
| `corner`   | `'bottom-left'` | Where the indicator starts: `bottom-left`, `bottom-right`, `top-left`, `top-right` |
| `shortcut` | `'Alt+Shift+E'` | One or more of `Alt`, `Shift`, `Ctrl`, `Meta` and a letter or digit, or `false`    |

The plugin acts on the dev server only: `vite build`, `vite preview` and Vitest leave it out.
