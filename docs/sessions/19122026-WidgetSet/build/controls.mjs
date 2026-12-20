import { skeleton } from './lib.mjs';

/*
 * Skeleton of `controls.mjs` (US0.2): it opens the built site in the three engines and writes an empty record.
 * US1.2 makes it work. Measures, when it does: every control: keys, pointer and touch drag, paste, a refused clipboard, the size of every target.
 * Run from the repository root: node docs/sessions/19122026-WidgetSet/build/controls.mjs
 */
await skeleton({
  script: 'controls',
  story: 'US1.2',
  measures:
    'every control: keys, pointer and touch drag, paste, a refused clipboard, the size of every target',
});
