import { createHash } from 'node:crypto';

/** The comment of `preview.html` that the build replaces with the importmap. */
const importmapMark = '<!-- importmap -->';

/**
 * Writes the importmap of the preview page, which maps `ecmact` to the runtime of this build.
 *
 * @param template - The text of `preview.html`.
 * @param runtimePath - The address of `index.js` on the playground.
 * @returns The page with the importmap in place of its mark.
 * @throws {Error} When the page has no mark, so a page without an importmap is never built.
 */
export const previewPage = (template: string, runtimePath: string): string => {
  if (!template.includes(importmapMark))
    throw new Error(`preview.html has no ${importmapMark} mark for the importmap`);
  const map = JSON.stringify({ imports: { ecmact: runtimePath } });
  return template.replace(importmapMark, () => `<script type="importmap">${map}</script>`);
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
