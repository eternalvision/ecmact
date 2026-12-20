import { mkdir } from 'node:fs/promises';
import { args, base, eachEngine, serveBuilt, session, stamp, writeRecord } from './lib.mjs';
import { buildDeck, deckPage, sixTags, withControl } from './deckPage.mjs';
import { engineNames } from './lists.mjs';

/*
 * The deck pages (US1.1): a fan of six and a fan of five, on the real stylesheets and the real shell of a card,
 * at the widths of G03 in the three engines. It measures the box of every card against the stage and against its
 * neighbours (AC-02), the overlap and its two thresholds, the Tab walk with the lifted slot and the focus mark
 * (AC-01), the sideways scroll of the page and of the row (AC-05), the targets of the name links (AC-06), a card
 * that a neighbour covers (AC-06), reduced motion (M03), the box of an element that is not defined (AC-07) and the
 * stage in both themes (G08). Captures of the first fan go to `captures/us1.1/` for the owner.
 *
 *   node docs/sessions/19122026-WidgetSet/build/deck.mjs [--engines chromium,firefox,webkit] [--no-captures]
 *
 * Run from the repository root, on Node 22. The record goes to `measure/deck.json`.
 */
const options = args();
const only = typeof options.engines === 'string' ? options.engines.split(',') : engineNames;
const widths = [2560, 1440, 1400, 1399, 1280, 1024, 1000, 999, 820, 760, 640, 360, 320];
const heightFor = 900;
const captureFolder = `${session}/captures/us1.1`;

/** The query of a fan of `n` cards. */
const query = (n, extra = '') => `?tags=${sixTags.slice(0, n).join(',')}${extra}`;

/** Measures a loaded fan: the boxes of the cards and of the slots, the overflow of the page and of the row. */
const measure = () => {
  const stage = document.querySelector('.deck-stage').getBoundingClientRect();
  const fan = document.querySelector('.deck-fan');
  const slots = [...document.querySelectorAll('.deck-slot')];
  const cards = slots.map((slot) => slot.querySelector('.deck-card'));
  const tilt = (el) => {
    const m = new window.DOMMatrix(getComputedStyle(el).transform);
    return (Math.atan2(m.b, m.a) * 180) / Math.PI;
  };
  const boxes = cards.map((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, tilt: tilt(el) };
  });
  const slotBoxes = slots.map((el) => el.getBoundingClientRect());
  const row = getComputedStyle(fan).overflowX === 'auto';
  // The share of each card that shows: samples on the line through its centre, along the chord of the tilted card,
  // that hit this slot and not a neighbour.
  const shown = cards.map((el, index) => {
    const r = el.getBoundingClientRect();
    const half = 130 / Math.cos((boxes[index].tilt * Math.PI) / 180);
    const cx = (r.left + r.right) / 2;
    const cy = (r.top + r.bottom) / 2;
    let own = 0;
    let all = 0;
    for (let x = cx - half + 1; x < cx + half - 1; x += 2) {
      all++;
      if (document.elementFromPoint(x, cy)?.closest('.deck-slot') === slots[index]) own++;
    }
    return own / all;
  });
  return {
    stage: { left: stage.left, right: stage.right },
    row,
    boxes,
    slotLefts: slotBoxes.map((b) => b.left),
    overlap: slotBoxes.length > 1 ? 260 - (slotBoxes[1].left - slotBoxes[0].left) : null,
    shown,
    page: { scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth },
    fan: { scrollWidth: fan.scrollWidth, clientWidth: fan.clientWidth },
  };
};

