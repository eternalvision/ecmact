import { mkdir, writeFile } from 'node:fs/promises';
import {
  PNG,
  args,
  base,
  eachEngine,
  installFixtures,
  require,
  serveSession,
  session,
  sessionPage,
  stamp,
  writeRecord,
} from './lib.mjs';
import { engineNames } from './lists.mjs';

/*
 * The rendered code of `qr-share` decoded back to its address by `jsqr` (US3.2, AC-03; R04, R05): the card with its
 * plate and mark, captured in the three engines at 240, 260 and 360 pixels, at one and two device pixels per pixel, on
 * paper and on a dark hostile page, upright and tilted by 6.5 degrees. The addresses are those of US3.1
 * (`tests/widgets/qrFixtures.ts`) that the widget takes, and one full address of each size from 2 to 10.
 *
 *   node docs/sessions/19122026-WidgetSet/build/scan.mjs [--engines chromium,firefox,webkit]
 *
 * Run from the repository root, on Node 22. The record goes to `measure/scan.json`, a few of the decoded captures to
 * `captures/us3.2/`.
 */
const jsQR = require('jsqr');
const options = args();
const only = typeof options.engines === 'string' ? options.engines.split(',') : engineNames;

const widths = [240, 260, 360];
const ratios = [1, 2];
const grounds = ['paper', 'hostile'];
const tilts = [0, 6.5];

/** The data bytes that each size holds at level H (PL10). */
const capacities = [7, 14, 24, 34, 44, 58, 64, 84, 98, 119];
const filler = `https://a.dev/${'a1b2c3d4e5'.repeat(12)}`;

/**
 * The cases: what `href` is given and, with `base`, what the document resolves it against. `http://a` is taken only as
 * a relative address of an `http:` base; `tel:112` of US3.1 is not an address that the widget takes.
 */
const cases = [
  { name: 'shortest', href: './', base: 'http://a/' },
  { name: 'usual', href: 'https://ecmact.dev/widgets/' },
  { name: 'plated', href: 'https://ecmact.dev/widgets/?from=qr-share#section-03' },
  {
    name: 'versioned',
    href: 'https://ecmact.dev/widgets/?from=qr-share&lang=en#code-of-the-card',
  },
  { name: 'outsideAscii', href: 'https://ecmact.dev/ru/виджеты/žluť-kůň' },
  { name: 'longest', href: `https://ecmact.dev/widgets/?q=${'a1b2c3d4e5'.repeat(8)}f6g7h8i9j` },
  ...capacities
    .slice(1)
    .map((bytes, at) => ({ name: `full${at + 2}`, href: filler.slice(0, bytes) })),
];

/** The rules of the hostile page of `hostile.mjs`: none of them can enter the shadow root. */
const hostile = `
  * { box-sizing: content-box !important; padding: 17px !important; margin: 9px !important; border: 3px dotted red !important;
      background: lime !important; color: red !important; font: italic 900 31px/3 fantasy !important; letter-spacing: 5px !important;
      text-transform: uppercase !important; border-radius: 0 !important; box-shadow: none !important; filter: contrast(3) !important;
      text-shadow: 2px 2px red !important; word-spacing: 20px !important; text-align: right !important;
      text-indent: 30px !important; }
  body, .row, qr-share { background: #0a0a0a !important; }
`;

const html = sessionPage([{ tag: 'qr-share' }], { width: 420 }).replace(
  '</style>',
  `.row{display:flex;justify-content:center;align-items:center;height:560px;margin:0}</style><style id="ground"></style>`,
);

/** Averages every square of two by two pixels into one, as a camera that does not resolve them would. */
const halved = ({ data, width, height }) => {
  const w = width >> 1;
  const h = height >> 1;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1)
    for (let x = 0; x < w; x += 1)
      for (let c = 0; c < 4; c += 1) {
        const at = (dy, dx) => data[((y * 2 + dy) * width + x * 2 + dx) * 4 + c];
        out[(y * w + x) * 4 + c] = (at(0, 0) + at(0, 1) + at(1, 0) + at(1, 1)) / 4;
      }
  return { data: out, width: w, height: h };
};

/** Reads the address out of an image, or `null`. */
const decode = ({ data, width, height }) => {
  const read = jsQR(new Uint8ClampedArray(data), width, height);
  return read ? Buffer.from(read.binaryData).toString('utf8') : null;
};

