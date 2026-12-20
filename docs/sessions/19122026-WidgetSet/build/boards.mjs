import { mkdir, writeFile } from 'node:fs/promises';
import { playwright, repo, session, stamp } from './lib.mjs';

/*
 * Captures of the four boards of the design study at 1440 pixels of width, whole and in parts: every fan, scene,
 * page and block that sits directly in the content of a board, on its own. They are taken from the artifact pages
 * of the study (`canvas/*.dc.html`) in Chromium, with the fonts of the study loaded from Google Fonts, so the run
 * needs the network once. If a page does not open or a font does not load, the record says so (AC-07).
 *
 *   node docs/sessions/19122026-WidgetSet/build/boards.mjs
 *
 * The pictures go to `boards/<board>-full.png` and `boards/<board>-<nn>-<name>.png`, the list to `boards/index.json`.
 */
const boards = [
  ['gallery', 'Main'],
  ['code', 'Code'],
  ['mark', 'Logo'],
  ['starter', 'Starter'],
];
const out = `${session}/boards`;
await mkdir(out, { recursive: true });
const browser = await playwright.chromium.launch();
const index = { ...(await stamp('boards')), width: 1440, boards: {} };
for (const [name, file] of boards) {
  const entry = (index.boards[name] = {
    source: `canvas/${file}.dc.html`,
    ok: false,
    pictures: [],
    notes: [],
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const failed = [];
  page.on('requestfailed', (r) => failed.push(r.url()));
  try {
    await page.goto(`file://${repo}/docs/sessions/19122026-WidgetSet/canvas/${file}.dc.html`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/${name}-full.png`, fullPage: true });
    entry.pictures.push(`${name}-full.png`);
    const parts = await page.evaluate(() => {
      const content = document.querySelector('x-dc > div > div');
      return [...(content?.children ?? [])]
        .map((el, i) => ({
          i,
          tag: el.tagName.toLowerCase(),
          cls: String(el.className || '').split(' ')[0],
          h: el.getBoundingClientRect().height,
          text: el.textContent.trim().split('\n')[0].slice(0, 30),
        }))
        .filter((p) => p.h > 150);
    });
    for (const [n, part] of parts.entries()) {
      const slug = (part.cls || part.tag || 'part').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      const picture = `${name}-${String(n + 1).padStart(2, '0')}-${slug}.png`;
      const locator = page.locator('x-dc > div > div > *').nth(part.i);
      await locator.screenshot({ path: `${out}/${picture}` });
      entry.pictures.push(picture);
      entry.notes.push(`${picture}: ${part.tag}.${part.cls} "${part.text}"`);
    }
    entry.ok = failed.length === 0;
    if (failed.length)
      entry.notes.push(
        `${failed.length} request failed: ${[...new Set(failed.map((u) => (u.startsWith('file:') ? u.slice(u.lastIndexOf('/') + 1) : new URL(u).host)))].join(', ')}; the pictures are partial (AC-07)`,
      );
  } catch (error) {
    entry.notes.push(`not captured: ${error.message}`);
  }
  await context.close();
}
await browser.close();
await writeFile(`${out}/index.json`, `${JSON.stringify(index, null, 2)}\n`);
console.log(
  JSON.stringify(
    Object.fromEntries(
      Object.entries(index.boards).map(([k, v]) => [
        k,
        `${v.ok ? 'ok' : 'FAILED'}, ${v.pictures.length} pictures`,
      ]),
    ),
    null,
    1,
  ),
);
