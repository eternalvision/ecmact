import { skeleton } from './lib.mjs';

/*
 * Skeleton of `deck.mjs` (US0.2): it opens the built site in the three engines and writes an empty record.
 * US1.1 makes it work. Measures, when it does: the deck pages: captures at the widths of G03 in both languages and both themes, the Tab walk, the fans against the edges, the code deck switches, reduced motion.
 * Run from the repository root: node docs/sessions/19122026-WidgetSet/build/deck.mjs
 */
await skeleton({
  script: 'deck',
  story: 'US1.1',
  measures:
    'the deck pages: captures at the widths of G03 in both languages and both themes, the Tab walk, the fans against the edges, the code deck switches, reduced motion',
});
