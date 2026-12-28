import { mkdir, rename, rm } from 'node:fs/promises';
import {
  args,
  base,
  eachEngine,
  installFixtures,
  PNG,
  ratio,
  serveBuilt,
  session,
  stamp,
  writeRecord,
} from './lib.mjs';
import { engineNames } from './lists.mjs';
import { buildDeckPage, fullPage } from './deckPage.mjs';

/*
 * The session page of the builder with all twenty-eight widgets (US6.1, AC-09): `DeckPage` of `ui/deckPage.ts`, the
 * real widgets and `deck.css`. Checks in the three engines: the twenty-eight slots at home, none touching; the six
 * tiles with nothing cut or covered; no animation on an orb and the grain inline; the sample text and the notice
 * button as parts of the page; no card bobs under the pointer or a press; the drag of `before-after` and the bars of
 * `audio-clip`; the grips at 3:1 against what is under them. Then, in Chromium, the captures and the recording (V08).
 * The presses and the keyboard are checked by `press.mjs --page full`, the two traces by
 * `deck.mjs --page full --only trace`.
 *
 *   node docs/sessions/19122026-WidgetSet/build/full.mjs [--engines chromium,firefox,webkit] [--no-captures]
 *
 * Run from the repository root, on Node 22. The record goes to `measure/full-set.json`.
 */
const options = args();
const only = typeof options.engines === 'string' ? options.engines.split(',') : engineNames;
const captureFolder = `${session}/captures/us6.1`;

const server = await serveBuilt(await buildDeckPage(), [
  { path: '/gallery.html', html: fullPage() },
]);
const url = (query = '') => `${server.origin}${base}/gallery.html${query}`;

/** The answer of GitHub Status that the fixture gives the gallery instance of `uptime-bar`. */
const incidents = JSON.stringify({
  page: { id: 'fixture' },
  incidents: [
    {
      name: 'Sample incident',
      impact: 'minor',
      created_at: '2026-12-10T10:00:00Z',
      resolved_at: '2026-12-10T12:00:00Z',
    },
  ],
});

/**
 * Opens the page with the fixtures of the services, waits for the faces and the entrance.
 *
 * @param {import('playwright').Browser} browser - The browser.
 * @param {{width?: number, height?: number, query?: string, context?: object}} [options] - The window and the query.
 * @returns {Promise<{ctx: object, page: object, errors: string[]}>} The page.
 */
const open = async (browser, { width = 1440, height = 900, query = '', context = {} } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height }, ...context });
  await installFixtures(ctx);
  await ctx.route('https://www.githubstatus.com/**', (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      contentType: 'application/json',
      body: incidents,
    }),
  );
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto(url(query));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(3600);
  return { ctx, page, errors };
};