/** Judges a measurement against the rule of G03; returns the problems. */
const judge = (m, n, width) => {
  const problems = [];
  const { stage, boxes, shown } = m;
  if (m.page.scrollWidth > m.page.innerWidth)
    problems.push(`the page scrolls sideways: ${m.page.scrollWidth} > ${m.page.innerWidth}`);
  if (width >= 1000 && m.row) problems.push('a row at 1000 pixels or more');
  if (width < 1000 && !m.row) problems.push('a fan under 1000 pixels');
  if (!m.row) {
    boxes.forEach((b, i) => {
      if (b.left < stage.left - 0.5)
        problems.push(`card ${i + 1} cut on the left by ${(stage.left - b.left).toFixed(1)}`);
      if (b.right > stage.right + 0.5)
        problems.push(`card ${i + 1} cut on the right by ${(b.right - stage.right).toFixed(1)}`);
      if (shown[i] < 0.5)
        problems.push(`card ${i + 1} shows ${(shown[i] * 100).toFixed(0)}% of its width`);
    });
    // Symmetry: the margin of card i on the left is the margin of card n-1-i on the right.
    boxes.forEach((b, i) => {
      const mirror = boxes[n - 1 - i];
      const a = b.left - stage.left;
      const c = stage.right - mirror.right;
      if (Math.abs(a - c) > 1)
        problems.push(
          `the fan of ${n} is not symmetric at card ${i + 1}: ${a.toFixed(1)} against ${c.toFixed(1)}`,
        );
    });
    if (width >= 1400 && Math.abs(m.overlap - 48) > 0.5)
      problems.push(`overlap ${m.overlap} at ${width}, not 48`);
    if (m.overlap > 130.5) problems.push(`overlap ${m.overlap} passes half a card`);
    if (m.overlap < 47.5) problems.push(`overlap ${m.overlap} under 48`);
  } else {
    if (m.fan.scrollWidth <= m.fan.clientWidth) problems.push('the row does not scroll');
    if (boxes.some((b) => Math.abs(b.tilt) > 0.01)) problems.push('a card is tilted in the row');
  }
  return problems;
};

/** Runs the Tab walk and reports each stop: what has the focus, whether its slot is lifted, whether a mark shows. */
const tabWalk = async (page, n, key = 'Tab') => {
  const stops = [];
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press(key);
  for (let guard = 0; guard < 40; guard++) {
    await page.waitForTimeout(380);
    const stop = await page.evaluate(() => {
      let el = document.activeElement;
      while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
      if (!el || el === document.body) return null;
      const slot =
        el.getRootNode() instanceof window.ShadowRoot
          ? el.getRootNode().host.closest('.deck-slot')
          : el.closest('.deck-slot');
      if (el.classList?.contains('deck-fan')) {
        const o = getComputedStyle(el);
        return {
          scroller: true,
          mark: o.outlineStyle !== 'none' && parseFloat(o.outlineWidth) >= 2,
        };
      }
      if (!slot) return { outside: true };
      const card = slot.querySelector('.deck-card');
      const widget = card.firstElementChild;
      const m = new window.DOMMatrix(getComputedStyle(card).transform).multiply(
        new window.DOMMatrix(getComputedStyle(widget).transform),
      );
      const fanBox = slot.closest('.deck-fan').getBoundingClientRect();
      const cardBox = widget.getBoundingClientRect();
      const css = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      const stage = document.querySelector('.deck-stage').getBoundingClientRect();
      return {
        kind: el.localName,
        text: el.textContent.trim().slice(0, 24),
        index: [...document.querySelectorAll('.deck-slot')].indexOf(slot),
        upright: Math.abs(Math.atan2(m.b, m.a)) < 1e-6,
        lifted: m.f < 0,
        z: getComputedStyle(slot).zIndex,
        mark: css.outlineStyle !== 'none' && parseFloat(css.outlineWidth) >= 2,
        inView: rect.left >= stage.left - 1 && rect.right <= stage.right + 1,
        slotInRow:
          getComputedStyle(slot.closest('.deck-fan')).overflowX !== 'auto' ||
          (cardBox.left >= fanBox.left - 1 && cardBox.right <= fanBox.right + 1),
        rect: [Math.round(rect.left), Math.round(rect.right), Math.round(stage.right)],
      };
    });
    if (!stop || stop.outside) break;
    if (!stop.scroller) stops.push(stop);
    else if (!stop.mark)
      stops.push({
        kind: 'scroller',
        mark: false,
        lifted: true,
        upright: true,
        z: '1',
        inView: true,
        slotInRow: true,
      });
    await page.keyboard.press(key);
  }
  return stops;
};

