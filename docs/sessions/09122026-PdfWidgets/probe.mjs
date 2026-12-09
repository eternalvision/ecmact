/* global Buffer, ShadowRoot, URL, URLSearchParams, console, getSelection, process, window */
// Probe for the PDF widgets specification (docs/plans/2026-12-09-pdf-widgets-spec.md, section 2).
// It loads pdfjs-dist in the three engines Playwright pins, from a host page on one origin and a "CDN" on
// another, under several Content Security Policies, and prints one JSON line per case.
//
// Usage (from the repository root, Node 22):
//   mkdir /tmp/pdfjs && cd /tmp/pdfjs && npm pack pdfjs-dist@6.5.438 && tar -xzf pdfjs-dist-*.tgz
//   node docs/sessions/09122026-PdfWidgets/probe.mjs /tmp/pdfjs/package
//
// Nothing here is part of the library or of its tests; the sample PDF is made by Chromium and is sample data.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

const pdfjsRoot = process.argv[2];
if (!pdfjsRoot) throw new Error('pass the path of the unpacked pdfjs-dist package');

const types = {
  '.mjs': 'text/javascript',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
  '.pdf': 'application/pdf',
  '.html': 'text/html',
};

const hostScript = `
const q = new URLSearchParams(location.search);
const out = { violations: [] };
document.addEventListener('securitypolicyviolation', (e) =>
  out.violations.push(e.effectiveDirective + ' ' + (e.blockedURI || '').slice(0, 60)));
const base = q.get('base');
const build = q.get('build');
try {
  const pdfjs = await import(base + '/' + build + '/pdf.min.mjs');
  out.version = pdfjs.version;
  pdfjs.GlobalWorkerOptions.workerSrc = base + '/' + build + '/pdf.worker.min.mjs';
  if (q.get('renderer')) pdfjs.GlobalWorkerOptions.rendererSrc = base + '/' + build + '/pdf.renderer.min.mjs';
  const task = pdfjs.getDocument({
    url: q.get('pdf'),
    cMapUrl: base + '/cmaps/',
    standardFontDataUrl: base + '/standard_fonts/',
    wasmUrl: base + '/wasm/',
    iccUrl: base + '/iccs/',
  });
  task.onPassword = (update, reason) => { out.password = reason; throw new Error('password asked'); };
  const doc = await task.promise;
  out.pages = doc.numPages;
  out.realWorker = typeof Worker !== 'undefined' && task._worker?.port instanceof Worker;
  out.outline = (await doc.getOutline())?.map((item) => item.title) ?? null;
  const page = await doc.getPage(1);
  const viewport = page.getViewport({ scale: 1 });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width; canvas.height = viewport.height;
  const renderTask = page.render({ canvas, viewport });
  await renderTask.promise;
  out.workerRendering = renderTask.isWorkerRendering;
  const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
  let painted = 0;
  for (let i = 0; i < pixels.length; i += 4) if (pixels[i] + pixels[i + 1] + pixels[i + 2] < 720) painted++;
  out.painted = painted;
  const holder = document.createElement('div');
  holder.style.cssText = 'position:relative;width:' + viewport.width + 'px;height:' + viewport.height + 'px';
  document.body.append(holder);
  const root = q.get('light') ? holder : holder.attachShadow({ mode: 'open' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync('.page{--scale-factor:1;--user-unit:1;--total-scale-factor:1;--scale-round-x:1px;--scale-round-y:1px;position:absolute;inset:0}.textLayer{position:absolute;inset:0;line-height:1;--min-font-size:1;--text-scale-factor:calc(var(--total-scale-factor)*var(--min-font-size));--min-font-size-inv:calc(1/var(--min-font-size))}.textLayer :is(span,br){position:absolute;white-space:pre;transform-origin:0 0;user-select:text;-webkit-user-select:text}.textLayer>:not(.markedContent),.textLayer .markedContent span:not(.markedContent){--font-height:0;font-size:calc(var(--text-scale-factor)*var(--font-height));--scale-x:1;--rotate:0deg;transform:rotate(var(--rotate)) scaleX(var(--scale-x)) scale(var(--min-font-size-inv))}.textLayer .markedContent{display:contents}');
  (root === holder ? document : root).adoptedStyleSheets = [sheet];
  const pageDiv = document.createElement('div'); pageDiv.className = 'page';
  const container = document.createElement('div'); container.className = 'textLayer';
  pageDiv.append(container); root.append(pageDiv);
  const layer = new pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container, viewport });
  await layer.render();
  out.textDivs = layer.textDivs.length;
  out.firstText = layer.textContentItemsStr.find((s) => s.trim()) ?? null;
  const first = layer.textDivs.find((d) => d.textContent.trim());
  const box = first.getBoundingClientRect();
  out.firstBox = [Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)];
  window.__root = root;
  out.data = (await doc.getData()).length;
  // Print path: an about:blank iframe that holds the page as an image made from a canvas.
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
  document.body.append(frame);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve));
  const image = frame.contentDocument.createElement('img');
  image.src = URL.createObjectURL(blob);
  frame.contentDocument.body.append(image);
  out.printImage = await image.decode().then(() => 'decoded', () => 'blocked');
  out.framePrint = typeof frame.contentWindow.print;
} catch (error) {
  out.error = (error?.name ?? '') + ': ' + (error?.message ?? error) +
    (error?.status !== undefined ? ' status=' + error.status + ' missing=' + error.missing : '') +
    (error?.code !== undefined ? ' code=' + error.code : '');
}
if (q.get('classify')) {
  // Tells a server that answers without CORS from one that does not answer at all.
  out.noCorsHead = await fetch(q.get('pdf'), { mode: 'no-cors', method: 'HEAD', credentials: 'omit' })
    .then((response) => response.type, () => 'rejected');
}
await new Promise((resolve) => setTimeout(resolve, 50));
window.__result = out;
`;