/** The layout of the slots and the tiles as the browser draws them. */
const readLayout = () => {
  const slots = [...document.querySelectorAll('.deck-slot')];
  const boxes = slots.map((slot) => {
    const style = slot.style;
    const card = slot.querySelector('.deck-card, .deck-tile');
    // the home place and the drawn size of the card, without the tilt and the bob.
    return {
      tag: card.querySelector('[data-tag]').localName,
      l: parseFloat(style.getPropertyValue('--x')),
      t: parseFloat(style.getPropertyValue('--y')),
      w: card.offsetWidth,
      h: card.offsetHeight,
    };
  });
  const touching = [];
  boxes.forEach((a, i) =>
    boxes.slice(i + 1).forEach((b) => {
      const gap = Math.max(
        Math.max(a.l, b.l) - Math.min(a.l + a.w, b.l + b.w),
        Math.max(a.t, b.t) - Math.min(a.t + a.h, b.t + b.h),
      );
      if (gap <= 0) touching.push(`${a.tag} and ${b.tag} (${Math.round(gap)})`);
    }),
  );
  const tiles = [...document.querySelectorAll('.deck-tile')].map((tile) => {
    const host = tile.querySelector('[data-tag]');
    const label = tile.querySelector('.deck-tile-tag');
    const parts = [...tile.children].filter((node) => node !== label);
    // the boxes of the layout, not of the screen: a card is tilted, and its boxes on the screen overlap.
    const boxOf = (node) => ({
      l: node.offsetLeft,
      t: node.offsetTop,
      r: node.offsetLeft + node.offsetWidth,
      b: node.offsetTop + node.offsetHeight,
    });
    const outside = parts.filter((node) => {
      const box = boxOf(node);
      return (
        node.offsetWidth > 0 &&
        (box.l < -1 || box.r > tile.clientWidth + 1 || box.t < -1 || box.b > tile.clientHeight + 1)
      );
    });
    const covered = [label, ...parts].filter((node, at, all) =>
      all.slice(at + 1).some((other) => {
        const a = boxOf(node);
        const b = boxOf(other);
        return (
          node.offsetWidth > 0 &&
          other.offsetWidth > 0 &&
          a.l < b.r - 1 &&
          b.l < a.r - 1 &&
          a.t < b.b - 1 &&
          b.t < a.b - 1
        );
      }),
    );
    return {
      tag: host.localName,
      tile: { w: tile.offsetWidth, h: tile.offsetHeight },
      host: { w: host.offsetWidth, h: host.offsetHeight },
      outside: outside.map((node) => node.localName),
      covered: covered.map((node) => node.localName),
      scroll: { w: tile.scrollWidth - tile.clientWidth, h: tile.scrollHeight - tile.clientHeight },
      // what the widget draws beyond its own box would lie over the parts of the page on the tile.
      spills: host.scrollHeight - host.offsetHeight,
      label: label.offsetWidth > 0,
    };
  });
  // the orbs of the board are a background of the tile (`deck.css`): neither it nor its layers may move.
  const orbs = [...document.querySelectorAll('.deck-tile-liquid')].map(
    (tile) =>
      [null, '::before', '::after'].filter(
        (layer) => getComputedStyle(tile, layer).animationName !== 'none',
      ).length,
  );
  const grain = [...document.querySelectorAll('.deck-tile-editorial')].map((tile) => ({
    own: getComputedStyle(tile).backgroundImage.slice(0, 40),
    before: getComputedStyle(tile, '::before').backgroundImage.slice(0, 40),
    after: getComputedStyle(tile, '::after').backgroundImage.slice(0, 40),
    inside: tile.querySelector('[data-tag]').shadowRoot?.innerHTML.includes('data:image/svg+xml'),
  }));
  return {
    slots: boxes.length,
    touching,
    tiles,
    orbs,
    grain,
    article: Boolean(document.querySelector('.deck-tile #deck-article')),
    notify: Boolean(document.querySelector('.deck-tile .deck-notify')),
  };
};

/** The transform of the bobbing part of a slot, to see that it rests. */
const bobOf = (page, index) =>
  page.evaluate(
    (at) => getComputedStyle(document.querySelectorAll('.deck-bob')[at]).transform,
    index,
  );

/** Where a slot stands. */
const placeOf = (page, tag) =>
  page.evaluate((name) => {
    const slot = document.querySelector(name).closest('.deck-slot');
    return `${slot.style.getPropertyValue('--x')} ${slot.style.getPropertyValue('--y')}`;
  }, tag);

/** Brings a slot into the window by the focus of its grip. */
const bring = async (page, tag) => {
  await page.locator(`.deck-slot:has(${tag}) .deck-grip`).focus();
  await page.waitForTimeout(700);
  await page.evaluate(() => document.activeElement.blur());
};

/** Lets the pointer over every slot in view and reads whether its bob rests. */
const bobCheck = async (page, problems) => {
  const tags = await page.evaluate(() =>
    [...document.querySelectorAll('.deck-slot')].map(
      (slot) => slot.querySelector('[data-tag]').localName,
    ),
  );
  let checked = 0;
  for (const [index, tag] of tags.entries()) {
    await bring(page, tag);
    const box = await page
      .locator('.deck-slot')
      .nth(index)
      .locator('.deck-card, .deck-tile')
      .boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForTimeout(150);
    const first = await bobOf(page, index);
    await page.waitForTimeout(500);
    if ((await bobOf(page, index)) !== first) problems.push(`${tag}: bobs under the pointer`);
    // a press near the lower left corner lasts while the pointer goes out of the slot.
    await page.mouse.move(box.x + 8, box.y + box.height - 8);
    await page.mouse.down();
    await page.mouse.move(5, 5);
    const held = await bobOf(page, index);
    await page.waitForTimeout(500);
    if ((await bobOf(page, index)) !== held) problems.push(`${tag}: bobs while a press lasts`);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    checked += 1;
  }
  return checked;
};

