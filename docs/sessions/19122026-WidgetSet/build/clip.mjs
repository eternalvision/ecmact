import { readFile, writeFile } from 'node:fs/promises';
import {
  args,
  base,
  eachEngine,
  emptyArc,
  installFixtures,
  serve,
  serveSession,
  serveSite,
  sessionPage,
  stamp,
  writeRecord,
} from './lib.mjs';
import {
  builtSetTags,
  cardWidths,
  hostPages,
  longValues,
  setAttributes,
  textAttributes,
  todayTags,
} from './lists.mjs';
import { findClipped, findOverlaps } from './pageTools.mjs';

/*
 * Clipped text: every text node of every widget against the clipping ancestors of its box, at the widths it is
 * given, with the long values it is given and with raised text spacing (WCAG 1.4.12). A text is reported when a
 * clipping ancestor cuts its box, or an ellipsis or a line clamp cuts it.
 *
 * A glyph may also leave a box that holds its text (a descender in a tight line, an italic that leans out), which no
 * rectangle of the page shows. So in the plain case of the set every box of a widget that hides its overflow and does
 * not shorten its text is drawn twice, as it is and with the overflow shown: the two pictures must be the same. A
 * cut by the edge of the card itself, or in a box that shortens its text, is not seen by this.
 *
 *   node docs/sessions/19122026-WidgetSet/build/clip.mjs [--target session|site|planted|set] [--widths 240,300,360] [--engines chromium]
 *   [--tags ask-dock]
 *
 * `session` builds the widgets of today from their source, `set` those of the new set (once a story has written
 * them), `planted` reads `fixtures/planted.html`, which holds a text cut by its box (AC-04). The record goes to
 * `measure/clip-<target>.json`.
 */
const options = args();
const target = options.target ?? 'session';
const widths =
  typeof options.widths === 'string' ? options.widths.split(',').map(Number) : cardWidths;
const only = typeof options.engines === 'string' ? options.engines.split(',') : undefined;
// `--tags ask-dock` checks only these widgets of the set, with their own record; the states that need others are left.
const chosen = typeof options.tags === 'string' ? options.tags.split(',') : undefined;

/** The raised spacing of WCAG 1.4.12. */
const spacing =
  '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}';

/**
 * Finds which text attributes a widget observes.
 *
 * @param {import('playwright').Page} page - A page with the widget defined.
 * @param {string} tag - The tag.
 * @returns {Promise<string[]>} The attributes of the list of text attributes that it observes.
 */
const observed = (page, tag) =>
  page.evaluate(
    ([name, list]) =>
      (window.customElements.get(name)?.observedAttributes ?? []).filter(
        (a) => list.includes(a) || /-(text|label|name)$/.test(a),
      ),
    [tag, textAttributes],
  );

/** How many changed pixels are still the noise of smoothing: two drawings of one text differ by a shade here and there. */
const fewPixels = 4;

/**
 * Counts the pixels of two pictures of one size that differ by more than a shade. Runs in a page.
 *
 * @param {string[]} pictures - The two pictures, as base64 PNG.
 * @returns {Promise<number>} The count.
 */
const changedPixels = async (pictures) => {
  const [first, second] = await Promise.all(
    pictures.map(async (picture) => {
      const image = new Image();
      image.src = `data:image/png;base64,${picture}`;
      await image.decode();
      const context = new window.OffscreenCanvas(image.width, image.height).getContext('2d');
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height).data;
    }),
  );
  let changed = 0;
  for (let at = 0; at < first.length; at += 4)
    if ([0, 1, 2].some((c) => Math.abs(first[at + c] - second[at + c]) > 24)) changed += 1;
  return changed;
};

/**
 * Finds the glyphs that a box of a widget cuts, by drawing the box with and without its overflow hidden.
 *
 * @param {import('playwright').Page} page - A page with the widgets drawn.
 * @param {string[]} tags - The widgets.
 * @returns {Promise<{ tag: string, text: string, by: string }[]>} The boxes whose picture changes.
 */
