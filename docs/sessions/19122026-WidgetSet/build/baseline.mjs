import { execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dist, gz, repo, siteRoot, stamp, writeRecord } from './lib.mjs';

/*
 * The numbers of today (AC-02): `npm run size`, the gzip size of the script and of the stylesheet of the built site,
 * and the gzip share of the texts of the namespace `widgets` of `content/messages.ts`, both languages. Run it after
 * `npm run build --workspace packages/site` on Node 22:
 *
 *   node docs/sessions/19122026-WidgetSet/build/baseline.mjs
 *
 * The share is measured two ways, and the record names both: (1) the gzip of the text alone (the strings of the
 * namespace joined, per language), and (2) the difference of two gzips of the built script, with and without the
 * strings of the namespace blanked out where they appear in it. (2) counts only the strings that were found in the script as
 * written (the bundler splits or escapes some), so it is an approximation, not a bound (a string that occurs elsewhere in the script is blanked there too, a string the bundler split is missed); US6.2 measures the real saving
 * with a second build.
 */
const size = execSync('npm run size', { cwd: repo, encoding: 'utf8' });
const assets = readdirSync(`${dist}/assets`);
const read = (file) => readFileSync(`${dist}/assets/${file}`, 'utf8');
const scripts = assets.filter((f) => f.endsWith('.js'));
const styles = assets.filter((f) => f.endsWith('.css'));
const script = scripts.map(read).join('\n');
const sheet = styles.map(read).join('\n');

const { createServer } = await import(createRequire(`${siteRoot}/package.json`).resolve('vite'));
const server = await createServer({
  root: siteRoot,
  configFile: `${siteRoot}/vite.config.ts`,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
const { messages } = await server.ssrLoadModule('/src/content/messages.ts');
await server.close();

const leaves = (value) =>
  typeof value === 'string'
    ? [value]
    : value && typeof value === 'object'
      ? Object.values(value).flatMap(leaves)
      : [];
/**
 * Escapes a text as it stands inside a literal with a given quote: the backslashes first, then the quote.
 *
 * @param {string} text - The text.
 * @param {string} quote - The quote character of the literal.
 * @returns {string} The escaped text.
 */
const escaped = (text, quote) => text.replaceAll('\\', '\\\\').replaceAll(quote, `\\${quote}`);
const share = {};
for (const locale of ['en', 'ru']) {
  // the namespace `widgets` went with the old set (US6.2).
  const strings = leaves(messages[locale].widgets ?? {});
  let blanked = script;
  let found = 0;
  for (const text of strings) {
    for (const form of [
      JSON.stringify(text).slice(1, -1),
      text,
      escaped(text, "'"),
      escaped(text, '`'),
    ]) {
      if (form.length > 3 && blanked.includes(form)) {
        blanked = blanked.split(form).join('');
        found++;
        break;
      }
    }
  }
  share[locale] = {
    strings: strings.length,
    foundInScript: found,
    textAloneGzip: gz(strings.join('\n')),
    scriptGzipWithout: gz(blanked),
    differenceGzip: gz(script) - gz(blanked),
  };
}
const record = {
  ...(await stamp('baseline')),
  size,
  builtSite: {
    scripts: Object.fromEntries(scripts.map((f) => [f, gz(read(f))])),
    scriptGzipTotal: gz(script),
    stylesheets: Object.fromEntries(styles.map((f) => [f, gz(read(f))])),
    stylesheetGzipTotal: gz(sheet),
  },
  widgetsNamespace: share,
  method:
    'text alone: gzip of the strings of messages.<locale>.widgets joined; difference: gzip(script) minus gzip(script with those strings blanked), so an approximation: strings that the bundler split or escaped differently are not found, and a string that occurs elsewhere is blanked there too',
};
console.log(await writeRecord('baseline', record));
console.log(size);
console.log(JSON.stringify({ builtSite: record.builtSite, share }, null, 1));
