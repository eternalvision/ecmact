// The spike of D172 (US0.1, #298): Monaco on a Vite build, the run in an opaque frame, the policies of H02
// and H03, and the sizes. It installs its two packages into a temporary folder, never into the repository.
// Run from the root on Node 22 after `npm run build`: node docs/sessions/20122026-Playground/build/spike.mjs
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium, firefox, webkit } from 'playwright';
import { build, version as viteVersion } from 'vite';

const repo = process.cwd();
const pages = new URL('spike/', import.meta.url).pathname;
const captures = join(repo, 'docs/sessions/20122026-Playground/captures/us0.1');
const work = mkdtempSync(join(tmpdir(), 'ecmact-spike-'));
const dist = join(work, 'dist');
const only = process.argv[2];

const fixture = join(repo, 'docs/sessions/20122026-Playground/measure/us0.1-emit.json');

/** The source line of an emitted line, read from the inline source map (base64 VLQ). */
const sourceLineOf = (js, line) => {
  const data = js.match(/sourceMappingURL=data:application\/json;base64,(\S+)/)[1];
  const { mappings } = JSON.parse(Buffer.from(data, 'base64').toString());
  const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let source = 0;
  const lines = mappings.split(';').map((segments) => {
    const found = [];
    for (const segment of segments.split(',').filter(Boolean)) {
      const fields = [];
      let value = 0;
      let shift = 0;
      for (const digit of segment) {
        const bits = digits.indexOf(digit);
        value += (bits & 31) << shift;
        shift += 5;
        if (bits & 32) continue;
        fields.push(value & 1 ? -(value >> 1) : value >> 1);
        value = 0;
        shift = 0;
      }
      if (fields.length < 4) continue;
      source += fields[2];
      found.push(source + 1);
    }
    return found;
  });
  return lines[line - 1]?.[0];
};

/** The declaration files of the build of the library, keyed by their path under `dist`. */
const declarations = () => {
  const root = join(repo, 'dist');
  const files = readdirSync(root, { recursive: true }).filter((file) => file.endsWith('.d.ts'));
  return Object.fromEntries(
    files.sort().map((file) => [file, readFileSync(join(root, file), 'utf8')]),
  );
};

/** The `sha256-` source of an inline script, as a policy names it. */
const hashOf = (text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;

/** Every inline script of a page, as the browser hashes it. */
const inlineScripts = (html) =>
  [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script[^>]*>/gi)].map((match) => match[1]);

/** Bundles the shell with Vite in the temporary folder and returns how long the cold build took. */
const bundle = async () => {
  execFileSync('npm', ['init', '-y'], { cwd: work, stdio: 'ignore' });
  execFileSync('npm', ['i', 'monaco-editor@0.58.0', '@stackblitz/sdk@1.11.1'], {
    cwd: work,
    stdio: 'ignore',
  });
  cpSync(join(pages, 'index.html'), join(work, 'index.html'));
  const started = performance.now();
  await build({
    root: work,
    configFile: false,
    logLevel: 'error',
    build: { outDir: dist, target: ['chrome111', 'firefox114', 'safari16.4'] },
  });
  return performance.now() - started;
};

const runtime = readFileSync(join(repo, 'dist/index.js'), 'utf8');
const types = JSON.stringify(declarations());
const hash = createHash('sha256').update(runtime).update(types).digest('hex').slice(0, 12);
const preview = readFileSync(join(pages, 'preview.html'), 'utf8').replace(
  '__RUNTIME__',
  `/runtime/${hash}/index.js`,
);

/** The policy of the shell (H02): the text the spike starts from, and what Monaco needs on top. */
const shellPolicy = (origin, mode) =>
  [
    `default-src 'none'`,
    `script-src ${origin}`,
    `style-src ${origin}${mode === 'strict' ? '' : ` 'unsafe-inline'`}`,
    `worker-src ${origin}`,
    `connect-src ${origin}`,
    `img-src ${origin}${mode === 'full' ? ' data:' : ''}`,
    `font-src ${origin}`,
    `frame-src ${origin}/preview`,
    `frame-ancestors 'none'`,
    `base-uri 'none'`,
    `form-action https://stackblitz.com`,
  ].join('; ');

