import { families, sections, type Family, type WidgetSetRow } from '@site/content/widgetSet';

/** The sources of `src/widgets`, by their path from the package root. */
export type Sources = Record<string, string>;

/** The shared rule that a family draws with. `own` has none. */
export const familyFiles: Record<Family, string | undefined> = {
  brutal: 'brutal',
  'hi-tech': 'hiTech',
  organic: 'organic',
  liquid: 'glass',
  editorial: 'editorial',
  own: undefined,
};

/** The sections whose widgets are cards, and so import the shell of a card. */
export const cardSections: readonly string[] = ['show', 'ask', 'sell', 'build'];

/**
 * Finds the path of the source of a widget.
 *
 * @param tag - The tag.
 * @returns The path, with the tag in camel case.
 */
export const sourcePath = (tag: string) =>
  `/src/widgets/${tag.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())}.ts`;

/**
 * Cuts the balanced blocks that start with a head out of a source.
 *
 * @param source - The source.
 * @param head - The opening of the block: its start, up to or including its brace.
 * @returns The source without the blocks.
 */
export const without = (source: string, head: string) => {
  let text = source;
  for (let at = text.indexOf(head); at !== -1; at = text.indexOf(head)) {
    let depth = 0;
    let end = text.indexOf('{', at);
    if (end === -1) throw new Error(`no block after head: ${head}`);
    do {
      const char = text[end++];
      if (char === '{') depth++;
      if (char === '}') depth--;
    } while (depth > 0 && end < text.length);
    text = text.slice(0, at) + text.slice(end);
  }
  return text;
};

/**
 * Tells whether a source moves outside a block for `no-preference`: an animation, a transition or keyframes.
 *
 * @param source - The source of a file of `src/widgets`.
 * @returns True when it does.
 */
export const movesOutsideMotionBlock = (source: string) =>
  /(?<![\w-])(?:animation|transition)(?:-[a-z-]+)?\s*:|@keyframes/.test(
    without(source, '@media (prefers-reduced-motion: no-preference) {'),
  );

/**
 * Tells whether a source draws a mask or a `backdrop-filter` outside `@supports`.
 *
 * @param source - The source of a file of `src/widgets`.
 * @returns True when it does.
 */
export const masksOutsideSupports = (source: string) =>
  /(?<![\w-])(?:-webkit-)?(?:mask(?:-[a-z-]+)?|backdrop-filter)\s*:/.test(
    without(source, '@supports ('),
  );

/**
 * Tells whether a source draws a mask outside `@supports`; the files of `legacyBackdrop` are held to this alone.
 *
 * @param source - The source of a file of `src/widgets`.
 * @returns True when it does.
 */
export const onlyMasksOutsideSupports = (source: string) =>
  /(?<![\w-])(?:-webkit-)?mask(?:-[a-z-]+)?\s*:/.test(without(source, '@supports ('));

/**
 * Lists the files of `src/widgets` that a source imports; a type-only import brings no CSS and is not listed.
 *
 * @param source - The source.
 * @returns The paths of the files.
 */
export const importsOf = (source: string) =>
  [...source.matchAll(/(?:^|\n)import\s+(?!type\b)[^;]*?from '@site\/widgets\/([a-zA-Z]+)'/g)].map(
    (match) => `/src/widgets/${match[1]}.ts`,
  );

/**
 * Gathers the stylesheet of a widget: the text of its own file together with the text of every file of `src/widgets`
 * that it imports, however deep.
 *
 * @param path - The path of the file of the widget.
 * @param files - The sources.
 * @returns The text that holds the CSS of the widget.
 */
export const stylesheetOf = (path: string, files: Sources) => {
  const seen = new Set<string>();
  const walk = (current: string): void => {
    if (seen.has(current) || files[current] === undefined) return;
    seen.add(current);
    importsOf(files[current]).forEach(walk);
  };
  walk(path);
  return [...seen].map((name) => files[name]).join('\n');
};

/**
 * Finds what is wrong with the custom properties of a widget: a name without the prefix, and a name that no
 * stylesheet of the widget reads.
 *
 * @param tag - The tag.
 * @param properties - The custom properties the registry lists for it.
 * @param files - The sources.
 * @returns One sentence for each problem.
 */
export const propertyProblems = (tag: string, properties: string[], files: Sources) => {
  const css = stylesheetOf(sourcePath(tag), files);
  return properties.flatMap((name) => [
    ...(name.startsWith('--w-') ? [] : [`${tag}: ${name} has no --w- prefix`]),
    ...(css.includes(`var(${name}`) ? [] : [`${tag}: ${name} is read by no stylesheet`]),
  ]);
};