let currentCsp = '';
const host = createServer(async (request, response) => {
  const url = new URL(request.url, 'http://x');
  if (url.pathname === '/host.html') {
    const headers = { 'content-type': 'text/html' };
    if (currentCsp) headers['content-security-policy'] = currentCsp;
    response.writeHead(200, headers);
    response.end(
      '<!doctype html><meta charset="utf-8"><title>host</title><script type="module" src="/host.js"></script>',
    );
    return;
  }
  if (url.pathname === '/host.js') {
    response.writeHead(200, { 'content-type': 'text/javascript' });
    response.end(hostScript);
    return;
  }
  await serveFile(url, response, false);
});

let samplePdf;
let brokenPdf = Buffer.from('%PDF-1.7\nthis is not a pdf at all\n');
const serveFile = async (url, response, cors) => {
  const headers = cors ? { 'access-control-allow-origin': '*' } : {};
  if (url.pathname === '/sample.pdf' || url.pathname === '/nocors.pdf') {
    if (url.pathname === '/nocors.pdf') delete headers['access-control-allow-origin'];
    response.writeHead(200, { ...headers, 'content-type': 'application/pdf' });
    response.end(samplePdf);
    return;
  }
  if (url.pathname === '/broken.pdf') {
    response.writeHead(200, { ...headers, 'content-type': 'application/pdf' });
    response.end(brokenPdf);
    return;
  }
  if (url.pathname === '/page.html') {
    response.writeHead(200, { ...headers, 'content-type': 'text/html' });
    response.end('<!doctype html><title>not a pdf</title><p>hello</p>');
    return;
  }
  if (!url.pathname.startsWith('/pdfjs/')) {
    response.writeHead(404, headers);
    response.end('missing');
    return;
  }
  try {
    const file = join(pdfjsRoot, normalize(url.pathname.slice('/pdfjs/'.length)));
    if (!file.startsWith(pdfjsRoot)) throw new Error('outside');
    const body = await readFile(file);
    response.writeHead(200, {
      ...headers,
      'content-type': types[extname(file)] ?? 'application/octet-stream',
    });
    response.end(body);
  } catch {
    response.writeHead(404, headers);
    response.end('missing');
  }
};
const cdn = createServer((request, response) =>
  serveFile(new URL(request.url, 'http://x'), response, true),
);

const listen = (server) =>
  new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
const hostPort = await listen(host);
const cdnPort = await listen(cdn);
const A = `http://127.0.0.1:${hostPort}`;
// another host name, so that the two servers are different origins and different sites for CORS
const B = `http://localhost:${cdnPort}`;

// A sample document with text, a second page, headings for the outline and a gradient (a PDF function).
{
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(
    '<h1>Sample document</h1><p>The quick brown fox jumps over the lazy dog.</p>' +
      '<div style="height:120px;background:linear-gradient(90deg,#c00,#00c)"></div>' +
      '<h2 style="break-before:page">Second chapter</h2><p>Text of the second page.</p>',
  );
  samplePdf = await page.pdf({ outline: true, tagged: true });
  await browser.close();
}

