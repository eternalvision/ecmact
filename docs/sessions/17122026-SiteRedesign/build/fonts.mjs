import fs from 'node:fs';
import path from 'node:path';

/*
 * The probe of the fonts of the looks (US0.1, PL17, V06). Run from the repository root:
 *
 *   OUT=docs/sessions/17122026-SiteRedesign/measure node docs/sessions/17122026-SiteRedesign/build/fonts.mjs
 *
 * It reads the `WIDGET_FONTS.add(...)` lines of the sheet (`widgets/*.js`) and, for each family:
 * - asks the Google Fonts css2 endpoint with the exact axes the looks use (no cookie, a plain browser-like
 *   user agent, so the endpoint answers with woff2) and lists the subsets it serves;
 * - checks that a `cyrillic` subset is served, and downloads the `latin` and `cyrillic` files to record their
 *   size (a file is counted once, however many weights point to it, which is also how a variable file shows);
 * - reads the axes of the family from the public metadata of Google Fonts (a `wght` range means a variable
 *   file);
 * - reads the licence from `METADATA.pb` and the head of `OFL.txt` in the public repository google/fonts.
 * Geist and Geist Mono (specification 7.2) are probed the same way. Nothing is sent but the family names.
 */
const OUT = process.env.OUT ?? 'docs/sessions/17122026-SiteRedesign/measure';
const SHEET = 'docs/sessions/17122026-SiteRedesign/widgets';
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const TIMEOUT = 20000;

/** Fetches a URL with a time limit, never throwing: gives `{ ok, status, body }` or `{ ok: false, error }`. */
const get = async (url, binary = false) => {
  try {
    const response = await fetch(url, {
      headers: { 'user-agent': UA },
      signal: AbortSignal.timeout(TIMEOUT),
      credentials: 'omit',
    });
    if (!response.ok) return { ok: false, status: response.status };
    const body = binary ? Buffer.from(await response.arrayBuffer()) : await response.text();
    return { ok: true, status: response.status, body };
  } catch (error) {
    return { ok: false, error: String(error.name ?? error) };
  }
};

/** The entries `Family+Name:axes` that the looks ask for. */
const entries = new Map();
for (const file of fs.readdirSync(SHEET).filter((name) => name.endsWith('.js'))) {
  const source = fs.readFileSync(path.join(SHEET, file), 'utf8');
  for (const match of source.matchAll(/WIDGET_FONTS\.add\('([^']+)'\)/g)) {
    const [family] = match[1].split(':');
    const name = family.replaceAll('+', ' ');
    const row = entries.get(name) ?? { looks: new Set(), asks: new Set() };
    row.looks.add(file.replace('.js', ''));
    row.asks.add(match[1]);
    entries.set(name, row);
  }
}
for (const family of ['Geist', 'Geist Mono']) {
  entries.set(family, {
    looks: new Set(['site']),
    asks: new Set([
      `${family.replaceAll(' ', '+')}:wght@${family === 'Geist' ? '400..700' : '400;500'}`,
    ]),
  });
}

const metadataAnswer = await get('https://fonts.google.com/metadata/fonts');
const byName = new Map();
if (metadataAnswer.ok) {
  const metadata = JSON.parse(metadataAnswer.body.replace(/^\)\]\}'/, ''));
  for (const family of metadata.familyMetadataList) byName.set(family.family, family);
}

/** The licence of a family from the repository google/fonts. */
const licence = async (family) => {
  const dir = family.toLowerCase().replaceAll(' ', '');
  for (const folder of ['ofl', 'apache', 'ufl']) {
    const meta = await get(
      `https://raw.githubusercontent.com/google/fonts/main/${folder}/${dir}/METADATA.pb`,
    );
    if (!meta.ok) continue;
    const kind = /license:\s*"([^"]+)"/.exec(meta.body)?.[1] ?? folder;
    const text = await get(
      `https://raw.githubusercontent.com/google/fonts/main/${folder}/${dir}/${folder === 'ofl' ? 'OFL.txt' : folder === 'apache' ? 'LICENSE.txt' : 'UFL.txt'}`,
    );
    const head = text.ok
      ? text.body
          .split('\n')
          .filter((line) => line.trim())
          .slice(0, 2)
          .join(' | ')
      : null;
    return {
      kind,
      folder,
      head,
      reservedName: text.ok
        ? /Reserved Font Name/i.test(text.body.split('SIL OPEN FONT LICENSE')[0])
        : null,
    };
  }
  return { kind: 'not found', folder: null, head: null, reservedName: null };
};

const rows = [];
for (const [family, { looks, asks }] of [...entries].sort((a, b) => a[0].localeCompare(b[0]))) {
  const files = new Map();
  const subsets = new Set();
  const failures = [];
  const weightsOfFile = new Map();
  for (const ask of asks) {
    const css = await get(`https://fonts.googleapis.com/css2?family=${ask}&display=swap`);
    if (!css.ok) {
      failures.push(`css2 ${ask}: ${css.status ?? css.error}`);
      continue;
    }
    for (const block of css.body.split('/*').slice(1)) {
      const subset = block.split('*/')[0].trim();
      subsets.add(subset);
      const url = /url\(([^)]+)\)/.exec(block)?.[1];
      if (url && ['latin', 'cyrillic'].includes(subset))
        files.set(`${subset} ${url}`, { subset, url });
      const weight = /font-weight:\s*([^;]+);/.exec(block)?.[1].trim();
      if (url && weight) weightsOfFile.set(url, (weightsOfFile.get(url) ?? new Set()).add(weight));
    }
  }
  const sizes = { latin: 0, cyrillic: 0 };
  for (const { subset, url } of files.values()) {
    const file = await get(url, true);
    if (file.ok) sizes[subset] += file.body.length;
    else failures.push(`file ${url}: ${file.status ?? file.error}`);
  }
  const meta = byName.get(family);
  if (!meta)
    failures.push(
      'not in the metadata of Google Fonts (renamed or merged?): axes come from css2 only',
    );
  // a file shared by several weights, or declared for a range of weights, is a variable file
  const cssVariable = [...weightsOfFile.values()].some(
    (weights) => weights.size > 1 || [...weights].some((weight) => weight.includes(' ')),
  );
  const metaVariable = Boolean(meta?.axes?.some((axis) => axis.tag === 'wght'));
  rows.push({
    family,
    looks: [...looks].sort(),
    asks: [...asks],
    subsets: [...subsets],
    cyrillic: subsets.has('cyrillic'),
    files: {
      latin: [...files.values()].filter((f) => f.subset === 'latin').length,
      cyrillic: [...files.values()].filter((f) => f.subset === 'cyrillic').length,
    },
    bytes: { ...sizes, both: sizes.latin + sizes.cyrillic },
    variable: metaVariable || cssVariable,
    variableBy: { metadata: meta ? metaVariable : 'not found', css2: cssVariable },
    axes: (meta?.axes ?? []).map((axis) => `${axis.tag} ${axis.min}..${axis.max}`),
    licence: await licence(family),
    failures,
  });
  console.log(
    family,
    rows.at(-1).cyrillic ? 'cyrillic' : 'NO cyrillic',
    rows.at(-1).bytes.both,
    rows.at(-1).licence.kind,
  );
}
const record = {
  probedAt: new Date().toISOString(),
  source: 'fonts.googleapis.com css2, fonts.google.com/metadata/fonts, github.com/google/fonts',
  rows,
};
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(`${OUT}/fonts.json`, `${JSON.stringify(record, null, 2)}\n`);
console.log(`written ${OUT}/fonts.json`);