/**
 * Finds what is wrong with the rows of the new set: an unknown section or family, a tag twice, a row whose source
 * file is missing, and a background or a main face that its stylesheet does not draw (L03).
 *
 * @param rows - The rows.
 * @param files - The sources.
 * @returns One sentence for each problem.
 */
export const rowProblems = (rows: WidgetSetRow[], files: Sources) =>
  rows.flatMap((row, index) => [
    ...(sections.includes(row.section) ? [] : [`${row.tag}: unknown section ${row.section}`]),
    ...(families.includes(row.family) ? [] : [`${row.tag}: unknown family ${row.family}`]),
    ...(rows.findIndex((other) => other.tag === row.tag) === index
      ? []
      : [`${row.tag}: listed twice`]),
    ...(files[sourcePath(row.tag)] === undefined ? [`${row.tag}: no source file`] : []),
    ...(/^#[0-9a-f]{6}$/i.test(row.background)
      ? []
      : [`${row.tag}: background is not a #rrggbb colour`]),
    ...(files[sourcePath(row.tag)] === undefined ||
    (stylesheetOf(sourcePath(row.tag), files)
      .toLowerCase()
      .includes(row.background.toLowerCase()) &&
      stylesheetOf(sourcePath(row.tag), files).toLowerCase().includes(row.face.toLowerCase()))
      ? []
      : [`${row.tag}: the stylesheet does not draw its background and its face`]),
  ]);

/**
 * Finds what is wrong with the rule of a family in the source of a widget: the shared rule of its family is not
 * imported, the rule of another family is, or a card does not import the shell of a card.
 *
 * @param rows - The rows.
 * @param files - The sources.
 * @returns One sentence for each problem.
 */
export const familyProblems = (rows: WidgetSetRow[], files: Sources) =>
  rows.flatMap((row) => {
    const imports = importsOf(files[sourcePath(row.tag)] ?? '');
    const own = familyFiles[row.family];
    const others = Object.values(familyFiles).filter(
      (name): name is string => name !== undefined && name !== own,
    );
    return [
      ...(own !== undefined && !imports.includes(`/src/widgets/${own}.ts`)
        ? [`${row.tag}: does not import ${own}`]
        : []),
      ...others
        .filter((name) => imports.includes(`/src/widgets/${name}.ts`))
        .map((name) => `${row.tag}: imports ${name}, the rule of another family`),
      ...(cardSections.includes(row.section) && !imports.includes('/src/widgets/card.ts')
        ? [`${row.tag}: does not import card`]
        : []),
    ];
  });

/**
 * Counts the rows of the set by a key and says which limit a count passes.
 *
 * @param rows - The rows.
 * @param key - The field to count by.
 * @param limits - The most rows for each value.
 * @returns One sentence for each value that has too many rows.
 */
export const overCount = (
  rows: WidgetSetRow[],
  key: 'family' | 'section',
  limits: Record<string, number>,
) =>
  Object.entries(limits).flatMap(([value, most]) => {
    const count = rows.filter((row) => row[key] === value).length;
    return count > most ? [`${key} ${value}: ${count} rows, at most ${most}`] : [];
  });

/**
 * Finds the pairs of `own` rows that share their background colour or their main face (L03).
 *
 * @param rows - The rows.
 * @returns One sentence for each pair.
 */
export const ownAlike = (rows: WidgetSetRow[]) => {
  const own = rows.filter((row) => row.family === 'own');
  return own.flatMap((a, index) =>
    own
      .slice(index + 1)
      .flatMap((b) => [
        ...(a.background.toLowerCase() === b.background.toLowerCase()
          ? [`${a.tag} and ${b.tag} share the background ${a.background}`]
          : []),
        ...(a.face.toLowerCase() === b.face.toLowerCase()
          ? [`${a.tag} and ${b.tag} share the face ${a.face}`]
          : []),
      ]),
  );
};

/**
 * Tells whether a source imports the list of the new set, or re-exports it. A type-only import is allowed: it bundles nothing.
 *
 * @param source - The source of a file.
 * @returns True when it does.
 */
export const importsWidgetSet = (source: string) =>
  /(?:^|\n)(?:import|export)\s+(?!type\b)[^;]*?from '@site\/content\/widgetSet'|import\('@site\/content\/widgetSet'\)/.test(
    source,
  );

/**
 * The four files of the first set that draw a `backdrop-filter` outside `@supports`. They leave with the old set in
 * the switch (US6.2); the guard of `@supports` holds for every other file of `src/widgets`, and a file that stops
 * drawing it must leave this list.
 */
export const legacyBackdrop = [
  '/src/widgets/marketChart.ts',
  '/src/widgets/nowPlaying.ts',
  '/src/widgets/proofClock.ts',
  '/src/widgets/weatherStrip.ts',
];