const strict = (extra) => `default-src 'none'; ${extra}`;
const cases = [
  { name: 'no CSP, CDN, modern', base: `${B}/pdfjs`, build: 'build', pdf: `${B}/sample.pdf` },
  {
    name: 'no CSP, CDN, legacy',
    base: `${B}/pdfjs`,
    build: 'legacy/build',
    pdf: `${B}/sample.pdf`,
  },
  {
    name: 'no CSP, CDN, light DOM text layer',
    base: `${B}/pdfjs`,
    build: 'build',
    pdf: `${B}/sample.pdf`,
    light: 1,
  },
  {
    name: 'no CSP, CDN, renderer worker',
    base: `${B}/pdfjs`,
    build: 'build',
    pdf: `${B}/sample.pdf`,
    renderer: 1,
  },
  {
    name: 'CSP: script+connect CDN, worker-src blob:',
    csp: strict(`script-src 'self' ${B}; connect-src ${B}; worker-src blob:`),
    base: `${B}/pdfjs`,
    build: 'build',
    pdf: `${B}/sample.pdf`,
  },
  {
    name: 'CSP: script+connect CDN, worker-src blob: + wasm-unsafe-eval',
    csp: strict(`script-src 'self' 'wasm-unsafe-eval' ${B}; connect-src ${B}; worker-src blob:`),
    base: `${B}/pdfjs`,
    build: 'build',
    pdf: `${B}/sample.pdf`,
  },
  {
    name: 'CSP: script+connect CDN, worker-src self (no blob)',
    csp: strict(`script-src 'self' ${B}; connect-src ${B}; worker-src 'self'`),
    base: `${B}/pdfjs`,
    build: 'build',
    pdf: `${B}/sample.pdf`,
  },
  {
    name: 'CSP: script+connect CDN, no worker-src (falls to script-src)',
    csp: strict(`script-src 'self' ${B}; connect-src ${B}`),
    base: `${B}/pdfjs`,
    build: 'build',
    pdf: `${B}/sample.pdf`,
  },
  {
    name: 'CSP: everything same origin, worker-src self',
    csp: strict(`script-src 'self'; connect-src 'self'; worker-src 'self'`),
    base: `${A}/pdfjs`,
    build: 'build',
    pdf: `${A}/sample.pdf`,
  },
  {
    name: 'CSP: script-src self only, library on CDN',
    csp: strict(`script-src 'self'; connect-src ${B}; worker-src blob:`),
    base: `${B}/pdfjs`,
    build: 'build',
    pdf: `${B}/sample.pdf`,
  },
  {
    name: 'CSP: blob worker + img-src blob: (print image)',
    csp: strict(`script-src 'self' ${B}; connect-src ${B}; worker-src blob:; img-src blob:`),
    base: `${B}/pdfjs`,
    build: 'build',
    pdf: `${B}/sample.pdf`,
  },
  {
    name: 'CSP: Trusted Types enforced, blob worker allowed',
    csp: strict(
      `script-src 'self' ${B}; connect-src ${B}; worker-src blob:; require-trusted-types-for 'script'`,
    ),
    base: `${B}/pdfjs`,
    build: 'build',
    pdf: `${B}/sample.pdf`,
  },
  {
    name: 'error: PDF without CORS',
    base: `${B}/pdfjs`,
    build: 'build',
    pdf: `${A.replace('127.0.0.1', 'localhost')}/nocors.pdf`,
    classify: 1,
  },
  {
    name: 'error: no server at all',
    base: `${B}/pdfjs`,
    build: 'build',
    pdf: 'http://localhost:9/none.pdf',
    classify: 1,
  },
  { name: 'error: 404', base: `${B}/pdfjs`, build: 'build', pdf: `${B}/absent.pdf` },
  { name: 'error: broken file', base: `${B}/pdfjs`, build: 'build', pdf: `${B}/broken.pdf` },
  { name: 'error: HTML instead of PDF', base: `${B}/pdfjs`, build: 'build', pdf: `${B}/page.html` },
];

for (const [engineName, engine] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  const browser = await engine.launch();
  console.log(`# ${engineName} ${browser.version()}`);
  for (const item of cases) {
    currentCsp = item.csp ?? '';
    const page = await browser.newPage();
    const logs = [];
    page.on('console', (message) => {
      if (message.type() === 'warning' || message.type() === 'error')
        logs.push(message.text().slice(0, 110));
    });
    const query = new URLSearchParams({ base: item.base, build: item.build, pdf: item.pdf });
    if (item.light) query.set('light', '1');
    if (item.renderer) query.set('renderer', '1');
    if (item.classify) query.set('classify', '1');
    let result;
    try {
      await page.goto(`${A}/host.html?${query}`);
      await page.waitForFunction(() => window.__result, undefined, { timeout: 20000 });
      result = await page.evaluate(() => window.__result);
      if (result.firstBox) {
        const [x, y, width, height] = result.firstBox;
        await page.mouse.move(x + 1, y + height / 2);
        await page.mouse.down();
        await page.mouse.move(x + width - 1, y + height / 2, { steps: 5 });
        await page.mouse.up();
        result.selected = await page.evaluate(() => {
          const selection = getSelection();
          const composed = selection.getComposedRanges
            ? (() => {
                try {
                  const ranges = selection.getComposedRanges({
                    shadowRoots: window.__root instanceof ShadowRoot ? [window.__root] : [],
                  });
                  return ranges[0]
                    ? String(ranges[0].startContainer.textContent).slice(ranges[0].startOffset, 40)
                    : '';
                } catch (error) {
                  return 'throws ' + error.message.slice(0, 40);
                }
              })()
            : 'no getComposedRanges';
          return { toString: selection.toString(), composed };
        });
        delete result.firstBox;
      }
    } catch (error) {
      result = { probeError: String(error).slice(0, 120) };
    }
    console.log(
      JSON.stringify({ case: item.name, ...result, logs: [...new Set(logs)].slice(0, 4) }),
    );
    await page.close();
  }
  await browser.close();
}
host.close();
cdn.close();
