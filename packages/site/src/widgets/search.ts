/**
 * The search of section 7.5 of the specification: a plain one over an index that the host page gives. The query,
 * without case, is looked for in the title and the hint of an entry; a match at the start of the title comes first.
 */

/** The most entries that are read from an index. */
export const indexLimit = 2000;

/** One entry of an index. */
export interface IndexEntry {
  /** What the entry is called. */
  title: string;
  /** A short word beside the title. */
  hint: string;
  /** Where the entry leads. The widget passes it through `safeHref` before it uses it. */
  href: string;
  /** The part of the index that holds the entry; empty for none. */
  scope: string;
}

/** An entry with its title and its hint without case, made once for each index. */
export interface Searchable {
  /** The entry. */
  entry: IndexEntry;
  /** The title in lower case. */
  title: string;
  /** The hint in lower case. */
  hint: string;
}

/**
 * Reads an index: `[{ "title": text, "hint": text, "href": address, "scope": text }]`. An item without a title or an
 * address is left out, a missing hint or scope is empty, and at most two thousand entries are read. A list that has
 * items and no readable one is another shape.
 *
 * @param raw - The parsed JSON.
 * @returns The entries, or `undefined` for another shape.
 */
export const readIndex = (raw: unknown) => {
  if (!Array.isArray(raw)) return undefined;
  const read: IndexEntry[] = [];
  for (const item of raw as unknown[]) {
    if (read.length === indexLimit) break;
    const { title, hint, href, scope } = (item ?? {}) as Partial<Record<keyof IndexEntry, unknown>>;
    if (typeof title !== 'string' || !title.trim() || typeof href !== 'string') continue;
    read.push({
      title,
      href,
      hint: typeof hint === 'string' ? hint : '',
      scope: typeof scope === 'string' ? scope : '',
    });
  }
  return raw.length > 0 && read.length === 0 ? undefined : read;
};

/**
 * Makes the entries ready to be searched.
 *
 * @param entries - The index.
 * @returns The entries with their texts in lower case.
 */
export const searchable = (entries: IndexEntry[]): Searchable[] =>
  entries.map((entry) => ({
    entry,
    title: entry.title.toLowerCase(),
    hint: entry.hint.toLowerCase(),
  }));

/**
 * Names the scopes of an index, in the order of its entries.
 *
 * @param entries - The index.
 * @returns The names, each once.
 */
export const scopesOf = (entries: IndexEntry[]) => [
  ...new Set(entries.map((entry) => entry.scope).filter((scope) => scope.trim() !== '')),
];

/**
 * Finds the entries that hold the query in their title or their hint, without case. A query of nothing but space finds
 * nothing.
 *
 * @param index - The entries made ready by `searchable`.
 * @param query - What the visitor typed.
 * @param scope - The scope to look in, with the entries that name none; `undefined` looks in every entry.
 * @param max - The most results.
 * @returns The entries whose title starts with the query, then the others, each group in the order of the index.
 */
export const search = (
  index: Searchable[],
  query: string,
  scope: string | undefined,
  max: number,
) => {
  const wanted = query.trim().toLowerCase();
  const first: IndexEntry[] = [];
  const later: IndexEntry[] = [];
  if (wanted === '') return first;
  for (const { entry, title, hint } of index) {
    if (first.length >= max) break;
    // an entry that names no scope belongs to every one (section 7.5).
    if (scope !== undefined && entry.scope.trim() !== '' && entry.scope !== scope) continue;
    if (title.startsWith(wanted)) first.push(entry);
    else if (later.length < max && (title.includes(wanted) || hint.includes(wanted)))
      later.push(entry);
  }
  return [...first, ...later].slice(0, max);
};
