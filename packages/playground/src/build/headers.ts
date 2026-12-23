/** What the headers of the playground depend on. */
export interface HeadersOptions {
  /** The address the playground is served from; only its origin is used. */
  origin: string;
  /** The `'sha256-…'` sources of the inline scripts of `preview.html`. */
  previewHashes: string[];
  /**
   * The paths of the files under `/runtime/<hash>/`. Each gets its own rule, so a path of a hash that does not exist
   * matches none: a 404 would otherwise be kept for a year with the `immutable` of the rule.
   */
  runtimeFiles: string[];
}

/**
 * Writes one rule of `_headers`.
 *
 * @param path - The path or pattern of the rule.
 * @param lines - Its header lines, `Name: value`.
 * @returns The block of the rule.
 */
const rule = (path: string, lines: string[]): string =>
  [path, ...lines.map((line) => `  ${line}`)].join('\n');

/**
 * Writes the text of `_headers` (H02 to H04). The shell, the preview and the runtime have their own rules and no
 * path matches two policies, because Cloudflare joins them and a browser would enforce both (PG6).
 *
 * @param options - The origin, the hashes and the runtime files.
 * @returns The text of the file.
 */
export const headers = ({ origin, previewHashes, runtimeFiles }: HeadersOptions): string => {
  const self = new URL(origin).origin;
  const shell = [
    `default-src 'none'`,
    `script-src ${self}`,
    // Monaco writes `<style>` elements and `style` attributes, and underlines errors with a `data:` image.
    `style-src ${self} 'unsafe-inline'`,
    `worker-src ${self}`,
    `connect-src ${self}`,
    `img-src ${self} data:`,
    `font-src ${self}`,
    `frame-src ${self}/preview`,
    `frame-ancestors 'none'`,
    `base-uri 'none'`,
    // The export submits a form to StackBlitz (D176).
    `form-action https://stackblitz.com`,
  ];
  const preview = [
    `sandbox allow-scripts allow-forms`,
    `frame-ancestors ${self}`,
    `default-src 'none'`,
    // No other script than the runtime and the `blob:` of a run (H04); the slash makes it a prefix.
    ['script-src', `${self}/runtime/`, 'blob:', ...previewHashes].join(' '),
    `style-src 'unsafe-inline' ${self}`,
    `img-src * data: blob:`,
    `font-src * data: blob:`,
    `media-src * data: blob:`,
    `connect-src *`,
  ];
  /**
   * Writes the header line of a policy.
   *
   * @param directives - The directives.
   * @returns The lines of the rule.
   */
  const policy = (directives: string[]): string[] => [
    `Content-Security-Policy: ${directives.join('; ')}`,
  ];

  return `${[
    rule('/', policy(shell)),
    rule('/preview', policy(preview)),
    rule('/preview.html', policy(preview)),
    ...runtimeFiles.map((file) =>
      rule(file, [
        'Access-Control-Allow-Origin: *',
        'Cache-Control: public, max-age=31536000, immutable',
      ]),
    ),
  ].join('\n\n')}\n`;
};