/** Puts the card into the state of one capture and reads what it holds. */
const prepare = async (tab, { item, width, ground, tilt }) => {
  await tab.evaluate(
    ({ item, width, css, tilt }) => {
      document.querySelector('base')?.remove();
      if (item.base) {
        const element = document.createElement('base');
        element.href = item.base;
        document.head.append(element);
      }
      document.querySelector('#ground').textContent = css;
      const host = document.querySelector('qr-share');
      host.style.width = `${width}px`;
      host.style.transform = tilt ? `rotate(${tilt}deg)` : '';
      // emptied first, so that the same value is read again against the base of this case.
      host.setAttribute('href', '');
      host.setAttribute('href', item.href);
    },
    { item, width, css: ground === 'hostile' ? hostile : '', tilt },
  );
  await tab.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
  return tab.locator('qr-share').evaluate((host) => {
    const root = host.shadowRoot;
    const code = root.querySelector('.modules');
    const side = code ? Number(code.getAttribute('viewBox').split(' ')[2]) : 0;
    return {
      address: root.querySelector('input').value,
      modules: side ? side - 8 : 0,
      module: side ? code.clientWidth / side || code.getBoundingClientRect().width / side : 0,
      plate: Boolean(root.querySelector('.plate')),
    };
  });
};

const captures = `${session}/captures/us3.2`;
await mkdir(captures, { recursive: true });
const server = await serveSession(['qr-share'], [{ path: '/scan.html', html }]);
let engines;
try {
  engines = await eachEngine(async (name, browser) => {
    const results = [];
    for (const ratio of ratios) {
      const context = await browser.newContext({
        viewport: { width: 560, height: 700 },
        deviceScaleFactor: ratio,
      });
      await installFixtures(context);
      const tab = await context.newPage();
      await tab.goto(`${server.origin}${base}/scan.html`);
      await tab.evaluate(() => document.fonts.ready);
      for (const item of cases)
        for (const width of widths)
          for (const ground of grounds)
            for (const tilt of tilts) {
              const held = await prepare(tab, { item, width, ground, tilt });
              // the card alone: the border and padding that a hostile page puts on the host are the page's, not the card.
              const picture = await tab.locator('qr-share .card').screenshot();
              const png = PNG.sync.read(picture);
              // the address as the standard of URLs writes it, which is what the card encodes.
              const wanted = new URL(item.href, item.base).href;
              let text = decode(png);
              // jsqr misses some large pictures with hard edges that it reads at half their size: counted apart.
              const smaller = text === null && ratio === 2;
              if (smaller) text = decode(halved(png));
              results.push({
                case: item.name,
                bytes: Buffer.byteLength(wanted),
                width,
                ratio,
                ground,
                tilt,
                modules: held.modules,
                plate: held.plate,
                decoded: text === wanted && held.address === wanted,
                halved: smaller,
              });
              if (item.name === 'plated' && width === 240 && ratio === 1 && name === 'chromium')
                await writeFile(
                  `${captures}/scan-${ground}-${tilt ? 'tilted' : 'upright'}.png`,
                  picture,
                );
            }
      await context.close();
    }
    return results;
  }, only);
} finally {
  server.close();
}

/** Sums the captures of each case up: its size, and the captures that did not decode. */
const summary = Object.fromEntries(
  cases.map((item) => {
    const own = Object.entries(engines).flatMap(([engine, results]) =>
      results.filter((r) => r.case === item.name).map((r) => ({ engine, ...r })),
    );
    const failed = own.filter((r) => !r.decoded);
    return [
      item.name,
      {
        bytes: own[0].bytes,
        modules: own[0].modules,
        plate: own[0].plate,
        captures: own.length,
        onlyHalved: own.filter((r) => r.halved && r.decoded).length,
        failed: failed.map((r) => `${r.engine} ${r.width}px @${r.ratio}x ${r.ground} ${r.tilt}deg`),
      },
    ];
  }),
);
Object.entries(summary).forEach(([name, row]) =>
  console.log(
    name,
    `${row.bytes} B, ${row.modules} modules, plate ${row.plate}: ${row.captures - row.failed.length}/${row.captures}, ${row.onlyHalved} at half size`,
    row.failed.slice(0, 6).join('; '),
  ),
);
await writeRecord('scan', { ...(await stamp('scan')), codeSide: 196, summary });
process.exit();
