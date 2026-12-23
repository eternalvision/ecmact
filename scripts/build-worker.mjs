import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/*
 * Builds what one Cloudflare Worker serves (D225). Run from the repository root:
 *
 *   node scripts/build-worker.mjs <docs|starter|widget|embed|hosts|play|all>
 *
 * Every Worker has an assets-only `workers/<name>/wrangler.jsonc` whose assets directory is `workers/<name>/dist`,
 * and this script fills that directory. The site is one Vite build with base `/`, which the Workers `docs`, `embed`
 * and `hosts` share (`dist/embed` and `dist/hosts` of the site are their outputs), so `all` builds it once. The two
 * starters are scaffolded with `create-ecmact`, built against the packed library and served from their own root.
 * The playground is its own Vite build (`packages/playground`), served from its own root with the `_headers` it writes.
 * The addresses below are the one place that names the subdomains.
 */
const ORIGINS = {
  docs: 'https://ecmact.dev',
  starter: 'https://starter.ecmact.dev',
  widget: 'https://widget.ecmact.dev',
  embed: 'https://embed.ecmact.dev',
  hosts: 'https://hosts.ecmact.dev',
  play: 'https://play.ecmact.dev',
};
const NAMES = Object.keys(ORIGINS);
const root = path.resolve(import.meta.dirname, '..');
const site = path.join(root, 'packages/site');

/**
 * Runs a command in a folder and shows its output.
 *
 * @param {string} command The program.
 * @param {string[]} args Its arguments.
 * @param {string} cwd The folder.
 * @param {Record<string, string>} [env] More environment variables.
 */
const run = (command, args, cwd, env = {}) => {
  execFileSync(command, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
};

/**
 * Makes an empty output folder of a Worker.
 *
 * @param {string} name The Worker.
 * @returns {string} The folder, `workers/<name>/dist`.
 */
const clean = (name) => {
  const out = path.join(root, 'workers', name, 'dist');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  return out;
};

/**
 * Copies the `_headers` file of a Worker, when it has one, into its output.
 *
 * @param {string} name The Worker.
 * @param {string} out The output folder.
 */
const headers = (name, out) => {
  const file = path.join(root, 'workers', name, '_headers');
  if (fs.existsSync(file)) fs.copyFileSync(file, path.join(out, '_headers'));
};

let libraryBuilt = false;

/**
 * Builds the library and the scaffolder, which the two starters need.
 */
const library = () => {
  if (libraryBuilt) return;
  libraryBuilt = true;
  run('npm', ['run', 'build'], root);
  run('npm', ['run', 'build', '--workspace', 'packages/create-ecmact'], root);
};

let siteBuilt = false;

/**
 * Builds the site once per run: base `/`, with the addresses of the other Workers where a page links to them. The
 * build also builds the widgets bundle into `dist/embed` (see `widgetsBundle` in the config of the site).
 */
const buildSite = () => {
  if (siteBuilt) return;
  siteBuilt = true;
  run('npm', ['run', 'build', '--workspace', 'packages/site'], root, {
    SITE_BASE: '/',
    VITE_STARTER_URL: `${ORIGINS.starter}/`,
    VITE_HOSTS_URL: `${ORIGINS.hosts}/`,
  });
};

/**
 * Scaffolds a starter into a temporary folder and installs the packed library into it.
 *
 * @param {string} template `app` or `widget`.
 * @returns {string} The folder of the project.
 */
const scaffold = (template) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), `ecmact-${template}-`));
  const project = path.join(temp, `ecmact-${template}`);
  run('npm', ['pack', '--pack-destination', temp, '--silent'], root);
  const tarball = fs.readdirSync(temp).find((file) => /^ecmact-.*\.tgz$/.test(file));
  run(
    'node',
    [
      path.join(root, 'packages/create-ecmact/bin/create-ecmact.mjs'),
      project,
      '--template',
      template,
      '--yes',
    ],
    root,
  );
  run('npm', ['install', path.join(temp, tarball ?? ''), '--no-audit', '--no-fund'], project);
  return project;
};

/**
 * Builds a starter and copies its `dist` into the output.
 *
 * @param {string} template `app` or `widget`.
 * @param {string} out The output folder.
 * @returns {string} The output folder of the project build.
 */
const buildStarter = (template, out) => {
  library();
  const project = scaffold(template);
  run('npx', ['vite', 'build', '--base=/'], project);
  if (template === 'widget')
    run('npx', ['vite', 'build', '--config', 'vite.widget.config.ts'], project);
  fs.cpSync(path.join(project, 'dist'), out, { recursive: true });
  return out;
};

/**
 * Tells a host page the height of its content, so that the gallery of the site, which shows the page in a frame of
 * another origin, can make the frame as tall as the page (`fitFrame` reads the page itself only for the same origin).
 */
const heightReporter = `<script>
      (function () {
        var tell = function () {
          parent.postMessage({ ecmactHostHeight: document.documentElement.offsetHeight }, '*');
        };
        if (window.parent !== window) {
          new ResizeObserver(tell).observe(document.documentElement);
          addEventListener('load', tell);
        }
      })();
    </script>`;