/**
 * The four files of today that still draw a control the browser draws: `select` in `fretMap.ts` and `printQuote.ts`,
 * a checkbox in `nameBadge.ts`, range inputs in `proofClock.ts`. They leave with the flip of US6.2, and the list goes
 * with them; the scan of C01 holds for every other file, and a file that stops drawing one must leave this list.
 */
export const legacyNativeControls = [
  '/src/widgets/fretMap.ts',
  '/src/widgets/nameBadge.ts',
  '/src/widgets/printQuote.ts',
  '/src/widgets/proofClock.ts',
];

/** The input types that the browser draws a control for (C01): a box, a track, a spinner, a picker or a file button. */
const drawnInputTypes = [
  'checkbox',
  'radio',
  'range',
  'number',
  'date',
  'datetime-local',
  'month',
  'week',
  'time',
  'color',
  'file',
  'search',
];

/** The one file that may draw a range input, and only the one that draws nothing (C06). */
export const emptyRangeFiles = ['/src/widgets/controls.ts'];

/**
 * Cuts the comments out of a source, so that a sentence that names a control is not read as one.
 *
 * @param source - The source.
 * @returns The source without block comments and line comments.
 */
export const withoutComments = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

/**
 * Finds the controls that the browser draws in a source of `src/widgets` (C01): an input of a type with its own
 * drawing, a `select`, a `progress` or a `meter` element, and the `controls` attribute of a media element. One range
 * input is allowed, in the files of `emptyRangeFiles` only, when it is made with `class: 'c-range'` and the same
 * source styles `.c-range` with `appearance: none` and a transparent background: the one that draws nothing (C06).
 *
 * @param source - The source of a file of `src/widgets`.
 * @param path - The path of the file, such as `/src/widgets/controls.ts`.
 * @returns One sentence for each control found.
 */
export const nativeControls = (source: string, path = '') => {
  const text = withoutComments(source);
  const found: string[] = [];
  const kinds = drawnInputTypes.join('|');
  const quoted = new RegExp(`\\btype['"]?\\s*[:=,]\\s*['"\`](${kinds})['"\`]`, 'g');
  const bare = new RegExp(`<input\\b[^>]*\\btype=(${kinds})\\b`, 'g');
  // the one range input of the one file that draws it: it must carry the class that the stylesheet makes transparent
  const marked =
    emptyRangeFiles.includes(path) &&
    /input\(\{\s*class:\s*'c-range',\s*type:\s*'range'/.test(text) &&
    /\.c-range\s*\{[^}]*appearance:\s*none[^}]*background:\s*transparent/.test(text);
  let spared = !marked;
  [...text.matchAll(quoted), ...text.matchAll(bare)]
    .filter((match) => {
      if (match[1] !== 'range' || spared) return true;
      spared = true;
      return false;
    })
    .forEach((match) => found.push(`input of type ${match[1]}`));
  [...text.matchAll(/createElement\(\s*['"`](select|progress|meter|datalist)['"`]/g)].forEach(
    (match) => found.push(`${match[1]} element`),
  );
  [...text.matchAll(/<(select|progress|meter|datalist)\b/g)].forEach((match) =>
    found.push(`${match[1]} element`),
  );
  [...text.matchAll(/\{[^{}]*\b(select|progress|meter|datalist)\b[^{}]*\}\s*=\s*tags\b/g)].forEach(
    (match) => found.push(`${match[1]} element`),
  );
  [...text.matchAll(/\btags\.(select|progress|meter|datalist)\b/g)].forEach((match) =>
    found.push(`${match[1]} element`),
  );
  if (
    /(?<![\w-])controls\s*[:=]|['"]controls['"]|\.controls\b|<(?:audio|video)\b[^>]*\bcontrols\b/.test(
      text,
    )
  )
    found.push('controls attribute');
  return found;
};

/** The files of `src/widgets` that may write to a storage (B06), a closed list; a story of the set adds its own file. */
export const storageFiles = ['/src/widgets/whatsNew.ts', '/src/widgets/readerControls.ts'];

/**
 * Finds the calls of a storage in a source (B06): the local and the session storage, the database, a cookie and the
 * cache storage.
 *
 * @param source - The source of a file of `src/widgets`.
 * @returns The names found, once each.
 */
export const storageCalls = (source: string) => [
  ...new Set(
    [
      ...withoutComments(source).matchAll(
        /\b(localStorage|sessionStorage|indexedDB|cookieStore|caches|navigator\.storage)\b|\.(cookie)\b|['"](cookie)['"]/g,
      ),
    ].map((match) => (match[1] ?? match[2] ?? match[3])!),
  ),
];

/**
 * The one file of the first set that keeps a value in a storage: the count of `rowCounter.ts`. It leaves with the old
 * set in the switch (US6.2), and the list goes with it.
 */
export const legacyStorage = ['/src/widgets/rowCounter.ts'];