/** The policy of the preview (H03). `self` swaps the named origin for `'self'` in one directive. */
const previewPolicy = (origin, self, bad) =>
  [
    `sandbox allow-scripts allow-forms`,
    `frame-ancestors ${self === 'ancestors' ? `'self'` : origin}`,
    `default-src 'none'`,
    `script-src ${self === 'script' ? `'self'` : origin} blob: ${inlineScripts(preview)
      .slice(0, bad === 'hash' ? 1 : undefined)
      .map(hashOf)
      .join(' ')}`,
    `style-src 'unsafe-inline' ${origin}`,
    `img-src * data: blob:`,
    `font-src * data: blob:`,
    `media-src * data: blob:`,
    `connect-src *`,
  ].join('; ');

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
};
let requests = [];
let mode = 'full';
let cors = true;

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  const origin = `http://localhost:${server.address().port}`;
  requests.push({
    path: url.pathname,
    origin: request.headers.origin,
    dest: request.headers['sec-fetch-dest'],
  });
  const send = (body, type, headers = {}) => {
    response.writeHead(200, { 'Content-Type': type, ...headers });
    response.end(body);
  };
  const allow = cors ? { 'Access-Control-Allow-Origin': '*' } : {};
  if (url.pathname === '/') {
    return send(readFileSync(join(dist, 'index.html')), mime['.html'], {
      'Content-Security-Policy': shellPolicy(origin, mode),
    });
  }
  if (url.pathname === '/preview') {
    return send(preview, mime['.html'], {
      'Content-Security-Policy': previewPolicy(
        origin,
        url.searchParams.get('self'),
        url.searchParams.get('bad'),
      ),
    });
  }
  if (url.pathname === '/runtime.json') return send(JSON.stringify({ hash }), mime['.json']);
  if (url.pathname === `/runtime/${hash}/index.js`) return send(runtime, mime['.js'], allow);
  if (url.pathname === `/runtime/${hash}/types.json`) return send(types, mime['.json'], allow);
  const file = join(dist, url.pathname);
  if (existsSync(file) && extname(file)) return send(readFileSync(file), mime[extname(file)]);
  response.writeHead(404);
  response.end();
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Settles with `'hung'` when the promise has not settled within `ms`. */
const within = (promise, ms = 5000) =>
  Promise.race([
    promise.catch((error) => `failed: ${error.message.split('\n')[0]}`),
    sleep(ms).then(() => 'hung'),
  ]);

/** Opens the shell and records the policy violations and the console errors of the page. */
const openShell = async (browser, origin) => {
  const page = await browser.newPage();
  const problems = [];
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type())) problems.push(message.text().slice(0, 300));
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  await page.addInitScript(() => {
    window.violations = [];
    window.addEventListener('securitypolicyviolation', (event) =>
      window.violations.push(`${event.violatedDirective} ${event.blockedURI}`),
    );
  });
  await page.goto(`${origin}/`);
  for (let i = 0; i < 100 && !(await page.evaluate(() => Boolean(window.spike))); i += 1) {
    await sleep(100);
  }
  return { page, problems };
};

/** Runs a module in the preview and collects the messages of the frame until it settles. */
const runModule = async (page, js, query) => {
  await page.evaluate(([code, extra]) => window.spike.run(code, extra), [js, query]);
  for (let i = 0; i < 50; i += 1) {
    await sleep(100);
    const settled = await page.evaluate(() =>
      window.spike.messages.some(
        (m) => m.type === 'done' || (m.type === 'error' && m.kind === 'import-rejected'),
      ),
    );
    if (settled) break;
  }
  await sleep(300);
  return page.evaluate(() => window.spike.messages);
};

