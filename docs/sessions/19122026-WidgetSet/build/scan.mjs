import { skeleton } from './lib.mjs';

/*
 * Skeleton of `scan.mjs` (US0.2): it opens the built site in the three engines and writes an empty record.
 * US3.2 makes it work. Measures, when it does: the rendered code of qr-share decoded back to its address by jsqr.
 * Run from the repository root: node docs/sessions/19122026-WidgetSet/build/scan.mjs
 */
await skeleton({
  script: 'scan',
  story: 'US3.2',
  measures: 'the rendered code of qr-share decoded back to its address by jsqr',
});
