import { skeleton } from './lib.mjs';

/*
 * Skeleton of `glass.mjs` (US0.2): it opens the built site in the three engines and writes an empty record.
 * US4.1 makes it work. Measures, when it does: the three liquid widgets over a white, a black and a grey page, in both tones, with and without the filter.
 * Run from the repository root: node docs/sessions/19122026-WidgetSet/build/glass.mjs
 */
await skeleton({
  script: 'glass',
  story: 'US4.1',
  measures:
    'the three liquid widgets over a white, a black and a grey page, in both tones, with and without the filter',
});
