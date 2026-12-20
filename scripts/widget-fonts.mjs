/* global fetch, AbortSignal, Buffer */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/*
 * The fonts of the widget set (US0.3, PL5, D140). Run from the repository root.
 *
 *   node scripts/widget-fonts.mjs             fetch the families of NEW that the record does not hold yet, then write
 *                                             the record and the manifest. Run only after the owner has said yes to
 *                                             the list of files (Q7).
 *   node scripts/widget-fonts.mjs --manifest  write the manifest `fonts.ts` from the record, with no request.
 *
 * The record (`measure/fonts.json`) holds every file of every family: family, subset, style, weight, range, bytes and
 * source address. For each new family the script asks the Google Fonts css2 endpoint with the exact axes the boards
 * use, keeps the `latin` and `cyrillic` subsets, downloads each woff2 file once, checks that the family is under the
 * SIL Open Font License in the public repository google/fonts, and copies its `OFL.txt`. A file is committed as it is
 * served, never edited or renamed inside (Alfa Slab One, Josefin Sans, Marcellus, Italiana, Forum and Playfair Display reserve their names). A family is written whole or
 * not at all: on any failure the script stops with nothing of that family in the folder, the record or the manifest; the families before it are already written whole to all three.
 * Nothing is sent but the family names; nothing is fetched at build time or at run time.
 */
const RECORD = 'docs/sessions/19122026-WidgetSet/measure/fonts.json';
const FILES = 'packages/site/widget-public/fonts';
const MANIFEST = 'packages/site/src/widgets/fonts.ts';
const SUBSETS = ['latin', 'cyrillic'];
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

/**
 * @typedef {object} RecordFile One file of a family in the record.
 * @property {string} file The name of the file under `fonts/`.
 * @property {string} subset The subset, `latin` or `cyrillic`.
 * @property {string} weight The weight or the range of weights.
 * @property {string} style `normal` or `italic`.
 * @property {string} [stretch] The pinned width as a percentage.
 * @property {string} range The `unicode-range` of the subset.
 * @property {number} bytes The size of the file.
 * @property {string} source The address the file was fetched from, empty for a family committed before US0.3.
 */

/**
 * @typedef {object} RecordFamily One family in the record.
 * @property {string} licence The licence kind.
 * @property {string} origin Where the family came from.
 * @property {string} [ask] The css2 query the family was fetched with.
 * @property {RecordFile[]} files Its files.
 */

/**
 * @typedef {object} FontRecord The record of the session.
 * @property {string} recordedAt When it was written.
 * @property {string} source Where the families come from.
 * @property {Record<string, RecordFamily>} families The families by key.
 */

/** The fifteen families of the set that are fetched, with the css2 query of the font links of the boards. */
const NEW = [
  ['Inter Tight', 'Inter+Tight:wght@400..800'],
  ['Instrument Serif', 'Instrument+Serif:ital@0;1'],
  ['JetBrains Mono', 'JetBrains+Mono:wght@400..600'],
  ['Playfair Display', 'Playfair+Display:ital,wght@0,400..700;1,400..700'],
  ['Space Mono', 'Space+Mono:wght@400;700'],
  ['Fraunces', 'Fraunces:ital,opsz,wght@0,9..144,400..600;1,9..144,400'],
  ['Bricolage Grotesque', 'Bricolage+Grotesque:opsz,wght@12..96,400..800'],
  ['Bebas Neue', 'Bebas+Neue'],
  ['Space Grotesk', 'Space+Grotesk:wght@500..700'],
  ['Courier Prime', 'Courier+Prime:wght@400;700'],
  ['Archivo Black', 'Archivo+Black'],
  ['Chakra Petch', 'Chakra+Petch:wght@500;700'],
  ['Italiana', 'Italiana'],
  ['Forum', 'Forum'],
  ['Syne', 'Syne:wght@500..800'],
];

/**
 * Fetches an address with a time limit, and fails on any error.
 *
 * @param {string} url - The address.
 * @param {boolean} binary - Whether to read bytes instead of text.
 * @returns {Promise<string | Buffer>} The body.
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
 * @returns {{ subset: string, style: string, weight: string, stretch: string, range: string, url: string }[]} The blocks.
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

/**
 * Reads the record of the session.
 *
 * @returns {FontRecord} The record.
 */
const readRecord = () => {
  if (!fs.existsSync(RECORD)) throw new Error(`the record ${RECORD} is missing`);
  return JSON.parse(fs.readFileSync(RECORD, 'utf8'));
};

/**
 * Writes the manifest `fonts.ts` from the record, formatted by Prettier.
 *
 * @param {FontRecord} record - The record.
 */