const findCutGlyphs = async (page, tags) => {
  const found = [];
  const judge = await page.context().newPage();
  for (const tag of tags) {
    const boxes = await page.locator(`${tag} *`).elementHandles();
    for (const box of boxes) {
      const info = await box.evaluate((el) => {
        const s = getComputedStyle(el);
        const size = parseFloat(s.fontSize);
        const hides = [s.overflowX, s.overflowY].some((v) => v === 'hidden' || v === 'clip');
        const shortened =
          el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + size * 0.6;
        const text = el.textContent.trim();
        const r = el.getBoundingClientRect();
        // only a box with text of its own: an overflow that rounds a bar of a button is not a glyph.
        const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (!hides || shortened || !own || el.classList.contains('card') || r.width <= 2)
          return undefined;
        el.scrollIntoView({ block: 'center' });
        return { text: text.slice(0, 40), by: `${el.localName}.${el.classList[0] ?? ''}` };
      });
      if (!info) continue;
      // a turned box is drawn flat: the edge of a turned clip is smoothed differently and reads as a cut glyph.
      await box.evaluate((el) => el.style.setProperty('transform', 'none', 'important'));
      const r = await box.boundingBox();
      // a node that a new render replaced between the two looks has no box left to draw.
      if (!r) continue;
      const clip = { x: r.x - 6, y: r.y - 6, width: r.width + 12, height: r.height + 12 };
      /** Draws the box as it is and with its overflow shown, and counts the changed pixels. */
      const draw = async () => {
        const cut = await page.screenshot({ clip });
        await box.evaluate((el) => el.style.setProperty('overflow', 'visible', 'important'));
        const whole = await page.screenshot({ clip });
        await box.evaluate((el) => el.style.removeProperty('overflow'));
        const pixels = await judge.evaluate(changedPixels, [
          cut.toString('base64'),
          whole.toString('base64'),
        ]);
        return { cut, whole, pixels };
      };
      let drawn = await draw();
      // a countdown may tick between the two drawings: a difference counts only when it is there a second time.
      if (drawn.pixels > fewPixels) drawn = await draw();
      const { cut, whole, pixels } = drawn;
      await box.evaluate((el) => el.style.removeProperty('transform'));
      if (pixels > fewPixels) {
        found.push({ tag, pixels, ...info });
        // CLIP_SHOTS=<folder> keeps both drawings, to be looked at enlarged.
        if (process.env.CLIP_SHOTS) {
          const name = `${process.env.CLIP_SHOTS}/${tag}-${page.context().browser().browserType().name()}-${Math.round(r.width)}`;
          await writeFile(`${name}-cut.png`, cut);
          await writeFile(`${name}-whole.png`, whole);
        }
      }
    }
  }
  await judge.close();
  return found;
};

/** The widest arc of the ring of `scroll-badge` that may hold no letter, in degrees. */
const widestGap = 60;

/** The default words on the ring, which the board cuts. */
const defaultRing = 'SCROLL TO EXPLORE · SCROLL TO EXPLORE ·';

/**
 * The words of `scroll-badge` run on a path, and an engine gives such a text a box that is not the box of its glyphs
 * (Firefox far wider than the ring). So the ring is judged by its pixels: the badge drawn as it is and with the
 * overflow of its drawing shown must be the same (US5.1).
 *
 * @param {import('playwright').Page} page - A page with the badge drawn.
 * @returns {Promise<{ tag: string, text: string, by: string, pixels: number }[]>} The cut, or nothing.
 */
const findCutRing = async (page, gapsAllowed) => {
  const host = page.locator('scroll-badge');
  await host.scrollIntoViewIfNeeded();
  const r = await host.boundingBox();
  const clip = { x: r.x - 8, y: r.y - 8, width: r.width + 16, height: r.height + 16 };
  const cut = await page.screenshot({ clip });
  const show = (overflow) =>
    page.evaluate((value) => {
      const root = document.querySelector('scroll-badge').shadowRoot;
      root.querySelector('svg').style.overflow = value;
    }, overflow);
  await show('visible');
  const whole = await page.screenshot({ clip });
  await show('');
  const judge = await page.context().newPage();
  const differ = (one, other) =>
    judge.evaluate(changedPixels, [one.toString('base64'), other.toString('base64')]);
  const pixels = await differ(cut, whole);
  const found =
    pixels > fewPixels ? [{ tag: 'scroll-badge', text: 'ring', by: 'svg', pixels }] : [];
  // words on every side of the ring; the raised spacing of WCAG is tighter than the board's, which leaves the default
  // words short of the end of the circle with nothing lost, so it is not asked there; nor of joined characters, whose
  // ring is left part empty rather than cut.
  const arc = await emptyArc(page);
  if (!gapsAllowed && arc > widestGap)
    found.push({ tag: 'scroll-badge', text: 'ring', by: 'empty arc', arc });
  // other words than the default are written whole, so their last mark is drawn: without it the picture changes.
  const content = await page.evaluate(() => {
    const ring = document.querySelector('scroll-badge').shadowRoot.querySelector('textPath');
    return ring.textContent;
  });
  if (content !== defaultRing) {
    const write = (value) =>
      page.evaluate((v) => {
        document.querySelector('scroll-badge').shadowRoot.querySelector('textPath').textContent = v;
      }, value);
    await write(content.replace(/\S(\s*)$/u, '$1'));
    const without = await page.screenshot({ clip });
    await write(content);
    if ((await differ(cut, without)) === 0)
      found.push({ tag: 'scroll-badge', text: 'ring', by: 'last mark not drawn' });
  }
  await judge.close();
  return found;
};