const sample = `import { signal, tags, mount } from 'ecmact';

interface Greeting {
  text: string;
}

const count = signal(1);
const greeting: Greeting = { text: \`count \${count.value}\` };
mount(document.body, tags.p(greeting.text));
console.log('marker', document.body.textContent?.includes('count 1'));
`;

/** A module that imports every export of the build, so that each declaration is read. */
const everyExport = () => {
  const index = readFileSync(join(repo, 'dist/index.d.ts'), 'utf8');
  const values = [];
  const typeNames = [];
  for (const [, type, list] of index.matchAll(/export (type )?\{([^}]*)\}/g)) {
    const names = list
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean);
    (type ? typeNames : values).push(...names);
  }
  return `import { ${values.join(', ')} } from 'ecmact';
import type { ${typeNames.join(', ')} } from 'ecmact';
export { ${values.join(', ')} };
export type { ${typeNames.join(', ')} };
`;
};

const errorCases = {
  'top-level throw': `const a: number = 1;\n\nthrow new Error('top ' + a);\nexport {};\n`,
  'throw in a timer': `interface A {\n  b: string;\n}\n\nsetTimeout(() => {\n  throw new Error('later');\n}, 0);\nexport type { A };\n`,
  'unhandled rejection': `void Promise.reject(new Error('rejected'));\nexport {};\n`,
  'throw through the runtime': `import { computed } from 'ecmact';\n\ncomputed(() => {\n  throw new Error('inside');\n}).value;\n`,
  'console.error': `console.error('plain');\nexport {};\n`,
};