/** Judges a Tab walk: the controls of a card, then its name link, in the order of the page; the card is no stop. */
const judgeWalk = (stops, n) => {
  const problems = [];
  const expected = [];
  sixTags.slice(0, n).forEach((tag) => {
    if (withControl.includes(tag)) expected.push('button');
    expected.push('a');
  });
  if (stops.map((s) => s.kind).join() !== expected.join())
    problems.push(`stops ${stops.map((s) => s.kind).join(' ')} instead of ${expected.join(' ')}`);
  stops.forEach((s, i) => {
    if (!s.lifted || !s.upright) problems.push(`stop ${i + 1} (${s.kind}) is not lifted upright`);
    if (s.z !== '1') problems.push(`stop ${i + 1} is not above its neighbours (z-index ${s.z})`);
    if (!s.mark) problems.push(`stop ${i + 1} (${s.kind}) shows no focus mark`);
    if (!s.slotInRow) problems.push(`stop ${i + 1} (${s.kind}) leaves its card out of the row`);
    if (!s.inView)
      problems.push(`stop ${i + 1} (${s.kind}) is out of the stage: ${JSON.stringify(s.rect)}`);
  });
  return problems;
};

const run = async (server) => async (engine, browser) => {
  // WebKit on macOS leaves links out of Tab, as Safari does by default; Option and Tab walks through them.
  const key = engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  const out = {
    widths: {},
    walks: {},
    motion: {},
    targets: {},
    covered: {},
    undefinedBox: {},
    row: {},
    themes: {},
  };
  const open = async (width, { n = 6, extra = '', context: contextOptions = {}, theme } = {}) => {
    const context = await browser.newContext({
      viewport: { width, height: heightFor },
      ...contextOptions,
    });
    const page = await context.newPage();
    await page.route('**/*', (route) =>
      new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort(),
    );
    await page.goto(
      `${server.origin}${base}/deck.html${query(n, extra)}${theme ? `&theme=${theme}` : ''}`,
    );
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    return { context, page };
  };

  // AC-02: the widths, a fan of six and a fan of five.
  for (const n of [6, 5]) {
    for (const width of widths) {
      const { context, page } = await open(width, { n, context: { reducedMotion: 'reduce' } });
      const m = await page.evaluate(measure);
      out.widths[`${n} cards at ${width}`] = {
        overlap: m.overlap === null ? null : Math.round(m.overlap * 10) / 10,
        row: m.row,
        leftMargin: Math.round((m.boxes[0].left - m.stage.left) * 10) / 10,
        rightMargin: Math.round((m.stage.right - m.boxes.at(-1).right) * 10) / 10,
        leastShown: Math.round(Math.min(...m.shown) * 1000) / 10,
        problems: judge(m, n, width),
      };
      await context.close();
    }
  }

  // AC-01 and AC-06: the Tab walk, in the fan at 1440 and in the row at 640.
  for (const width of [1440, 640]) {
    const { context, page } = await open(width, {
      n: 6,
      context: { reducedMotion: 'no-preference' },
    });
    const stops = await tabWalk(page, 6, key);
    out.walks[`${width}`] = {
      stops: stops.length,
      kinds: stops.map((s) => s.kind).join(' '),
      problems: judgeWalk(stops, 6),
    };
    await context.close();
  }

  // M01 and M03: the lift is a transition of the transform, and it is immediate under reduced motion.
  for (const reduce of [false, true]) {
    const { context, page } = await open(1440, {
      n: 6,
      context: { reducedMotion: reduce ? 'reduce' : 'no-preference' },
    });
    const card = page.locator('.deck-slot').nth(2).locator('.deck-card');
    const widget = card.locator('> *');
    // The pose that the eye sees: the box of the card and the widget in it, multiplied.
    const pose = () =>
      card.evaluate((el) => {
        const m = new window.DOMMatrix(getComputedStyle(el).transform).multiply(
          new window.DOMMatrix(getComputedStyle(el.firstElementChild).transform),
        );
        return { b: m.b, f: m.f };
      });
    const before = await widget.evaluate((el) => ({
      property: getComputedStyle(el).transitionProperty,
      duration: getComputedStyle(el).transitionDuration,
    }));
    await page.mouse.move(0, 0);
    const box = await card.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const right = await pose();
    await page.waitForTimeout(450);
    const after = await pose();
    const m = (t) => ({ b: t.b, f: t.f });
    out.motion[reduce ? 'reduced' : 'no-preference'] = {
      property: before.property,
      duration: before.duration,
      upright: Math.abs(m(after).b) < 1e-6 && m(after).f < 0,
      upRightAtOnce: Math.abs(m(right).b) < 1e-6 && m(right).f < 0,
      problems: [
        ...(reduce
          ? before.duration.split(',').some((d) => parseFloat(d) > 0)
            ? ['a transition runs under reduced motion']
            : []
          : before.property.includes('transform') &&
              before.duration.split(',').some((d) => parseFloat(d) > 0)
            ? []
            : ['no transition of the transform']),
        ...(Math.abs(m(after).b) < 1e-6 && m(after).f < 0
          ? []
          : ['the slot does not stand upright under the pointer']),
        ...(reduce && !(Math.abs(m(right).b) < 1e-6 && m(right).f < 0)
          ? ['the slot is not upright at once']
          : []),
      ],
    };
    await context.close();
  }

  // AC-06: the targets of the name links, and the controls that a neighbour covers.
  for (const width of [1440, 1024]) {
    const { context, page } = await open(width, { n: 6, context: { reducedMotion: 'reduce' } });
    const targets = await page.evaluate(() => {
      const rects = [...document.querySelectorAll('.deck-name')].map((el) => {
        const r = el.getBoundingClientRect();
        return {
          text: el.textContent,
          w: r.width,
          h: r.height,
          l: r.left,
          r: r.right,
          t: r.top,
          b: r.bottom,
        };
      });
      const small = rects
        .filter((r) => r.w < 44 || r.h < 44)
        .map((r) => `${r.text} ${r.w.toFixed(0)}x${r.h.toFixed(0)}`);
      const overlaps = [];
      rects.forEach((a, i) =>
        rects.slice(i + 1).forEach((b) => {
          if (a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b)
            overlaps.push(`${a.text} with ${b.text}`);
        }),
      );
      // The link must be the thing under its own centre and corners: no card of a neighbour covers it.
      const hidden = [...document.querySelectorAll('.deck-name')]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return [
            [r.left + 2, r.top + 2],
            [r.right - 2, r.bottom - 2],
            [(r.left + r.right) / 2, (r.top + r.bottom) / 2],
          ].some(([x, y]) => document.elementFromPoint(x, y) !== el);
        })
        .map((el) => el.textContent);
      return { small, overlaps, hidden, count: rects.length };
    });
    out.targets[`${width}`] = {
      ...targets,
      problems: [
        ...targets.small.map((s) => `under 44 by 44: ${s}`),
        ...targets.overlaps.map((s) => `overlap: ${s}`),
        ...targets.hidden.map((s) => `covered: ${s}`),
      ],
    };
    await context.close();
  }
  for (const [label, width, touch] of [
    ['pointer 1440', 1440, false],
    ['pointer 1024', 1024, false],
    ['touch 1024', 1024, true],
  ]) {
    if (touch && engine === 'firefox') {
      out.covered[label] = { skipped: 'firefox has no touch screen in playwright' };
      continue;
    }
    const { context, page } = await open(width, {
      n: 6,
      context: { reducedMotion: 'reduce', ...(touch ? { hasTouch: true } : {}) },
    });
    const result = [];
    for (const tag of withControl) {
      const index = sixTags.indexOf(tag);
      const info = await page.evaluate((i) => {
        const slot = document.querySelectorAll('.deck-slot')[i];
        const host = slot.querySelector('.deck-card > *');
        const button = host.shadowRoot.querySelector('button');
        const r = button.getBoundingClientRect();
        const c = slot.querySelector('.deck-card').getBoundingClientRect();
        const centre = [r.left + r.width / 2, r.top + r.height / 2];
        const covered = document.elementFromPoint(...centre)?.closest('.deck-slot') !== slot;
        // The left part of the card, which no neighbour covers: the lifted slot is reached there first.
        const first = [c.left + 40, c.top + c.height / 2];
        return { centre, covered, first };
      }, index);
      if (touch) await page.touchscreen.tap(...info.first);
      else await page.mouse.move(...info.first);
      await page.waitForTimeout(200);
      const lifted = await page.evaluate(
        ([, , i]) => {
          const slot = document.querySelectorAll('.deck-slot')[i];
          const host = slot.querySelector('.deck-card > *');
          const r = host.shadowRoot.querySelector('button').getBoundingClientRect();
          const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return at?.closest('.deck-slot') === slot;
        },
        [...info.first, index],
      );
      const centre = await page.evaluate((i) => {
        const r = document
          .querySelectorAll('.deck-slot')
          [i].querySelector('.deck-card > *')
          .shadowRoot.querySelector('button')
          .getBoundingClientRect();
        return [r.left + r.width / 2, r.top + r.height / 2];
      }, index);
      const before = await page.evaluate(() => window.__clicks.length);
      if (touch) await page.touchscreen.tap(...centre);
      else await page.mouse.click(...centre);
      const clicked = (await page.evaluate(() => window.__clicks.length)) - before;
      result.push({
        tag,
        coveredBefore: info.covered,
        reachableAfterLift: lifted,
        clicks: clicked,
      });
      if (!touch) await page.mouse.move(0, 0);
    }
    out.covered[label] = {
      controls: result,
      problems: result.flatMap((r) => [
        ...(r.reachableAfterLift ? [] : [`${r.tag}: not reachable after the lift`]),
        ...(r.clicks === 1 ? [] : [`${r.tag}: ${r.clicks} clicks`]),
      ]),
    };
    await context.close();
  }
  // By focus: a control of a covered card is reached by Tab, and the slot lifts (the Tab walk above).

  // AC-01: a hovered card keeps the pointer. At the lower band and at a lower corner the hover must be steady for a
  // second, with a one pixel jiggle, with motion and without it (the box that takes the pointer does not move).
  out.steady = {};
  for (const reduce of [false, true]) {
    const { context, page } = await open(1440, {
      n: 6,
      context: { reducedMotion: reduce ? 'reduce' : 'no-preference' },
    });
    const results = {};
    for (const [name, index, dx, dy] of [
      ['bottom-middle', 2, 130, 352],
      ['bottom-outer', 0, 130, 352],
      ['bottom-corner', 5, 40, 340],
    ]) {
      await page.mouse.move(0, 0);
      const box = await page.locator('.deck-slot').nth(index).locator('.deck-card').boundingBox();
      const x = box.x + dx;
      const y = box.y + dy;
      const seen = new Set();
      for (let i = 0; i < 16; i++) {
        await page.mouse.move(x + (i % 2), y);
        await page.waitForTimeout(60);
        seen.add(
          await page.evaluate(
            (n) => document.querySelectorAll('.deck-slot')[n].matches(':hover'),
            index,
          ),
        );
      }
      results[name] = [...seen];
    }
    out.steady[reduce ? 'reduced' : 'no-preference'] = {
      samples: results,
      problems: Object.entries(results)
        .filter(([, seen]) => seen.length !== 1 || seen[0] !== true)
        .map(([name]) => `the hover flickers at ${name}`),
    };
    await context.close();
  }

  // AC-05: the row at 360, 640 and 320: the page does not scroll, the row does, by wheel and by keyboard.
  for (const width of [640, 360, 320]) {
    const { context, page } = await open(width, { n: 6, context: { reducedMotion: 'reduce' } });
    const before = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth,
      fan: document.querySelector('.deck-fan').scrollLeft,
    }));
    const box = await page.locator('.deck-fan').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + 60);
    await page.mouse.wheel(300, 0);
    await page.waitForTimeout(250);
    const wheel = await page.evaluate(() => document.querySelector('.deck-fan').scrollLeft);
    await page.evaluate(() => {
      document.querySelector('.deck-fan').scrollLeft = 0;
      document.activeElement?.blur();
    });
    const walk = await tabWalk(page, 6, key);
    const afterWalk = await page.evaluate(() => {
      document.querySelector('.deck-fan').scrollLeft = 0;
      return document.activeElement?.blur();
    });
    void afterWalk;
    await page.locator('.deck-name').first().focus();
    await page.evaluate(() => (document.querySelector('.deck-fan').scrollLeft = 0));
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(250);
    const arrows = await page.evaluate(() => document.querySelector('.deck-fan').scrollLeft);
    await page.evaluate(() => {
      document.querySelector('.deck-fan').scrollLeft = 0;
      document.activeElement?.blur();
    });
    await tabWalk(page, 6, key);
    const end = await page.evaluate(() => ({
      left: document.querySelector('.deck-fan').scrollLeft,
      page: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      bodyScroll: window.scrollX,
    }));
    out.row[`${width}`] = {
      pageOverflow: before.page > width,
      wheelScrolled: wheel > before.fan,
      keyboardScrolled: end.left > 0,
      arrowKeysScrolled: arrows > 0,
      pageScrollX: end.bodyScroll,
      allStopsInView: walk.every((s) => s.inView),
      problems: [
        ...(before.page > width ? [`the page is ${before.page} wide at ${width}`] : []),
        ...(wheel > before.fan ? [] : ['the wheel does not scroll the row']),
        ...(end.left > 0 ? [] : ['the focus does not scroll the row']),
        // Arrow keys move the row in Chromium and Firefox; WebKit moves it by the focus only (the record says so).
        ...(arrows > 0 || engine === 'webkit' ? [] : ['the arrow keys do not scroll the row']),
        ...(end.page > width || end.bodyScroll !== 0 ? ['the page scrolled sideways'] : []),
        ...walk
          .filter((s) => !s.inView)
          .map((s) => `a focus stop was out of view: ${s.kind} ${JSON.stringify(s.rect)}`),
      ],
    };
    await context.close();
  }
  if (engine === 'chromium') {
    // By touch: a swipe on the row, through the protocol of Chromium, which is the one engine that scripts a touch scroll.
    const { context, page } = await open(360, {
      n: 6,
      context: { hasTouch: true, isMobile: true },
    });
    const cdp = await context.newCDPSession(page);
    await cdp.send('Input.synthesizeScrollGesture', {
      x: 180,
      y: 300,
      xDistance: -200,
      yDistance: 0,
      gestureSourceType: 'touch',
    });
    await page.waitForTimeout(400);
    const moved = await page.evaluate(() => ({
      row: document.querySelector('.deck-fan').scrollLeft,
      page: window.scrollX,
    }));
    out.row.touch360 = {
      ...moved,
      problems: [
        ...(moved.row > 0 ? [] : ['the touch does not scroll the row']),
        ...(moved.page === 0 ? [] : ['the touch scrolled the page']),
      ],
    };
    await context.close();
  } else {
    out.row.touch360 = {
      skipped: `${engine}: a touch scroll cannot be scripted; the row uses plain overflow, which the touch scroll of the engine drives`,
    };
  }

  // AC-07: an element that is not defined is a plain box of the final size with the name of its tag.
  {
    const { context, page } = await open(1440, {
      n: 5,
      extra: '&defined=0',
      context: { reducedMotion: 'reduce' },
    });
    const read = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('.deck-card > *')].map((el) => {
          const r = el.getBoundingClientRect();
          return {
            w: el.offsetWidth,
            h: el.offsetHeight,
            x: Math.round(r.left * 10) / 10,
            y: Math.round(r.top * 10) / 10,
            name: getComputedStyle(el, '::before').content,
            defined: !!window.customElements.get(el.localName),
          };
        }),
      );
    const before = await read();
    await page.evaluate(() =>
      [...document.querySelectorAll('.deck-card > *')].forEach((el) =>
        window.__define(el.localName),
      ),
    );
    await page.waitForTimeout(150);
    const after = await read();
    out.undefinedBox = {
      before: before.map((b) => `${b.w}x${b.h} ${b.name}`),
      shifted: before.map(
        (b, i) =>
          Math.abs(b.x - after[i].x) > 0.5 ||
          Math.abs(b.y - after[i].y) > 0.5 ||
          b.w !== after[i].w ||
          b.h !== after[i].h,
      ),
      problems: [
        ...before.flatMap((b, i) => [
          ...(b.w === 260 && b.h === 360 ? [] : [`card ${i + 1} is ${b.w}x${b.h} before`]),
          ...(b.name === `"${sixTags[i]}"` ? [] : [`card ${i + 1} names ${b.name}`]),
        ]),
        ...before.flatMap((b, i) =>
          Math.abs(b.x - after[i].x) > 0.5 ||
          Math.abs(b.y - after[i].y) > 0.5 ||
          b.w !== after[i].w ||
          b.h !== after[i].h
            ? [`card ${i + 1} shifted when defined`]
            : [],
        ),
      ],
    };
    await context.close();
  }

  // G08: the stage is the same in both themes.
  const colours = {};
  for (const theme of ['dark', 'light']) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: heightFor },
      reducedMotion: 'reduce',
      colorScheme: theme,
    });
    const page = await context.newPage();
    await page.route('**/*', (route) =>
      new URL(route.request().url()).hostname === 'localhost' ? route.continue() : route.abort(),
    );
    await page.goto(`${server.origin}${base}/deck-${theme}.html${query(6)}`);
    await page.evaluate(() => document.fonts.ready);
    colours[theme] = await page.evaluate(() => {
      const s = getComputedStyle(document.querySelector('.deck-stage'));
      const l = getComputedStyle(document.querySelector('.deck-name'));
      return { background: s.backgroundColor, color: s.color, link: l.color };
    });
    if (engine === 'chromium' && !options['no-captures']) {
      await mkdir(captureFolder, { recursive: true });
      await page.screenshot({ path: `${captureFolder}/fan-six-1440-${theme}.png` });
      const slot = page.locator('.deck-slot').nth(2);
      const box = await slot.locator('.deck-card').boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${captureFolder}/fan-six-1440-${theme}-lifted.png` });
    }
    await context.close();
  }
  out.themes = {
    ...colours,
    problems:
      JSON.stringify(colours.dark) === JSON.stringify(colours.light)
        ? []
        : ['the stage differs between the themes'],
  };

  if (engine === 'chromium' && !options['no-captures']) {
    for (const [name, width, n] of [
      ['fan-five-1440', 1440, 5],
      ['fan-six-1200', 1200, 6],
      ['fan-six-1000', 1000, 6],
      ['row-820', 820, 6],
      ['row-360', 360, 6],
    ]) {
      const { context, page } = await open(width, { n, context: { reducedMotion: 'reduce' } });
      await page.screenshot({ path: `${captureFolder}/${name}.png` });
      await context.close();
    }
    // A Tab stop of each kind: the control of a card, and a name link, with the lifted slot and the focus mark.
    const { context, page } = await open(1440, { n: 6, context: { reducedMotion: 'reduce' } });
    // The first stops of the walk are the link of the first card, the control of the second, then its link.
    await page.keyboard.press(key);
    await page.keyboard.press(key);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${captureFolder}/tab-stop-control-1440.png` });
    await page.keyboard.press(key);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${captureFolder}/tab-stop-link-1440.png` });
    await context.close();
  }
  return out;
};

const collect = (value, path = '') =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, inner]) =>
        key === 'problems'
          ? inner.map((text) => `${path}: ${text}`)
          : collect(inner, `${path}${path ? ' / ' : ''}${key}`),
      )
    : [];

const built = await buildDeck();
const server = await serveBuilt(built, [
  { path: '/deck.html', html: deckPage() },
  { path: '/deck-dark.html', html: deckPage({ theme: 'dark' }) },
  { path: '/deck-light.html', html: deckPage({ theme: 'light' }) },
]);
try {
  const engines = await eachEngine(await run(server), only);
  const problems = Object.entries(engines).flatMap(([engine, result]) => collect(result, engine));
  const record = {
    ...(await stamp('deck')),
    status: 'measured',
    story: 'US1.1',
    args: options,
    widths,
    engines,
    problems,
  };
  console.log(`deck: ${problems.length} problems`);
  problems.slice(0, 60).forEach((p) => console.log(`  ${p}`));
  console.log(await writeRecord('deck', record));
  process.exitCode = problems.length ? 1 : 0;
} finally {
  server.close();
}