const run = async (origin, paths, tags) => {
  return async (_name, browser) => {
    const out = { cases: {}, left: [] };
    for (const path of paths) {
      for (const width of widths) {
        for (const variant of [
          'plain',
          'long word',
          'long sentence',
          'right to left',
          'raised spacing',
          // words of joined characters, which an engine spaces on a path otherwise than in a plain text (US5.1).
          ...(tags.includes('scroll-badge') ? ['Hindi', 'Thai'] : []),
          ...(chosen?.includes('ask-dock')
            ? [
                'open results',
                'open results raised spacing',
                'open scopes',
                'open scopes raised spacing',
              ]
            : []),
          ...(target === 'set' && !chosen
            ? [
                'failed',
                'failed raised spacing',
                'after retry',
                'after retry raised spacing',
                'after yearly',
                'after yearly raised spacing',
                'after refused',
                'after refused raised spacing',
                'after clip',
                'after clip raised spacing',
                'after lost clip',
                'after lost clip raised spacing',
              ]
            : []),
        ]) {
          const context = await browser.newContext({
            viewport: { width: width + 80, height: 900 },
            reducedMotion: 'reduce',
            // at two device pixels to one a cut of a single CSS pixel is many pixels, over the noise of smoothing.
            deviceScaleFactor: 2,
          });
          // the failed variants answer both services with a 429, so that the retry and its line are drawn (L04, L06).
          const log = await installFixtures(
            context,
            variant.startsWith('failed')
              ? { status: { 'api.github.com': 429, 'api.frankfurter.dev': 429 } }
              : {},
          );
          const page = await context.newPage();
          await page.goto(`${origin}${base}${path}${path.includes('?') ? '&' : '?'}w=${width}`);
          await page.evaluate(() => document.fonts.ready);
          if (tags.length) {
            for (const tag of tags) {
              const attrs = await observed(page, tag);
              const value = {
                'long word': longValues.word,
                'long sentence': longValues.sentence,
                'right to left': longValues.rtl,
                Hindi: 'नीचे स्क्रॉल करें',
                Thai: 'เลื่อนลงเพื่อสำรวจ',
              }[variant];
              if (value)
                for (const a of attrs)
                  await page.evaluate(
                    ([t, k, v]) => document.querySelector(t).setAttribute(k, v),
                    [tag, a, value],
                  );
            }
          }
          if (variant === 'right to left')
            await page.evaluate(() => {
              document.documentElement.dir = 'rtl';
            });
          if (variant.endsWith('raised spacing')) {
            await page.addStyleTag({ content: spacing });
            // the shadow of every widget of the set takes the spacing too: a rule of the page does not reach it.
            if (target === 'set')
              await page.evaluate(
                ([css, list]) => {
                  for (const tag of list) {
                    const style = document.createElement('style');
                    style.textContent = css;
                    document.querySelector(tag).shadowRoot.append(style);
                  }
                },
                [spacing, tags],
              );
          }
          await page.waitForTimeout(700);
          if (variant.startsWith('failed')) {
            // bring the two services near the window so that they ask, fail and draw the retry; the run stops if
            // a card has no retry, so a variant that does not reach the failed state cannot pass.
            for (const tag of ['repo-pulse', 'local-price']) {
              await page.evaluate((t) => document.querySelector(t).scrollIntoView(), tag);
              await page.waitForTimeout(500);
              const failed = await page.evaluate(
                (t) => !!document.querySelector(t).shadowRoot.querySelector('.again .c-btn'),
                tag,
              );
              if (!failed)
                throw new Error(`${tag} did not reach the failed state (${variant}, ${width}px)`);
            }
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.waitForTimeout(300);
          }
          if (variant.startsWith('after retry')) {
            // an interaction, not only the card at rest: `uptime-bar` is given an address that is refused, the retry
            // button is pressed (the chart takes the focus), and the card is measured in that state (D223).
            await page.evaluate(() =>
              document
                .querySelector('uptime-bar')
                .setAttribute('src', 'http://status.example/a.json'),
            );
            await page.waitForTimeout(500);
            await page.evaluate(() => document.querySelector('uptime-bar').scrollIntoView());
            await page.waitForTimeout(500);
            const retry = page.locator('uptime-bar .again .c-btn');
            if ((await retry.count()) === 0)
              throw new Error(
                `uptime-bar has no retry after a refused address (${variant}, ${width}px)`,
              );
            await retry.click();
            await page.waitForTimeout(500);
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.waitForTimeout(300);
          }
          if (variant.startsWith('after yearly')) {
            // the toggle of `price-toggle` pressed: the card with its other plan, price and note (US2.3).
            // the event is sent to the segment itself: the story that stays at the top of the page may lie over it.
            await page.locator('price-toggle .c-seg button').nth(1).dispatchEvent('click');
            await page.waitForTimeout(100);
            const chosen = await page.evaluate(() =>
              document
                .querySelector('price-toggle')
                .shadowRoot.querySelectorAll('.c-seg button')[1]
                .getAttribute('aria-checked'),
            );
            if (chosen !== 'true')
              throw new Error(`price-toggle did not choose yearly (${variant}, ${width}px)`);
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.waitForTimeout(300);
          }
          if (variant.startsWith('after refused')) {
            // `waitlist-card` is sent a bad address: the card with its reason under the field (D232).
            await page.locator('waitlist-card input').fill('bad');
            await page.locator('waitlist-card .cta .c-btn').dispatchEvent('click');
            await page.waitForTimeout(100);
            const refused = await page.evaluate(() =>
              document
                .querySelector('waitlist-card')
                .shadowRoot.querySelector('input')
                .getAttribute('aria-invalid'),
            );
            if (refused !== 'true')
              throw new Error(`waitlist-card did not refuse (${variant}, ${width}px)`);
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.waitForTimeout(300);
          }
          if (variant.startsWith('after clip') || variant.startsWith('after lost clip')) {
            // `audio-clip` after a press: the length of a clip that was read, or the line of one that cannot be (US2.7).
            const lost = variant.startsWith('after lost');
            if (lost)
              await page.evaluate(() =>
                document.querySelector('audio-clip').setAttribute('src', '/ecmact/audio/none.mp3'),
              );
            await page.locator('audio-clip .play').dispatchEvent('click');
            const wanted = lost ? 'clip unavailable' : '0:02 clip';
            await page.waitForFunction(
              (text) =>
                document.querySelector('audio-clip').shadowRoot.querySelector('.length')
                  .textContent === text,
              wanted,
              { timeout: 8000 },
            );
            await page.evaluate(() => window.scrollTo(0, 0));
            await page.waitForTimeout(300);
          }
          if (variant.startsWith('open ')) {
            // the list of the results, or of the scopes, of `ask-dock` open (US4.2).
            if (variant.startsWith('open results')) {
              await page.locator('ask-dock .c-combo input').fill('p');
            } else await page.locator('ask-dock .c-pick > button').click();
            await page.waitForTimeout(300);
            const open = await page.evaluate(
              () =>
                [
                  ...document.querySelector('ask-dock').shadowRoot.querySelectorAll('.c-list'),
                ].filter((list) => !list.hidden && list.querySelector('[role=option]')).length,
            );
            if (open !== 1) throw new Error(`no list is open (${variant}, ${width}px)`);
          }
          if (target === 'set' && !chosen && variant === 'plain') {
            out.cases[`${width}px cut glyphs`] = await findCutGlyphs(page, tags);
            // the sample of a widget has other letters and a looser layout than the long values of the set.
            const sample = await context.newPage();
            await sample.goto(`${origin}${base}/defaults.html?w=${width}`);
            await sample.evaluate(() => document.fonts.ready);
            await sample.waitForTimeout(700);
            out.cases[`${width}px cut glyphs of the sample`] = await findCutGlyphs(sample, tags);
            await sample.locator('price-toggle .c-seg button').nth(1).dispatchEvent('click');
            await sample.waitForTimeout(100);
            out.cases[`${width}px cut glyphs after yearly`] = await findCutGlyphs(sample, [
              'price-toggle',
            ]);
            await sample.locator('waitlist-card input').fill('bad');
            await sample.locator('waitlist-card .cta .c-btn').dispatchEvent('click');
            await sample.waitForTimeout(100);
            out.cases[`${width}px cut glyphs after refused`] = await findCutGlyphs(sample, [
              'waitlist-card',
            ]);
            await sample.close();
            await page.evaluate(() => window.scrollTo(0, 0));
          }
          // the set page holds a long story that the read meter follows: measured at its start, middle and end.
          for (const place of target === 'set' && !chosen
            ? ['start', 'middle', 'end']
            : ['start']) {
            if (place !== 'start') {
              await page.evaluate((p) => {
                const room = document.documentElement.scrollHeight - innerHeight;
                window.scrollTo(0, p === 'end' ? room : room / 2);
              }, place);
              await page.waitForTimeout(300);
            }
            out.cases[
              `${paths.length > 1 ? path + ' ' : ''}${width}px ${variant}${place === 'start' ? '' : ' ' + place}`
            ] = [
              ...(await page.evaluate(`(${findClipped.toString()})()`)).filter(
                (found) => !found.element.startsWith('textPath'),
              ),
              ...(tags.includes('scroll-badge')
                ? await findCutRing(
                    page,
                    variant.endsWith('raised spacing') || ['Hindi', 'Thai'].includes(variant),
                  )
                : []),
              // every card of the set is checked for overlap, not only those of the last story (US2.3).
              ...(await page.evaluate(`(${findOverlaps.toString()})()`)),
            ];
          }
          out.left = [
            ...new Set([
              ...out.left,
              ...log.requests.filter((r) => !r.local && r.outcome === 'refused').map((r) => r.url),
            ]),
          ];
          await context.close();
        }
      }
    }
    return out;
  };
};