/**
 * Makes a host page ready for its own origin: the widgets script and the link back to the site get absolute
 * addresses, and the page reports its height to the frame that shows it.
 *
 * @param {string} html The page as the repository holds it, for the development server of the site.
 * @returns {string} The page for `hosts.ecmact.dev`.
 */
export const hostPage = (html) => {
  if (!html.includes('src="../embed/ecmact-widgets.js"') || !html.includes('</body>'))
    throw new Error('A host page has no script tag of the widgets bundle or no </body>');
  const page = html
    .replaceAll('src="../embed/ecmact-widgets.js"', `src="${ORIGINS.embed}/ecmact-widgets.js"`)
    .replaceAll('"/widgets"', `"${ORIGINS.docs}/widgets"`)
    .replace('</body>', `${heightReporter}\n  </body>`);
  if (page.includes('../embed/')) throw new Error('A host page still names ../embed/');
  return page;
};

/**
 * Fills the output of the Worker `docs`: the site without the parts of the other Workers, and the reference.
 *
 * @param {string} out The output folder.
 */
const buildDocs = (out) => {
  /**
   * Tells whether a path of the site stays in this Worker: the parts that other Workers serve do not.
   *
   * @param {string} source The path.
   * @returns {boolean} `true` to copy it.
   */
  const keep = (source) => !['embed', 'hosts'].includes(path.relative(dist, source));
  buildSite();
  const dist = path.join(site, 'dist');
  fs.cpSync(dist, out, {
    recursive: true,
    filter: keep,
  });
  // The reference for language models: the index at `/llms.txt`, the files at `/llm/` (see `siteUrl`).
  fs.cpSync(path.join(root, 'llm'), path.join(out, 'llm'), { recursive: true });
  fs.copyFileSync(path.join(root, 'llm/llms.txt'), path.join(out, 'llms.txt'));
  fs.copyFileSync(path.join(root, 'llm/llms-full.txt'), path.join(out, 'llms-full.txt'));
};

/**
 * Fills the output of the Worker `starter`: the app starter.
 *
 * @param {string} out The output folder.
 */
const buildApp = (out) => {
  buildStarter('app', out);
};

/**
 * Fills the output of the Worker `widget`: the widget starter, its script at the root and the embed example.
 *
 * @param {string} out The output folder.
 */
const buildWidget = (out) => {
  buildStarter('widget', out);
  fs.renameSync(path.join(out, 'widget/price-widget.js'), path.join(out, 'price-widget.js'));
  fs.rmSync(path.join(out, 'widget'), { recursive: true, force: true });
  fs.copyFileSync(path.join(root, 'workers/widget/embed.html'), path.join(out, 'embed.html'));
};

/**
 * Fills the output of the Worker `embed`: the widgets bundle and its fonts.
 *
 * @param {string} out The output folder.
 */
const buildEmbed = (out) => {
  buildSite();
  fs.cpSync(path.join(site, 'dist/embed'), out, { recursive: true });
};

/**
 * Fills the output of the Worker `hosts`: the host pages, made ready for their own origin.
 *
 * @param {string} out The output folder.
 */
const buildHosts = (out) => {
  buildSite();
  fs.cpSync(path.join(site, 'dist/hosts'), out, { recursive: true });
  for (const file of fs.readdirSync(out).filter((name) => name.endsWith('.html'))) {
    const page = path.join(out, file);
    fs.writeFileSync(page, hostPage(fs.readFileSync(page, 'utf8')));
  }
};

/**
 * Fills the output of the Worker `play`: the build of the playground, with the `_headers` it writes itself (its
 * policies carry the hashes of the inline scripts, so they cannot be a static file of the Worker). The playground
 * takes the runtime and the types from the build of the library, which is built first; its policies name the
 * origin of `ORIGINS.play`, and its link to the documentation is `ORIGINS.docs`.
 *
 * @param {string} out The output folder.
 */
const buildPlay = (out) => {
  run('npm', ['run', 'build'], root);
  const playground = path.join(root, 'packages/playground');
  run('npm', ['run', 'build', '--workspace', 'packages/playground'], root, {
    PLAY_ORIGIN: ORIGINS.play,
    PLAY_DOCS: `${ORIGINS.docs}/`,
  });
  fs.cpSync(path.join(playground, 'dist'), out, { recursive: true });
  if (!fs.existsSync(path.join(out, '_headers')))
    throw new Error('The build of the playground wrote no _headers');
};

const builders = {
  docs: buildDocs,
  starter: buildApp,
  widget: buildWidget,
  embed: buildEmbed,
  hosts: buildHosts,
  play: buildPlay,
};

/**
 * Builds the given Workers, or all of them.
 *
 * @param {string[]} wanted The names; `all` stands for every Worker.
 */
const main = (wanted) => {
  const names = wanted.includes('all') ? NAMES : wanted;
  const unknown = names.filter((name) => !NAMES.includes(name));
  if (names.length === 0 || unknown.length > 0) {
    console.error(`Usage: node scripts/build-worker.mjs <${[...NAMES, 'all'].join('|')}>`);
    process.exit(1);
  }
  for (const name of names) {
    const out = clean(name);
    builders[name](out);
    headers(name, out);
    console.log(`${name}: ${path.relative(root, out)}`);
  }
};

if (import.meta.filename === process.argv[1]) main(process.argv.slice(2));
