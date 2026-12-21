/**
 * A model of how Cloudflare serves the static assets of a Worker: the rules of `_headers` and the default
 * `html_handling`, `auto-trailing-slash`. Read in the documentation of Cloudflare, not tried on a deployment; the
 * first deployment compares it with the real headers. Placeholders and absolute addresses are not modelled.
 */

/** One rule of `_headers`. */
export interface HeaderRule {
  /** The path, with at most one `*`. */
  path: string;
  /** The headers it sets, names in lower case, in the order of the file. */
  set: [name: string, value: string][];
  /** The names, in lower case, it removes from what earlier rules set. */
  detach: string[];
}

/** What a request for a path is answered with. */
export type AssetAnswer =
  { status: 200; file: string } | { status: 307; location: string } | { status: 404 };

/**
 * Parses the text of `_headers`. Blocks with the same path are one rule.
 *
 * @param text - The text of the file.
 * @returns The rules in the order in which Cloudflare applies them: by the bytes of their paths.
 * @throws {Error} When a line is not one the model reads.
 */
export const parseHeaders = (text: string): HeaderRule[] => {
  const rules = new Map<string, HeaderRule>();
  let current: HeaderRule | undefined;

  for (const line of text.split('\n')) {
    const content = line.trim();
    if (content === '' || content.startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      if (!content.startsWith('/') || content.includes(':') || content.split('*').length > 2)
        throw new Error(`_headers: path not modelled: ${content}`);
      current = rules.get(content) ?? { path: content, set: [], detach: [] };
      rules.set(content, current);
      continue;
    }
    if (current === undefined) throw new Error(`_headers: header before a path: ${content}`);
    if (content.startsWith('!')) {
      const name = /^!\s+([\w-]+)$/.exec(content)?.[1];
      if (name === undefined) throw new Error(`_headers: not a detach: ${content}`);
      current.detach.push(name.toLowerCase());
      continue;
    }
    const colon = content.indexOf(':');
    if (colon < 1) throw new Error(`_headers: not a header: ${content}`);
    current.set.push([content.slice(0, colon).toLowerCase(), content.slice(colon + 1).trim()]);
  }

  return [...rules.values()].sort((a, b) =>
    Buffer.compare(Buffer.from(a.path), Buffer.from(b.path)),
  );
};

/**
 * Tells whether a path is one a rule is for. A splat matches any characters, slashes included.
 *
 * @param pattern - The path of the rule.
 * @param path - The path of the request.
 * @returns Whether the rule applies.
 */
const matches = (pattern: string, path: string): boolean => {
  const [start = '', end] = pattern.split('*');
  if (end === undefined) return path === start;
  return path.length >= start.length + end.length && path.startsWith(start) && path.endsWith(end);
};

/**
 * Applies every rule that matches a path: each first detaches, then sets; a header set twice is joined with a comma.
 *
 * @param rules - The rules in the order of `parseHeaders`.
 * @param path - The path of the request, without its query.
 * @returns The headers the rules give, names in lower case.
 */
export const headersOf = (rules: HeaderRule[], path: string): Record<string, string> => {
  const headers = new Map<string, string>();
  for (const rule of rules) {
    if (!matches(rule.path, path)) continue;
    for (const name of rule.detach) headers.delete(name);
    for (const [name, value] of rule.set) {
      const before = headers.get(name);
      headers.set(name, before === undefined ? value : `${before}, ${value}`);
    }
  }
  return Object.fromEntries(headers);
};

/**
 * Finds what a path is answered with under `auto-trailing-slash`: a page is served without `.html`, the index of a
 * folder with a slash, and every other spelling of them is redirected there with a `307`.
 *
 * @param path - The path of the request, without its query.
 * @param files - The files of the assets, by path from their folder.
 * @returns The file, the redirect, or a 404.
 */
export const resolveAsset = (path: string, files: string[]): AssetAnswer => {
  for (const file of files) {
    if (!file.endsWith('.html')) {
      if (path === `/${file}`) return { status: 200, file };
      continue;
    }
    const name = `/${file.slice(0, -'.html'.length)}`;
    const isIndex = name.endsWith('/index');
    const base = isIndex ? name.slice(0, -'/index'.length) : name;
    const canonical = isIndex ? `${base}/` : base;
    if (path === canonical) return { status: 200, file };
    const spellings = [`${base}.html`, `${base}/index`, `${base}/index.html`];
    // The documented table sends the other spellings of a folder to its path without the slash, which redirects
    // once more.
    if (isIndex && base !== '') {
      if (path === base) return { status: 307, location: canonical };
      if (spellings.includes(path)) return { status: 307, location: base };
    } else if ([...spellings, `${base}/`].includes(path))
      return { status: 307, location: canonical };
  }
  return { status: 404 };
};
