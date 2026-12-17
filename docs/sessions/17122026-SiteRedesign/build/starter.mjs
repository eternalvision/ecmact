import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';

/*
 * The browser check of US1.4 (L01 to L08). Run from the repository root after
 * `npm run build --workspace packages/site`:
 *
 *   node docs/sessions/17122026-SiteRedesign/build/starter.mjs
 *
 * It serves `packages/site/dist` under `/ecmact/`, with a plain page at `/ecmact/starter/` standing in for the
 * starter that `pages.yml` deploys. With `STARTER_BASE=http://localhost:5173/ecmact` it runs against the dev
 * server instead, where the plugin of `vite.config.ts` answers `/ecmact/starter/` with the real template (L07).
 * Per engine, in both themes and at 1280 and 360 px, it checks with real keys: the dialog opens without
 * navigating, the focus moves in and Tab stays in, the page behind does not scroll, Esc and Close give the focus
 * back, the frame is requested on the first opening only, a direct load and a reload of `/starter-preview`, a
 * refused starter, and whether the colour scheme of the frame element reaches the page inside it. In Chromium it
 * takes the captures of W14. The numbers go to `starter.json`.
 */
const root = 'packages/site/dist';
const out = 'docs/sessions/17122026-SiteRedesign/captures/us1.4';
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
};
const fixture = `<!doctype html><meta name="color-scheme" content="light dark"><title>starter</title><style>body{font:16px system-ui;display:grid;place-items:center;height:100vh;margin:0}</style><h1>Your app is running.</h1>`;

let base = process.env.STARTER_BASE;
let server;
if (!base) {
  server = createServer(async (request, response) => {
    let path = decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(
      /^\/ecmact/,
      '',
    );
    if (path.startsWith('/starter/')) {
      response.writeHead(200, { 'content-type': 'text/html' });
      return response.end(fixture);
    }
    if (!extname(path)) path = '/index.html';
    try {
      const body = await readFile(join(root, path));
      response.writeHead(200, {
        'content-type': types[extname(path)] ?? 'application/octet-stream',
      });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end();
    }
  }).listen(0);
  base = `http://localhost:${server.address().port}/ecmact`;
}

