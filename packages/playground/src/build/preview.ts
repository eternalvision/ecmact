import { createHash } from 'node:crypto';

/** The comment of `preview.html` that the build replaces with the importmap. */
const importmapMark = '<!-- importmap -->';

/** The comment of `preview.html` that the build replaces with the inline bridge. */
const bridgeMark = '<!-- bridge -->';

/**
 * Writes the preview page: the importmap, which maps `ecmact` to the runtime of this build, and the bridge.
 *
 * @param template - The text of `preview.html`.
 * @param runtimePath - The address of `index.js` on the playground.
 * @param bridge - The text of the bridge.
 * @returns The page with both scripts in place of their marks.
 * @throws {Error} When the page lacks a mark, so a page without an importmap or a bridge is never built.
 */
export const previewPage = (template: string, runtimePath: string, bridge: string): string => {
  for (const mark of [importmapMark, bridgeMark])
    if (!template.includes(mark)) throw new Error(`preview.html has no ${mark} mark`);
  const map = JSON.stringify({ imports: { ecmact: runtimePath } });
  return template
    .replace(importmapMark, () => `<script type="importmap">${map}</script>`)
    .replace(bridgeMark, () => `<script>${bridge}</script>`);
};

/**
 * Hashes the inline scripts of a built page, which the policy of the preview allows by these hashes (H03).
 *
 * @param html - The text of the page.
 * @returns One `'sha256-…'` source for each script without an address, in the order of the page.
 */
export const inlineScriptHashes = (html: string): string[] =>
  [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script[^>]*>/gi)]
    .filter(([, attributes]) => !/\ssrc\s*=/i.test(String(attributes)))
    .map(([, , text]) => `'sha256-${createHash('sha256').update(String(text)).digest('base64')}'`);

/**
 * Escapes a value for a double-quoted attribute.
 *
 * @param value - The text.
 * @returns The text with `&` and `"` written as entities.
 */
const attribute = (value: string): string => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/**
 * Writes the facts of the build into the head of the shell as `<meta name="play-…">` elements, which the shell reads
 * (a `<meta>` is no script, so the policy of the shell stays as it is).
 *
 * @param template - The text of `index.html`.
 * @param facts - The facts by name: `types`, `version`, `commit`, `docs`.
 * @returns The page with the elements before `</head>`.
 * @throws {Error} When the page has no `</head>`.
 */
export const shellPage = (template: string, facts: Record<string, string>): string => {
  if (!template.includes('</head>')) throw new Error('index.html has no head');
  const tags = Object.entries(facts)
    .map(([name, content]) => `<meta name="play-${name}" content="${attribute(content)}" />`)
    .join('');
  return template.replace('</head>', () => `${tags}</head>`);
};