const writeManifest = (record) => {
  const manifest = {};
  for (const key of Object.keys(record.families).sort()) {
    manifest[key] = {
      files: record.families[key].files
        .map(({ file, weight, style, stretch, range }) => ({
          file,
          weight,
          style,
          ...(stretch === undefined ? {} : { stretch }),
          range,
        }))
        .sort((a, b) => a.file.localeCompare(b.file)),
    };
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
 * The families of the widget looks, by key. Made from the record \`measure/fonts.json\` of the session
 * 19122026-WidgetSet by \`scripts/widget-fonts.mjs --manifest\`, and committed with the files (D108, PL5); never edited
 * by hand.
 */
export const widgetFonts: Record<string, FontFamily> = ${JSON.stringify(manifest, null, 2)};
`;
  fs.writeFileSync(MANIFEST, header);
  execFileSync('npx', ['prettier', '--write', MANIFEST], { stdio: 'ignore' });
};

/**
 * Fetches one family whole, in memory, and checks its licence. Nothing is written here.
 *
 * @param {string} family - The family name.
 * @param {string} ask - The css2 query.
 * @returns {Promise<{ files: RecordFile[], bodies: Map<string, Buffer>, licenceText: string }>} The family.
 */
const fetchFamily = async (family, ask) => {
  const key = keyOf(family);
  const folder = family.replaceAll(' ', '').toLowerCase();
  const base = `https://raw.githubusercontent.com/google/fonts/main/ofl/${folder}`;
  const meta = await get(`${base}/METADATA.pb`).catch(() => {
    throw new Error(`${family}: not under ofl/ in google/fonts, so not the SIL OFL`);
  });
  if (!/^license:\s*"OFL"/m.test(meta))
    throw new Error(`${family}: the licence is not the SIL OFL`);
  const licenceText = await get(`${base}/OFL.txt`);
  const css = await get(`https://fonts.googleapis.com/css2?family=${ask}&display=swap`);
  const files = [];
  const bodies = new Map();
  for (const block of blocks(css)) {
    if (!SUBSETS.includes(block.subset)) continue;
    if (block.url === '') throw new Error(`${family}: no woff2 address for ${block.subset}`);
    const stretch = block.stretch === '' ? '' : `-w${block.stretch.replace('.', '-')}`;
    const [low, high] = block.weight.split(' ').map(Number);
    const isRange = high !== undefined && high !== low;
    const name = `${key}-${block.subset}${block.style === 'italic' ? '-italic' : ''}${stretch}${
      isRange ? '' : `-${low}`
    }.woff2`;
    if (bodies.has(name)) throw new Error(`${family}: two files would be named ${name}`);
    const body = await get(block.url, true);
    if (body.subarray(0, 4).toString('latin1') !== 'wOF2')
      throw new Error(`${family}: ${name} is no woff2`);
    bodies.set(name, body);
    files.push({
      file: name,
      subset: block.subset,
      weight: isRange ? `${low} ${high}` : String(low),
      style: block.style,
      ...(block.stretch === '' ? {} : { stretch: `${block.stretch}%` }),
      range: block.range,
      bytes: body.length,
      source: block.url,
    });
  }
  if (!files.some((file) => file.subset === 'latin')) throw new Error(`${family}: no latin file`);
  return { files, bodies, licenceText };
};

const record = readRecord();
if (process.argv.includes('--manifest')) {
  writeManifest(record);
  console.log(`manifest written from the record: ${Object.keys(record.families).length} families`);
} else {
  fs.mkdirSync(FILES, { recursive: true });
  for (const [family, ask] of NEW) {
    const key = keyOf(family);
    const known = record.families[key];
    if (known) {
      if (known.ask !== undefined && known.ask !== ask)
        throw new Error(`${family}: the record holds another query (${known.ask}), not ${ask}`);
      continue;
    }
    const { files, bodies, licenceText } = await fetchFamily(family, ask).catch((error) => {
      throw new Error(`${error.message.startsWith(family) ? '' : `${family}: `}${error.message}`, {
        cause: error,
      });
    });
    for (const [name, body] of bodies) fs.writeFileSync(path.join(FILES, name), body);
    fs.writeFileSync(path.join(FILES, `OFL-${key}.txt`), licenceText);
    record.families[key] = { licence: 'OFL', origin: 'fonts.googleapis.com css2', ask, files };
    record.recordedAt = new Date().toISOString();
    fs.writeFileSync(RECORD, `${JSON.stringify(record, null, 2)}\n`);
    writeManifest(record);
    console.log(`${family}: ${files.length} files`);
  }
}
