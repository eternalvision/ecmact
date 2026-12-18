/* global fetch, AbortSignal, Buffer */
import fs from 'node:fs';
import path from 'node:path';

/*
 * The one-time fetch of the fonts of the widget looks (US4.1, D108, V06). Run from the repository root, after the
 * owner has said yes to the list:
 *
 *   node scripts/widget-fonts.mjs
 *
 * For each family of the probe record (`measure/fonts.json`, without Geist and Geist Mono, which the site serves
 * itself) it asks the Google Fonts css2 endpoint with the exact axes the looks use, keeps the `latin` and `cyrillic`
 * subsets, downloads each woff2 file once, copies the `OFL.txt` of the family from the public repository
 * google/fonts, and writes `packages/site/src/widgets/fonts.ts` (the manifest that `kit.ts` reads). A file is
 * committed as it is served, never edited or renamed inside (three families have a Reserved Font Name). Nothing is
 * sent but the family names; no cookie, no credentials. Nothing is fetched at build time or at run time.
 */
const RECORD = 'docs/sessions/17122026-SiteRedesign/measure/fonts.json';
const FILES = 'packages/site/widget-public/fonts';
const MANIFEST = 'packages/site/src/widgets/fonts.ts';
const SUBSETS = ['latin', 'cyrillic'];
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

/**
 * Fetches an address with a time limit, and stops the script on any failure: a half-fetched set must not be
 * committed.
 *
 * @param {string} url - The address.
 * @param {boolean} binary - Whether to read bytes instead of text.
 * @returns {Promise<string | Uint8Array>} The body.
 */
const get = async (url, binary = false) => {
  const response = await fetch(url, {
    headers: { 'user-agent': UA },
    signal: AbortSignal.timeout(30000),
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return binary ? Buffer.from(await response.arrayBuffer()) : await response.text();
};

/**
 * Turns a family name into the key that `kit.ts` and the stylesheets use.
 *
 * @param {string} family - The family name.
 * @returns {string} The key.
 */
const keyOf = (family) => family.toLowerCase().replaceAll(' ', '-');

/**
 * Reads the `@font-face` blocks of a css2 answer, with the subset named in the comment before each block.
 *
 * @param {string} css - The answer.
 * @returns {{ subset: string, style: string, weight: string, range: string, url: string }[]} The blocks.
 */
const blocks = (css) =>
  [...css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*@font-face\s*\{([^}]*)\}/g)].map(
    ([, subset, body]) => ({
      subset,
      style: /font-style:\s*(\w+)/.exec(body)?.[1] ?? 'normal',
      weight: /font-weight:\s*([\d ]+);/.exec(body)?.[1].trim() ?? '400',
      stretch: /font-stretch:\s*([\d.]+)%/.exec(body)?.[1] ?? '',
      range: /unicode-range:\s*([^;]+);/.exec(body)?.[1].trim() ?? '',
      url: /url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2)\)/.exec(body)?.[1] ?? '',
    }),
  );

const record = JSON.parse(fs.readFileSync(RECORD, 'utf8'));
fs.mkdirSync(FILES, { recursive: true });
const manifest = {};
let bytes = 0;

for (const row of record.rows) {
  if (row.family.startsWith('Geist')) continue;
  const key = keyOf(row.family);
  /** @type {Map<string, { subset: string, style: string, weights: number[], range: string }>} */
  const merged = new Map();
  for (const ask of row.asks) {
    const css = await get(`https://fonts.googleapis.com/css2?family=${ask}&display=swap`);
    for (const block of blocks(css)) {
      if (!SUBSETS.includes(block.subset)) continue;
      if (block.url === '') throw new Error(`no woff2 address for ${row.family} ${block.subset}`);
      const id = `${block.url}|${block.style}|${block.stretch}`;
      const known = merged.get(id) ?? { ...block, weights: [] };
      known.weights.push(...block.weight.split(' ').map(Number));
      merged.set(id, known);
    }
  }
  const files = [];
  const taken = new Set();
  for (const [id, entry] of merged) {
    const [url] = id.split('|');
    const stretch = entry.stretch === '' ? '' : `-w${entry.stretch.replace('.', '-')}`;
    const low = Math.min(...entry.weights);
    const high = Math.max(...entry.weights);
    const weight = low === high ? String(low) : `${low} ${high}`;
    const name = `${key}-${entry.subset}${entry.style === 'italic' ? '-italic' : ''}${stretch}${
      low === high ? `-${low}` : ''
    }.woff2`;
    if (taken.has(name)) throw new Error(`two files would be named ${name}`);
    taken.add(name);
    const body = await get(url, true);
    fs.writeFileSync(path.join(FILES, name), body);
    bytes += body.length;
    files.push({
      file: name,
      weight,
      style: entry.style,
      ...(entry.stretch === '' ? {} : { stretch: `${entry.stretch}%` }),
      range: entry.range,
    });
  }
  files.sort((a, b) => a.file.localeCompare(b.file));
  manifest[key] = { files };
  const licence = await get(
    `https://raw.githubusercontent.com/google/fonts/main/${row.licence.folder}/${row.family.replaceAll(' ', '').toLowerCase()}/OFL.txt`,
  );
  fs.writeFileSync(path.join(FILES, `OFL-${key}.txt`), licence);
  console.log(`${row.family}: ${files.length} files`);
}

const header = `/** One file of a family: a subset of it, as the woff2 file that \`kit.ts\` registers. */
export interface FontFile {
  /** The name of the file under \`fonts/\`, beside the bundle. */
  file: string;
  /** The weight, or a range of weights for a variable file. */
  weight: string;
  /** The style of the file. */
  style: 'normal' | 'italic';
  /** The width of the file as a percentage, for a family whose width is pinned, such as \`112.5%\`. */
  stretch?: string;
  /** The \`unicode-range\` of the subset, as the source of the file gives it. */
  range: string;
}

/** A family of the looks. */
export interface FontFamily {
  /** Its files, so that a page loads only the subsets its text needs. */
  files: FontFile[];
}

/**
 * The families of the widget looks, by key. Made from the css2 answers of Google Fonts by \`scripts/widget-fonts.mjs\`,
 * and committed with the files (D108); never edited by hand.
 */
export const widgetFonts: Record<string, FontFamily> = ${JSON.stringify(manifest, null, 2)};
`;
fs.writeFileSync(MANIFEST, header);
console.log('Now run: npx prettier --write packages/site/src/widgets/fonts.ts');
console.log(`${bytes} bytes of woff2 in ${FILES}`);