/** The drag of `before-after` and the bars of `audio-clip`: the widget answers and its card stays. */
const drags = async (page, problems) => {
  const out = {};
  for (const [tag, surface, value] of [
    ['before-after', '.cmp', (root) => root.querySelector('input').value],
    ['audio-clip', '.wave', (root) => root.querySelector('input').value],
  ]) {
    await bring(page, tag);
    const box = await page.locator(`${tag} ${surface}`).boundingBox();
    const read = () =>
      page.evaluate(
        ([name, source]) =>
          new Function(`return (${source})`)()(document.querySelector(name).shadowRoot),
        [tag, String(value)],
      );
    const before = await placeOf(page, tag);
    await page.mouse.move(box.x + box.width * 0.2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(300);
    const after = await read();
    out[tag] = after;
    if (!(Number(after) > 0)) problems.push(`${tag}: the drag gave ${after}`);
    if ((await placeOf(page, tag)) !== before)
      problems.push(`${tag}: the card moved with the drag`);
  }
  return out;
};

/** The contrast of every grip with what is drawn under it. */
const grips = async (page, problems) => {
  const out = {};
  const count = await page.locator('.deck-grip').count();
  for (let index = 0; index < count; index += 1) {
    const grip = page.locator('.deck-grip').nth(index);
    await grip.focus();
    await page.waitForTimeout(700);
    await grip.evaluate((node) => node.blur());
    const info = await grip.evaluate((node) => {
      const style = getComputedStyle(node);
      return {
        tag: node.closest('.deck-slot').querySelector('[data-tag]').localName,
        color: style.color.match(/[\d.]+/g).map(Number),
        opacity:
          Number(style.opacity) * Number(getComputedStyle(node.querySelector('svg')).opacity),
      };
    });
    const box = await grip.boundingBox();
    const clip = { x: box.x, y: box.y, width: box.width, height: box.height };
    const drawn = PNG.sync.read(await page.screenshot({ clip }));
    // the dots alone are hidden: a plate under them is part of the ground.
    await grip.evaluate((node) => (node.querySelector('svg').style.visibility = 'hidden'));
    const shot = PNG.sync.read(await page.screenshot({ clip }));
    await grip.evaluate((node) => (node.querySelector('svg').style.visibility = ''));
    // what is under the dots: the pixels that the grip changes, against the colour of the dots laid over them.
    const ratios = [];
    for (let i = 0; i < shot.data.length; i += 4) {
      const ground = [shot.data[i], shot.data[i + 1], shot.data[i + 2]];
      if (ground.every((value, c) => Math.abs(value - drawn.data[i + c]) < 8)) continue;
      ratios.push(
        ratio(
          [0, 1, 2].map((c) => info.color[c] * info.opacity + ground[c] * (1 - info.opacity)),
          ground,
        ),
      );
    }
    ratios.sort((a, b) => a - b);
    if (!ratios.length) ratios.push(1);
    // the 20th percentile, as `contrast.mjs` reads it: the brackets that a board draws in the corner are not ground.
    const worst = Math.round(ratios[Math.floor(ratios.length * 0.2)] * 100) / 100;
    out[info.tag] = worst;
    if (worst < 3) problems.push(`${info.tag}: the grip is at ${worst}:1`);
  }
  return out;
};

/** The captures and the recording for the owner (V08). */
const capture = async (browser) => {
  await mkdir(captureFolder, { recursive: true });
  const shot = async (name, opts, act) => {
    const { ctx, page } = await open(browser, opts);
    await act?.(page);
    await page.screenshot({ path: `${captureFolder}/${name}.png` });
    await ctx.close();
  };
  await shot('stage-1440', {});
  await shot('stage-ru-1440', { query: '?lang=ru' });
  await shot('stage-zoom-40-1440', {}, async (page) => {
    for (let i = 0; i < 6; i++) await page.locator('.deck-out').click();
    await page.waitForTimeout(600);
  });
  for (const [name, tag] of [
    ['tile-ask-dock', 'ask-dock'],
    ['tile-scroll-badge', 'scroll-badge'],
  ])
    await shot(name, {}, (page) => bring(page, tag));
  {
    const { ctx, page } = await open(browser, { width: 390, height: 844 });
    await page.screenshot({ path: `${captureFolder}/column-390.png` });
    // a card of the column rises when it comes near the window: the page is scrolled through before the capture.
    const end = await page.evaluate(
      () => document.querySelector('.deck-under').getBoundingClientRect().top + window.scrollY,
    );
    for (let y = 0; y < end; y += 500) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
      await page.waitForTimeout(150);
    }
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.screenshot({
      path: `${captureFolder}/column-390-full.png`,
      fullPage: true,
      clip: { x: 0, y: 0, width: 390, height: Math.ceil(end) },
      scale: 'css',
    });
    await ctx.close();
  }
  const dir = `${captureFolder}/video`;
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir, size: { width: 1440, height: 900 } },
  });
  await installFixtures(ctx);
  const page = await ctx.newPage();
  await page.goto(url());
  await page.waitForTimeout(13500);
  const video = page.video();
  await ctx.close();
  await rename(await video.path(), `${captureFolder}/stage-entrance-and-bob.webm`);
  await rm(dir, { recursive: true, force: true });
};