/** Items 1 to 5, 7 and 9 in one engine. */
const checkEngine = async (name, browser, origin) => {
  const result = { version: browser.version() };
  requests = [];
  for (const variant of ['strict', 'no-data']) {
    mode = variant;
    const { page } = await openShell(browser, origin);
    const steps = [
      await within(
        page.evaluate(() => window.spike.init(true).then(() => 'ok')),
        30000,
      ),
    ];
    const typed = await within(
      page.evaluate((code) => window.spike.compile(code), `const n: string = 1;\n`),
      30000,
    );
    steps.push(typed.semantic?.[0]?.split(':')[0] ?? typed);
    await page.evaluate(() => window.spike.suggest(`const n: string = 1;\n`));
    await sleep(2000);
    result[`policy ${variant}`] = {
      initAndTypeError: steps,
      earlyWorkerCalls: await page.evaluate(() => window.spike.early()),
      violations: [...new Set(await page.evaluate(() => window.violations))],
    };
    await page.close();
  }
  mode = 'full';
  requests = [];
  const { page, problems } = await openShell(browser, origin);
  const libs = await page.evaluate(() => window.spike.init(false));
  result.tsVersion = await page.evaluate(() => window.spike.tsVersion);
  result.declarationFiles = libs.length;
  result.libDiagnostics = await page.evaluate((files) => window.spike.libDiagnostics(files), libs);
  const all = await page.evaluate((code) => window.spike.compile(code), everyExport());
  result.everyExport = { syntactic: all.syntactic, semantic: all.semantic, options: all.options };
  const broken = await page.evaluate(() => window.spike.compile('while (i < 10) {'));
  result.syntaxError = { syntactic: broken.syntactic, emitted: broken.js !== null };
  const compiled = await page.evaluate((code) => window.spike.compile(code), sample);
  result.compile = {
    syntactic: compiled.syntactic,
    semantic: compiled.semantic,
    keepsImport: compiled.js.includes(`from 'ecmact'`),
    dropsInterface: !compiled.js.includes('interface'),
    inlineSourceMap: compiled.js.includes('sourceMappingURL=data:'),
  };
  await page.evaluate((code) => window.spike.compile(code), sample);
  await sleep(1500);
  result.editorMarkers = await page.evaluate(() => window.spike.markers());
  await page.evaluate((code) => window.spike.compile(code), `const n: string = 1;\n`);
  await sleep(1500);
  result.typeError = {
    markers: await page.evaluate(() => window.spike.markers()),
    underlined: await page.locator('.squiggly-error').count(),
  };
  const members = await page.evaluate(() =>
    window.spike.complete(`import { signal } from 'ecmact';\nsignal(1).`),
  );
  result.completion = { value: members.includes('value'), peek: members.includes('peek') };
  const hoverCode = `import { mount } from 'ecmact';\nmount;`;
  result.hover = (
    await page.evaluate(([code]) => window.spike.hover(code, code.length - 2), [hoverCode])
  ).split('\n')[0];
  await page.evaluate(() => window.spike.suggest(`import { signal } from 'ecmact';\nsignal(1).`));
  await page.waitForSelector('.suggest-widget.visible', { timeout: 10000 }).catch(() => {});
  await sleep(500);
  await page.screenshot({
    path: join(captures, `completion-${name}.png`),
    clip: { x: 0, y: 0, width: 816, height: 430 },
  });
  result.firstLoad = [...new Set(requests.map((r) => r.path))];

  requests = [];
  const messages = await runModule(page, compiled.js);
  result.run = messages.map((m) => `${m.type}${m.text ? ` ${m.text}` : ''} [${m.origin}]`);
  result.moduleRequests = requests.map((r) => `${r.path} origin=${r.origin} dest=${r.dest}`);

  result.self = {};
  for (const variant of ['script', 'ancestors']) {
    const seen = await runModule(page, compiled.js, `&self=${variant}`);
    result.self[variant] = seen.map((m) => `${m.type}${m.text ? ` ${m.text.slice(0, 120)}` : ''}`);
  }

  const unhashed = await runModule(page, compiled.js, '&bad=hash');
  cors = false;
  const uncorsed = await runModule(page, compiled.js);
  cors = true;
  result.controls = {
    'bridge hash missing from script-src': unhashed.map((m) => m.type),
    'runtime without Access-Control-Allow-Origin': uncorsed.map((m) => m.kind ?? m.type),
  };
  {
    const other = await openShell(browser, origin);
    await other.page.evaluate(() =>
      window.spike.init(false, {
        outDir: false,
        extra: { 'broken.d.ts': 'export declare const broken: Missing;\n' },
      }),
    );
    const found = await other.page.evaluate(() =>
      window.spike.libDiagnostics(['file:///node_modules/ecmact/dist/broken.d.ts']),
    );
    const plain = await other.page.evaluate(() => window.spike.compile('export {};'));
    result.controls['a broken declaration file'] = found;
    result.controls['no outDir'] = plain.options.map((text) => text.split(':')[0]);
    await other.page.close();
  }

  result.errors = {};
  for (const [title, code] of Object.entries(errorCases)) {
    const out = await page.evaluate((source) => window.spike.compile(source), code);
    const seen = await runModule(page, out.js);
    const blob = seen.find((m) => m.type === 'blob')?.url;
    result.errors[title] = seen
      .filter((m) => m.type === 'error' || (m.type === 'console' && m.level === 'error'))
      .map(({ type, kind, line, column, stack }) => ({
        kind: kind ?? type,
        line,
        column,
        stack: stack?.replaceAll(blob, '<blob>').replaceAll(origin, '<origin>').trim(),
      }));
    result.errors[title].emittedThrowLine =
      out.js.split('\n').findIndex((text) => /new Error|console\.error/.test(text)) + 1;
    result.errors[title] = {
      emittedLine: result.errors[title].emittedThrowLine,
      sourceLine: code.split('\n').findIndex((text) => /new Error|console\.error/.test(text)) + 1,
      reports: [...result.errors[title]],
    };
  }
  result.sourceMaps = {};
  const emitted = {};
  for (const title of ['top-level throw', 'throw in a timer', 'throw through the runtime']) {
    const code = errorCases[title];
    const out = await page.evaluate((source) => window.spike.compile(source), code);
    emitted[title] = { source: code, js: out.js };
    const throwLine = (text) =>
      text.split('\n').findIndex((line) => line.includes('new Error')) + 1;
    result.sourceMaps[title] = {
      emittedLine: throwLine(out.js),
      mappedLine: sourceLineOf(out.js, throwLine(out.js)),
      sourceLine: throwLine(code),
    };
  }
  if (name === 'chromium') {
    writeFileSync(fixture, `${JSON.stringify(emitted, null, 2)}\n`);
  }
  result.violations = [...new Set(await page.evaluate(() => window.violations))];
  result.problems = [...new Set(problems)].slice(0, 8);
  await page.close();

  const top = await browser.newPage();
  await top.goto(`${origin}/preview?run=1`);
  result.topLevelOrigin = await top.evaluate(() => window.origin);
  await top.close();
  return result;
};