// CLIP_ATTRIBUTES='{"poll-card":{"voted":"0"}}' opens a state that the lists do not: the result of a poll.
const overrides = JSON.parse(process.env.CLIP_ATTRIBUTES ?? '{}');
let server;
let path;
let tags = [];
if (target === 'planted') {
  const html = await readFile(new URL('./fixtures/planted.html', import.meta.url), 'utf8');
  server = await serve({ memory: { [`${base}/planted.html`]: html }, folders: [] });
  path = ['/planted.html'];
} else if (target === 'site') {
  server = await serveSite();
  path = ['/widgets', ...hostPages.map((id) => `/hosts/${id}.html`)];
} else {
  tags = target === 'set' ? (chosen ?? builtSetTags) : todayTags;
  server = await serveSession(tags, [
    {
      path: '/defaults.html',
      html: sessionPage(
        tags.map((tag) => ({ tag })),
        { width: 0 },
      )
        .replace('width:0px', 'width:var(--w,360px)')
        .replace(
          '<body>',
          '<body><script>document.documentElement.style.setProperty("--w", new URLSearchParams(location.search).get("w") + "px")</script>',
        ),
    },
    {
      path: '/session.html',
      html: sessionPage(
        tags.map((tag) => ({ tag, attributes: { ...setAttributes[tag], ...overrides[tag] } })),
        { width: 0 },
      )
        .replace('width:0px', 'width:var(--w,360px)')
        // the list of the results opens above the dock: the page leaves it room.
        .replace('</style>', chosen ? 'body{padding-top:420px}</style>' : '</style>')
        .replace(
          '<script src',
          `<div id="story" style="min-height:3000px;padding:24px">${'The story that the read meter follows. '.repeat(300)}</div><script src`,
        )
        .replace('</style>', '.row[data-tag="read-meter"]{position:sticky;top:0;z-index:1}</style>')
        .replace(
          '<body>',
          '<body><script>document.documentElement.style.setProperty("--w", new URLSearchParams(location.search).get("w") + "px")</script>',
        ),
    },
  ]);
  path = ['/session.html'];
}
try {
  const engines = await eachEngine(await run(server.origin, path, tags), only);
  const record = {
    ...(await stamp('clip')),
    target,
    widths,
    ...(chosen ? { tags: chosen, variants: Object.keys(Object.values(engines)[0].cases) } : {}),
    ...(chosen
      ? {}
      : {
          variants: [
            'plain',
            'long word',
            'long sentence',
            'right to left',
            'raised spacing',
            'failed',
            'failed raised spacing',
            'after retry',
            'after retry raised spacing',
            'after yearly',
            'after yearly raised spacing',
          ],
        }),
    engines,
  };
  console.log(await writeRecord(`clip-${target}${chosen ? '-' + chosen.join('-') : ''}`, record));
  for (const [name, byCase] of Object.entries(engines)) {
    const total = Object.values(byCase.cases).reduce((n, list) => n + list.length, 0);
    console.log(
      name,
      `${total} cut texts in ${Object.keys(byCase.cases).length} cases`,
      byCase.left.length ? `LEFT: ${byCase.left}` : '',
    );
    // a found cut, or a widget that the run could not open, fails the run.
    if (total > 0 || byCase.left.length > 0) process.exitCode = 1;
  }
} finally {
  server.close();
}