try {
  const engines = await eachEngine(async (name, browser) => {
    const problems = [];
    const { ctx, page, errors } = await open(browser);
    const layout = await page.evaluate(readLayout);
    if (layout.slots !== 28) problems.push(`${layout.slots} slots`);
    layout.touching.forEach((pair) => problems.push(`touching at home: ${pair}`));
    layout.tiles.forEach((tile) => {
      if (tile.spills > 1) problems.push(`${tile.tag}: draws ${tile.spills}px past its box`);
      if (tile.outside.length) problems.push(`${tile.tag}: cut by its tile: ${tile.outside}`);
      if (tile.covered.length) problems.push(`${tile.tag}: covered: ${tile.covered}`);
    });
    if (layout.orbs.some((count) => count > 0)) problems.push('an orb animates');
    if (!layout.article) problems.push('no sample text behind reader-controls');
    if (!layout.notify) problems.push('no notice button on toast-stack');
    // a notice that the button adds must not take the room of the button.
    await bring(page, 'toast-stack');
    await page.locator('.deck-notify').evaluate((node) => node.click());
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => {
      const host = document.querySelector('toast-stack');
      return host.scrollHeight - host.offsetHeight;
    });
    if (after > 1) problems.push(`toast-stack: draws ${after}px past its box after a new notice`);
    const bob = await bobCheck(page, problems);
    const drag = await drags(page, problems);
    errors.forEach((error) => problems.push(`pageerror: ${error}`));
    await ctx.close();
    const still = await open(browser, { context: { reducedMotion: 'reduce' } });
    const grip = await grips(still.page, problems);
    await still.ctx.close();
    if (name === 'chromium' && !options['no-captures']) await capture(browser);
    return { layout, bobChecked: bob, drag, grip, problems };
  }, only);
  const problems = Object.entries(engines).flatMap(([engine, result]) =>
    result.problems.map((text) => `${engine} / ${text}`),
  );
  console.log(`full: ${problems.length} problems`);
  problems.slice(0, 80).forEach((text) => console.log(`  ${text}`));
  console.log(
    await writeRecord('full-set', {
      ...(await stamp('full')),
      status: 'measured',
      story: 'US6.1',
      engines,
      problems,
    }),
  );
  process.exitCode = problems.length ? 1 : 0;
} finally {
  server.close();
}