/** Item 6: an endless loop in the frame, then Reset and typing in the shell, each within 5 s. */
const checkLoop = async (browser, origin) => {
  mode = 'full';
  const { page } = await openShell(browser, origin);
  await runModule(page, 'export {};');
  await page.evaluate(() => window.spike.run('while (true) {}'));
  await sleep(1500);
  const result = {};
  const started = Date.now();
  result.evaluate = await within(
    page.evaluate(() => window.spike.messages.map((m) => m.type).join(' ')),
  );
  result.type = await within(
    page
      .locator('#probe')
      .pressSequentially('alive')
      .then(() => 'ok'),
  );
  result.reset = await within(
    page
      .locator('#reset')
      .click()
      .then(() => 'ok'),
  );
  result.value = await within(page.locator('#probe').inputValue());
  result.frames = await within(page.evaluate(() => document.querySelectorAll('iframe').length));
  result.ms = Date.now() - started;
  return result;
};

/** Item 8: the gzip size of every file of the build. */
const sizes = (firstLoad) => {
  const files = readdirSync(dist, { recursive: true }).filter((file) => extname(file));
  const list = files.map((file) => {
    const data = readFileSync(join(dist, file));
    return {
      file: relative('.', file),
      raw: data.length,
      gzip: gzipSync(data, { level: 9 }).length,
      firstLoad: firstLoad.includes(`/${file}`) || file === 'index.html',
    };
  });
  return list.sort((a, b) => b.gzip - a.gzip);
};

const engines = [
  ['chromium', () => chromium.launch()],
  ['chromium-new-headless', () => chromium.launch({ channel: 'chromium' })],
  ['firefox', () => firefox.launch()],
  ['firefox-fission', () => firefox.launch({ firefoxUserPrefs: { 'fission.autostart': true } })],
  ['webkit', () => webkit.launch()],
];

mkdirSync(captures, { recursive: true });
const buildMs = await bundle();
await new Promise((resolve) => server.listen(0, 'localhost', resolve));
const origin = `http://localhost:${server.address().port}`;
const report = {
  node: process.version,
  system: `${process.platform} ${process.arch}`,
  vite: viteVersion,
  runtimeHash: hash,
  runtimeGzip: gzipSync(runtime, { level: 9 }).length,
  typesGzip: gzipSync(types, { level: 9 }).length,
  coldBuildSeconds: Number((buildMs / 1000).toFixed(1)),
  engines: {},
  loop: {},
};
let firstLoad = [];
for (const [name, launch] of engines) {
  if (only && !name.startsWith(only)) continue;
  console.error(`engine ${name}`);
  let browser = await launch();
  if (name !== 'firefox-fission') {
    report.engines[name] = await checkEngine(name, browser, origin);
    if (name === 'chromium') firstLoad = report.engines[name].firstLoad;
    await within(browser.close());
    browser = await launch();
  }
  report.loop[name] = { version: browser.version(), ...(await checkLoop(browser, origin)) };
  await within(browser.close());
}
report.sizes = sizes(firstLoad);
writeFileSync(join(work, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
console.error(`report: ${join(work, 'report.json')}`);
server.closeAllConnections();
server.close();
process.exit(0);
