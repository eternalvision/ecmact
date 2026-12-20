import { skeleton } from './lib.mjs';

/*
 * Skeleton of `starter.mjs` (US0.2): it opens the built site in the three engines and writes an empty record.
 * US8.1 makes it work. Measures, when it does: the two pages of the starter in the three variants.
 * Run from the repository root: node docs/sessions/19122026-WidgetSet/build/starter.mjs
 */
await skeleton({
  script: 'starter',
  story: 'US8.1',
  measures: 'the two pages of the starter in the three variants',
});