await mkdir(out, { recursive: true });
const report = {};
let failed = false;
const check = (name, ok, detail = '') => {
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`);
};

const sizes = { 1280: { width: 1280, height: 800 }, 360: { width: 360, height: 760 } };
for (const [name, engine] of [
  ['chromium', chromium],
  ['firefox', firefox],
  ['webkit', webkit],
]) {
  const browser = await engine.launch();
  for (const theme of ['dark', 'light']) {
    for (const [width, viewport] of Object.entries(sizes)) {
      const tag = `${name} ${theme}-${width}`;
      const context = await browser.newContext({
        viewport,
        colorScheme: 'dark',
        reducedMotion: 'reduce',
      });
      await context.addInitScript((mode) => {
        window.localStorage.setItem(
          'ecmact-site-theme',
          JSON.stringify({ state: { mode }, version: 0 }),
        );
      }, theme);
      const page = await context.newPage();
      const asked = [];
      page.on('request', (request) => {
        if (new URL(request.url()).pathname.startsWith('/ecmact/starter/'))
          asked.push(request.url());
      });
      const snap = async (file) => {
        if (name === 'chromium')
          await page.screenshot({ path: join(out, `${file}-${theme}-${width}.png`) });
      };
      // The close event is a task of its own: let it run before the focus is read.
      const settle = () => page.waitForTimeout(150);
      const tab = () => page.keyboard.press(name === 'webkit' ? 'Alt+Tab' : 'Tab');
      const starter = page.locator('.nav a[aria-haspopup="dialog"]');
      const dialog = page.locator('dialog.starter-dialog');

      await page.goto(`${base}/docs/signals`);
      await page.waitForSelector('.site-header .bar');
      await page.evaluate(() => document.fonts.ready);
      check(
        `${tag} a page without the dialog opened requests nothing of the starter (L04)`,
        asked.length === 0,
      );

      if (width === '360') {
        await page.locator('.site-header .menu').click();
      }
      await starter.click();
      await dialog.waitFor({ state: 'visible' });
      check(
        `${tag} a plain click opens the dialog and does not navigate (L01)`,
        new URL(page.url()).pathname === '/ecmact/docs/signals',
      );
      await page
        .waitForFunction(
          () => document.querySelector('dialog.starter-dialog')?.dataset.state === 'loaded',
          null,
          { timeout: 5000 },
        )
        .catch(() => {});
      // Tab may also leave the page for the browser's own controls (body), but never reaches the page behind.
      const inside = () =>
        page.evaluate(() => {
          const el = document.activeElement;
          return (
            el === document.body || document.querySelector('dialog.starter-dialog').contains(el)
          );
        });
      check(
        `${tag} the focus moves into the dialog (L02)`,
        await page.evaluate(() =>
          document.querySelector('dialog.starter-dialog').contains(document.activeElement),
        ),
      );
      let stays = true;
      for (let i = 0; i < 6; i++) {
        await tab();
        stays &&= await inside();
      }
      check(`${tag} Tab stays inside the dialog (L02)`, stays);
      const box = await dialog.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return {
          w: r.width,
          h: r.height,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          title: el.querySelector('h2').textContent,
          labelled: el.getAttribute('aria-labelledby') === el.querySelector('h2').id,
          small: [...el.querySelectorAll('a, button')]
            .filter((x) => x.getClientRects().length && (x.offsetWidth < 24 || x.offsetHeight < 24))
            .map((x) => x.textContent),
        };
      });
      check(
        `${tag} has its visible title, targets >= 24px, no sideways overflow`,
        box.title === 'Starter' && box.labelled && box.small.length === 0 && box.overflow <= 0,
        JSON.stringify(box),
      );
      if (width === '360') {
        check(
          `${tag} the dialog fills the window (L08)`,
          Math.round(box.w) === 360 && Math.round(box.h) === 760,
          `${box.w}x${box.h}`,
        );
      }
      const behind = await page.evaluate(() => {
        return getComputedStyle(document.body).overflow;
      });
      check(`${tag} the page behind does not scroll (L02)`, behind === 'hidden', behind);
      const scheme = await page.evaluate(() => {
        const frame = document.querySelector('dialog.starter-dialog iframe');
        const dark = frame.contentWindow.matchMedia('(prefers-color-scheme: dark)').matches;
        return { element: getComputedStyle(frame).colorScheme, framedSeesDark: dark };
      });
      report[`${tag}-frame-scheme`] = scheme;
      check(
        `${tag} the frame element carries the colour scheme of the theme (L06)`,
        scheme.element === theme,
        JSON.stringify(scheme),
      );
      await snap('dialog');
      // Esc closes a native dialog from the page; with the focus in the frame the frame gets the key.
      await dialog.locator('.starter-close').focus();
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await settle();
      const back = await page.evaluate(
        () =>
          document.activeElement?.getAttribute('aria-haspopup') ??
          document.activeElement?.className,
      );
      check(
        `${tag} Escape closes and gives the focus back (L03)`,
        width === '360' ? back.includes('menu') : back === 'dialog',
        back,
      );
      if (width === '360') {
        await page.locator('.site-header .menu').click();
      }
      await starter.click();
      await dialog.waitFor({ state: 'visible' });
      await dialog.locator('.starter-close').click();
      await dialog.waitFor({ state: 'hidden' });
      await settle();
      check(
        `${tag} the frame is requested once, however often the dialog opens (L04)`,
        asked.length === 1,
        String(asked.length),
      );
      const backAgain = await page.evaluate(
        () =>
          document.activeElement?.getAttribute('aria-haspopup') ??
          document.activeElement?.className,
      );
      check(
        `${tag} Close gives the focus back (L03)`,
        width === '360' ? backAgain.includes('menu') : backAgain === 'dialog',
        backAgain,
      );

      // Escape with the focus inside the frame (the page behind never sees that key).
      await page.goto(`${base}/docs/signals`);
      if (width === '360') await page.locator('.site-header .menu').click();
      await starter.click();
      await dialog.waitFor({ state: 'visible' });
      await page.waitForFunction(
        () => document.querySelector('dialog.starter-dialog')?.dataset.state === 'loaded',
        null,
        { timeout: 5000 },
      );
      await page.frameLocator('dialog.starter-dialog iframe').locator('body').click();
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await settle();
      const afterFrameEsc = await page.evaluate(
        () =>
          document.activeElement?.getAttribute('aria-haspopup') ??
          document.activeElement?.className,
      );
      check(
        `${tag} Escape pressed inside the frame closes the dialog and gives the focus back (L03)`,
        width === '360' ? afterFrameEsc.includes('menu') : afterFrameEsc === 'dialog',
        afterFrameEsc,
      );

      await page.goto(`${base}/starter-preview`);
      await page.waitForSelector('.preview-page iframe');
      const route = await page.evaluate(() => ({
        title: document.title,
        h1: document.querySelector('h1')?.textContent,
        header: !!document.querySelector('.site-header'),
        footer: !!document.querySelector('.site-footer'),
        out: document.querySelector('.preview-page a.starter-out')?.getAttribute('href'),
        frame: new URL(document.querySelector('.preview-page iframe').src).pathname,
        current: document.querySelector('.nav a[aria-haspopup]')?.getAttribute('aria-current'),
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      check(
        `${tag} /starter-preview answers a direct load (L05)`,
        route.title === 'Starter - ECMact' &&
          route.h1 === 'Starter' &&
          route.header &&
          route.footer &&
          route.frame === '/ecmact/starter/' &&
          route.current === 'page' &&
          route.overflow <= 0,
        JSON.stringify(route),
      );
      await page.reload();
      await page.waitForSelector('.preview-page iframe');
      check(
        `${tag} /starter-preview answers a reload (L05)`,
        (await page.locator('h1').textContent()) === 'Starter',
      );
      if (width === '1280') {
        await page.locator('.nav a[aria-haspopup]').click();
        check(
          `${tag} on its route the header link does not open the dialog (L05)`,
          (await page.locator('dialog.starter-dialog').count()) === 0,
        );
      }
      await snap('route');

      // The starter refused (L08): the dialog says so, and still opens and closes.
      const refused = await context.newPage();
      await refused.route('**/ecmact/starter/**', (route) => route.abort());
      await refused.goto(`${base}/docs/signals`);
      if (width === '360') await refused.locator('.site-header .menu').click();
      await refused.locator('.nav a[aria-haspopup="dialog"]').click();
      const refusedDialog = refused.locator('dialog.starter-dialog');
      await refusedDialog.waitFor({ state: 'visible' });
      // Chromium answers with an error page at once; Firefox and WebKit say nothing, so the dialog waits 15 s.
      const wait = name === 'chromium' ? 3000 : 20000;
      const reached = await refused
        .waitForFunction(
          () => document.querySelector('dialog.starter-dialog')?.dataset.state === 'failed',
          null,
          { timeout: wait },
        )
        .then(
          () => true,
          () => false,
        );
      report[`${tag}-refused-state`] = await refusedDialog.getAttribute('data-state');
      check(
        `${tag} a refused starter shows the failed state (L08)`,
        reached,
        report[`${tag}-refused-state`],
      );
      if (name === 'chromium')
        await refused.screenshot({ path: join(out, `failed-${theme}-${width}.png`) });
      await refusedDialog.locator('.starter-close').click();
      await refusedDialog.waitFor({ state: 'hidden' });
      check(
        `${tag} a refused starter: the dialog still closes, its link works (L08)`,
        (await refused.locator('a.starter-out').getAttribute('href')).includes('/starter/'),
      );
      await refused.close();
      await context.close();
    }
  }
  if (name === 'chromium') {
    // The Russian strings, and the loading state (the starter held back), for the captures of W14.
    for (const theme of ['dark', 'light']) {
      for (const [width, viewport] of Object.entries(sizes)) {
        const tag = `${name} ${theme}-${width} ru`;
        const context = await browser.newContext({
          viewport,
          colorScheme: 'dark',
          reducedMotion: 'reduce',
        });
        await context.addInitScript((mode) => {
          window.localStorage.setItem(
            'ecmact-site-theme',
            JSON.stringify({ state: { mode }, version: 0 }),
          );
        }, theme);
        const page = await context.newPage();
        await page.goto(`${base}/docs/signals?lang=ru`);
        await page.waitForSelector('.site-header .bar');
        await page.evaluate(() => document.fonts.ready);
        if (width === '360') await page.locator('.site-header .menu').click();
        await page.locator('.nav a[aria-haspopup="dialog"]').click();
        const dialog = page.locator('dialog.starter-dialog');
        await dialog.waitFor({ state: 'visible' });
        await page.waitForFunction(
          () => document.querySelector('dialog.starter-dialog')?.dataset.state === 'loaded',
          null,
          { timeout: 5000 },
        );
        const head = await dialog.evaluate((el) => {
          const bar = el.querySelector('.starter-head');
          return {
            text: [...bar.children].map((x) => x.textContent.trim()),
            height: bar.offsetHeight,
            overflow: bar.scrollWidth - bar.clientWidth,
          };
        });
        report[`${tag}-head`] = head;
        check(`${tag} the header row of the dialog fits`, head.overflow <= 0, JSON.stringify(head));
        await page.screenshot({ path: join(out, `dialog-ru-${theme}-${width}.png`) });
        const held = await context.newPage();
        await held.route('**/ecmact/starter/**', () => new Promise(() => {}));
        await held.goto(`${base}/docs/signals`);
        if (width === '360') await held.locator('.site-header .menu').click();
        await held.locator('.nav a[aria-haspopup="dialog"]').click();
        await held.locator('dialog.starter-dialog').waitFor({ state: 'visible' });
        check(
          `${tag} the held starter shows Loading`,
          (await held.locator('dialog.starter-dialog').getAttribute('data-state')) === 'loading',
        );
        await held.screenshot({ path: join(out, `loading-${theme}-${width}.png`) });
        await context.close();
      }
    }
  }
  await browser.close();
}
await writeFile(join(out, 'starter.json'), `${JSON.stringify(report, null, 2)}\n`);
server?.close();
process.exit(failed ? 1 : 0);
