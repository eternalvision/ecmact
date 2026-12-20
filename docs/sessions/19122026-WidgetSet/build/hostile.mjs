import { skeleton } from './lib.mjs';

/*
 * Skeleton of `hostile.mjs` (US0.2): it opens the built site in the three engines and writes an empty record.
 * US1.1 makes it work. Measures, when it does: every widget on a page with hostile CSS and a dark ground.
 * Run from the repository root: node docs/sessions/19122026-WidgetSet/build/hostile.mjs
 */
await skeleton({
  script: 'hostile',
  story: 'US1.1',
  measures: 'every widget on a page with hostile CSS and a dark ground',
});
