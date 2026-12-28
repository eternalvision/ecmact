import { mkdir, readFile } from 'node:fs/promises';
import {
  args,
  base,
  eachEngine,
  parseColor,
  ratio,
  serveBuilt,
  session,
  stamp,
  writeRecord,
} from './lib.mjs';
import { engineNames } from './lists.mjs';
import { buildControls, controlsPage } from './controlsPage.mjs';

/*
 * The twelve control patterns in the three engines (US1.2): one session page with one instance of each. It checks the
 * keys of every pattern, a drag on the slider by mouse and by touch, a paste into the code cells, a clipboard that
 * is refused and one that is missing, the scroll into view of a focused control, the box of every target at 240, 260
 * and 360 pixels (at least 44 by 44, no two overlapping), and the focus mark of every control against the ground,
 * on a clean page and on a page with hostile CSS.
 *
 *   node docs/sessions/19122026-WidgetSet/build/controls.mjs [--engines chromium,firefox,webkit]
 *   node docs/sessions/19122026-WidgetSet/build/controls.mjs --target stage   (the stage of US1.4)
 *   node docs/sessions/19122026-WidgetSet/build/controls.mjs --target set     (the segments of `price-toggle`, US2.3)
 *   node docs/sessions/19122026-WidgetSet/build/controls.mjs --target ask     (the controls of section 02, US2.4 and US2.5)
 *   node docs/sessions/19122026-WidgetSet/build/controls.mjs --target sell    (the controls of section 03, US2.6)
 *   node docs/sessions/19122026-WidgetSet/build/controls.mjs --target media   (the divider and the clip, US2.7)
 *   node docs/sessions/19122026-WidgetSet/build/controls.mjs --target build   (the tabs, the copy and the steppers, US2.8)
 *   node docs/sessions/19122026-WidgetSet/build/controls.mjs --target dock    (the search dock, US4.2)
 *   node docs/sessions/19122026-WidgetSet/build/controls.mjs --target liquid  (the notices and the reader bar, US4.3)
 *   node docs/sessions/19122026-WidgetSet/build/controls.mjs --target editorial (the buttons of US5.2)
 *   node docs/sessions/19122026-WidgetSet/build/controls.mjs --serve  (only serves the page, for the screen reader pass)
 *
 * Run from the repository root, on Node 22. The record goes to `measure/controls.json`.
 */
const options = args();
const only = typeof options.engines === 'string' ? options.engines.split(',') : engineNames;

/** What a page can do to a host (the same family of rules as `hostile.mjs`): none of it can enter the shadow root. */
const hostile = `
  * { box-sizing: content-box !important; padding: 17px !important; margin: 9px !important; border: 3px dotted red !important;
      background: lime !important; color: red !important; font: italic 900 31px/3 fantasy !important; letter-spacing: 5px !important;
      text-transform: uppercase !important; border-radius: 0 !important; filter: contrast(3) !important; outline: 5px solid lime !important;
      word-spacing: 20px !important; text-align: right !important; }
`;

const copyModes = {
  ok: `Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve() }, configurable: true });`,
  denied: `Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new DOMException('denied', 'NotAllowedError')) }, configurable: true });`,
  missing: `Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });`,
};

const pages = [];
[240, 260, 360].forEach((w) => {
  pages.push({ path: `/clean-${w}.html`, html: controlsPage({ width: w }) });
  pages.push({ path: `/hostile-${w}.html`, html: controlsPage({ width: w, css: hostile }) });
});
pages.push({
  path: '/rtl-360.html',
  html: controlsPage({ width: 360, css: 'html{direction:rtl}' }),
});
pages.push({ path: '/low.html', html: controlsPage({ width: 360, spacer: 1400 }) });

/** A function to run in the page: the boxes of every visible pointer target, with the problems they have. */
const targets = () => {
  const root = document.querySelector('controls-probe').shadowRoot;
  const list = [
    ...root.querySelectorAll('button, a[href], input, [role=radio], [role=tab], [role=switch]'),
  ].filter((el) => !el.closest('[hidden]'));
  const boxes = list.map((el) => {
    const r = el.getBoundingClientRect();
    return {
      name: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 24) || el.localName,
      x: r.left,
      y: r.top,
      w: r.width,
      h: r.height,
    };
  });
  const problems = [];
  boxes.forEach((b) => {
    if (b.w < 43.5 || b.h < 43.5) problems.push(`${b.name}: ${b.w.toFixed(1)} x ${b.h.toFixed(1)}`);
  });
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i],
        b = boxes[j];
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ox > 0.5 && oy > 0.5) problems.push(`${a.name} overlaps ${b.name}`);
    }
  return { count: boxes.length, problems };
};

/** Reads the focus mark of the element that has the focus: the outline and the ground behind it. */
const focusMark = () => {
  const root = document.querySelector('controls-probe').shadowRoot;
  let el = root.activeElement;
  if (!el) return null;
  if (el.matches('.c-code input')) el = el.parentElement.querySelector('span.on');
  const s = getComputedStyle(el);
  const ground = getComputedStyle(root.querySelector('.panel')).backgroundColor;
  return {
    tag: el.getAttribute('role') || el.localName,
    color: s.outlineColor,
    width: s.outlineWidth,
    style: s.outlineStyle,
    ground,
  };
};

/** Runs every check of one engine on one page and returns the checks. */
const exercise = async (page, engine, kind) => {
  const checks = [];
  const check = (name, ok, detail = '') =>
    checks.push({ name, ok: Boolean(ok), detail: String(detail) });
  const $ = (selector) => page.locator(`controls-probe ${selector}`);
  const state = (key) =>
    page.evaluate((k) => {
      const v = window.__state[k];
      return v !== null && typeof v === 'object' && 'value' in v ? v.value : v;
    }, key);
  await page.waitForFunction(() =>
    document.querySelector('controls-probe')?.shadowRoot?.querySelector('.panel'),
  );

  // segmented choice: one Tab stop, arrows, Home, End
  const radios = $('[data-pattern=segmented] [role=radio]');
  await radios.first().focus();
  await page.keyboard.press('ArrowRight');
  check('segmented: ArrowRight chooses the next', (await state('seg')) === 1);
  await page.keyboard.press('ArrowRight');
  check('segmented: wraps around', (await state('seg')) === 0);
  await page.keyboard.press('End');
  check('segmented: End', (await state('seg')) === 1);
  await page.keyboard.press('Home');
  check('segmented: Home', (await state('seg')) === 0);
  check(
    'segmented: one Tab stop',
    (await radios.evaluateAll((l) => l.map((e) => e.tabIndex))).join() === '0,-1',
  );

  // tabs
  const tabs = $('[data-pattern=tabs] [role=tab]');
  await tabs.first().focus();
  await page.keyboard.press('ArrowRight');
  check('tabs: ArrowRight moves and chooses', (await state('tab')) === 1);
  check(
    'tabs: the panel shows the tab',
    (await $('[role=tabpanel]').textContent()) === 'pnpm add ecmact',
  );
  await page.keyboard.press('End');
  check('tabs: End', (await state('tab')) === 2);
  check(
    'tabs: the panel names its tab',
    (await $('[role=tabpanel]').getAttribute('aria-labelledby')) ===
      (await tabs.nth(2).getAttribute('id')),
  );

  // stepper
  const step = $('[data-pattern=stepper] button');
  await step.nth(1).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  check('stepper: Enter and Space step and stop at the limit', (await state('step')) === 4);
  check(
    'stepper: the limit is announced',
    (await step.nth(1).getAttribute('aria-disabled')) === 'true',
  );
  check(
    'stepper: the value is an output that is announced',
    (await $('[data-pattern=stepper] output').textContent()) === '4 servings',
  );

  // switches
  const switches = $('[data-pattern=switch] [role=switch]');
  await switches.first().focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  check('switch: Space and Enter turn it', (await state('on')) === true);
  await switches.nth(1).focus();
  await page.keyboard.press('Space');
  check(
    'switch: the locked one is reachable and stays on',
    (await state('locked')) === true &&
      (await switches.nth(1).getAttribute('aria-disabled')) === 'true',
  );
  check(
    'switch: the locked one says it is always on',
    (await switches.nth(1).getAttribute('aria-label')) === 'Necessary, always on',
  );

  // slider: keys
  const slide = $('[data-pattern=slider] input[type=range]');
  await slide.focus();
  await page.keyboard.press('ArrowRight');
  check('slider: ArrowRight', (await state('slide')) === 55);
  await page.keyboard.press('Home');
  check('slider: Home', (await state('slide')) === 0);
  await page.keyboard.press('End');
  check('slider: End', (await state('slide')) === 100);
  check(
    'slider: spoken value',
    (await slide.getAttribute('aria-valuetext')) === 'Before 100 percent',
  );
  check(
    'slider: touch-action keeps the vertical scroll',
    (await slide.evaluate((e) => getComputedStyle(e).touchAction)) === 'pan-y',
  );

  // slider: drag by mouse
  await slide.scrollIntoViewIfNeeded();
  let box = await slide.boundingBox();
  await page.mouse.move(box.x + 4, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2, { steps: 4 });
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2 + 30, { steps: 4 });
  const mid = await state('slide');
  await page.mouse.up();
  await page.mouse.move(box.x + box.width * 0.1, box.y + box.height / 2);
  check(
    'slider: a drag by mouse follows the pointer, also off the track',
    mid >= 70 && mid <= 80,
    mid,
  );
  check('slider: a drag ends at the release', (await state('slide')) === mid);

  // slider: drag by a real touch (Chromium only: Playwright has no touch drag in the other two)
  if (engine === 'chromium') {
    const cdp = await page.context().newCDPSession(page);
    await slide.scrollIntoViewIfNeeded();
    box = await slide.boundingBox();
    const y = box.y + box.height / 2;
    const touch = (type, x) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
      });
    await touch('touchStart', box.x + box.width * 0.8);
    await touch('touchMove', box.x + box.width * 0.55);
    await touch('touchMove', box.x + box.width * 0.3);
    await touch('touchEnd');
    check(
      'slider: a real touch drag (Chromium, through the protocol)',
      Math.abs((await state('slide')) - 30) <= 5,
      await state('slide'),
    );
  }

  // code cells: typing, Backspace, paste
  const field = $('[data-pattern="code cells"] input');
  await field.focus();
  await page.keyboard.type('12a3');
  check('code cells: typing fills from the left, digits only', (await state('code')) === '123');
  await page.keyboard.press('Backspace');
  check('code cells: Backspace clears', (await state('code')) === '12');
  await page.evaluate(() => {
    const f = document
      .querySelector('controls-probe')
      .shadowRoot.querySelector('[data-pattern="code cells"] input');
    f.select();
  });
  await page.evaluate(() => document.execCommand('insertText', false, '987 654 321'));
  check(
    'code cells: a pasted code fills every cell',
    (await state('code')) === '987654',
    await state('code'),
  );
  check(
    'code cells: complete once',
    (await page.evaluate(() => window.__state.done)).join() === '987654',
  );
  check(
    'code cells: the field is numeric and offers the code',
    (await field.getAttribute('inputmode')) === 'numeric' &&
      (await field.getAttribute('autocomplete')) === 'one-time-code',
  );

  // text field
  const mail = $('[data-pattern="text field"] input');
  await mail.focus();
  await page.keyboard.type('nobody');
  await page.keyboard.press('Enter');
  check(
    'text field: Enter submits and the error is tied to the field',
    (await mail.getAttribute('aria-invalid')) === 'true' &&
      Boolean(await mail.getAttribute('aria-describedby')),
  );

  // search field and shortcut
  const search = $('[data-pattern="search field"] [role=combobox]');
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press(`${process.platform === 'darwin' ? 'Meta' : 'Control'}+k`);
  check(
    'search: the shortcut focuses the field from anywhere',
    (await state('hotkeyed')) >= 1 &&
      (await page.evaluate(() =>
        document.querySelector('controls-probe').shadowRoot.activeElement?.getAttribute('role'),
      )) === 'combobox',
    await state('hotkeyed'),
  );
  await search.focus();
  await page.keyboard.type('t');
  check(
    'search: typing opens the list and the count is said',
    (await search.getAttribute('aria-expanded')) === 'true' &&
      (await $('[data-pattern="search field"] [role=status]').textContent()) === '3 found',
  );
  const optionBoxes = await page.evaluate(() =>
    [
      ...document
        .querySelector('controls-probe')
        .shadowRoot.querySelectorAll('[data-pattern="search field"] [role=option]'),
    ].map((el) => el.getBoundingClientRect().height),
  );
  check(
    'search: every result is a target of 44 pixels',
    optionBoxes.length === 3 && optionBoxes.every((h) => h >= 43.5),
    optionBoxes.join(),
  );
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  const active = await search.getAttribute('aria-activedescendant');
  check(
    'search: the field names the active result',
    active && (await $(`#${active}`).textContent()) === 'Stores',
  );
  await page.keyboard.press('Enter');
  check(
    'search: Enter opens the active result',
    (await page.evaluate(() => window.__state.chosen)).join() === '1',
  );
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Escape');
  check('search: Escape closes the list', (await search.getAttribute('aria-expanded')) === 'false');
  await page.keyboard.press('Escape');
  check('search: a second Escape clears the field', (await state('query')) === '');

  // picker
  const pick = $('[data-pattern=picker] > div > button');
  await pick.focus();
  await page.keyboard.press('ArrowDown');
  const pickBoxes = await page.evaluate(() =>
    [
      ...document
        .querySelector('controls-probe')
        .shadowRoot.querySelectorAll('[data-pattern=picker] [role=option]'),
    ].map((el) => el.getBoundingClientRect().height),
  );
  check(
    'picker: every option is a target of 44 pixels',
    pickBoxes.length === 3 && pickBoxes.every((h) => h >= 43.5),
    pickBoxes.join(),
  );
  check(
    'picker: Down opens it and the focus goes into the list',
    (await pick.getAttribute('aria-expanded')) === 'true' &&
      (await page.evaluate(() =>
        document.querySelector('controls-probe').shadowRoot.activeElement.getAttribute('role'),
      )) === 'listbox',
  );
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  check('picker: the arrows move and Enter chooses', (await state('pick')) === 1);
  check(
    'picker: the focus returns to the button',
    (await page.evaluate(() =>
      document
        .querySelector('controls-probe')
        .shadowRoot.activeElement.getAttribute('aria-haspopup'),
    )) === 'listbox',
  );
  await page.keyboard.press('Space');
  await page.keyboard.press('Escape');
  check(
    'picker: Space opens and Escape closes',
    (await pick.getAttribute('aria-expanded')) === 'false',
  );
  await page.keyboard.press('Enter');
  await page.mouse.click(2, 2);
  check(
    'picker: a press outside closes it',
    (await pick.getAttribute('aria-expanded')) === 'false',
  );

  // notice list
  const dismiss = $('[data-pattern="notice list"] button');
  check(
    'notice list: a log with a button named after each notice',
    (await $('[role=log]').count()) === 1 &&
      (await dismiss.first().getAttribute('aria-label')) === 'Dismiss Saved',
  );
  await dismiss.first().focus();
  await page.keyboard.press('Enter');
  check(
    'notice list: Enter dismisses',
    (await page.evaluate(() => window.__state.dismissed)).join() === 'a',
  );
  await page.keyboard.press('Enter');
  const region = await page.evaluate(() => {
    const el = document.querySelector('controls-probe').shadowRoot.activeElement;
    const css = el && getComputedStyle(el);
    return {
      role: el && el.getAttribute('role'),
      width: css && parseFloat(css.outlineWidth),
      style: css && css.outlineStyle,
    };
  });
  check(
    'notice list: the focus lands on the region when the last notice goes, with the mark of the rule',
    region.role === 'log' && region.width >= 3 && region.style === 'solid',
    JSON.stringify(region),
  );

  // previous and next
  const prev = $('[data-pattern="previous and next"] button');
  await prev.nth(1).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  check('previous and next: Enter, Left and wrap-around', (await state('photo')) === 2);
  check(
    'previous and next: the title is said politely',
    (await $('[data-pattern="previous and next"] [role=status]').textContent()) === 'Photo 3 of 3',
  );

  // action
  const act = $('[data-pattern=action] button');
  await act.focus();
  await page.keyboard.press('Space');
  check(
    'action: Space presses',
    (await page.evaluate(() => window.__state.pressed)).join() === 'join',
  );
  check(
    'action: a link has a checked address',
    (await $('[data-pattern=action] a').getAttribute('href')) === 'https://example.com/docs',
  );

  // scroll into view (only on the tall page)
  if (kind === 'low') {
    await page.evaluate(() => {
      document.querySelector('controls-probe').shadowRoot.activeElement?.blur();
      window.scrollTo(0, 0);
    });
    await $('[data-pattern=action] button').focus();
    const inView = await page.evaluate(() => {
      const r = document
        .querySelector('controls-probe')
        .shadowRoot.activeElement.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight;
    });
    check(
      'scroll: a focused control far below is brought into view',
      inView,
      await page.evaluate(() => {
        const r = document
          .querySelector('controls-probe')
          .shadowRoot.activeElement?.getBoundingClientRect();
        return JSON.stringify([r?.top, r?.bottom, innerHeight, window.scrollY]);
      }),
    );
  }

  // the boxes of the targets
  const t = await page.evaluate(targets);
  check(
    `targets: ${t.count} boxes of at least 44 by 44, none overlapping`,
    t.problems.length === 0,
    t.problems.join('; '),
  );

  // the focus mark of every control
  const marks = [];
  const stops = await page.evaluate(() =>
    [
      ...document
        .querySelector('controls-probe')
        .shadowRoot.querySelectorAll('button, a[href], input, [tabindex="0"]'),
    ]
      .filter((e) => !e.closest('[hidden]'))
      .map((e, i) => (e.setAttribute('data-stop', i), i)),
  );
  for (const i of stops) {
    await page.evaluate(
      (n) =>
        document
          .querySelector('controls-probe')
          .shadowRoot.querySelector(`[data-stop="${n}"]`)
          .focus(),
      i,
    );
    await page.keyboard.press('Shift');
    await page.evaluate(
      (n) =>
        document
          .querySelector('controls-probe')
          .shadowRoot.querySelector(`[data-stop="${n}"]`)
          .focus(),
      i,
    );
    const m = await page.evaluate(focusMark);
    if (m) marks.push(m);
  }
  const weak = marks.filter((m) => {
    const c = parseColor(m.color);
    const g = parseColor(m.ground);
    return !(
      m.style === 'solid' &&
      parseFloat(m.width) >= 3 &&
      c &&
      g &&
      ratio([c[0], c[1], c[2]], [g[0], g[1], g[2]]) >= 3
    );
  });
  check(
    `focus: ${marks.length} controls show a mark of 3 pixels at 3:1 or more`,
    marks.length >= 20 && weak.length === 0,
    JSON.stringify(weak.slice(0, 3)),
  );
  return checks;
};

/** The drawn thumb of the slider under the pointer, on a left to right page and on a right to left one. */
const alignment = async (browser, origin, dir) => {
  const context = await browser.newContext({ viewport: { width: 700, height: 900 } });
  const page = await context.newPage();
  await page.goto(`${origin}${base}/${dir}-360.html`);
  const range = page.locator('controls-probe [data-pattern=slider] input');
  const box = await range.boundingBox();
  const gaps = [];
  for (const at of [0.2, 0.5, 0.8]) {
    const x = box.x + box.width * at;
    await page.mouse.click(x, box.y + box.height / 2);
    gaps.push(
      await page.evaluate((px) => {
        const thumb = document
          .querySelector('controls-probe')
          .shadowRoot.querySelector('[data-pattern=slider] i')
          .getBoundingClientRect();
        return Math.abs(thumb.left + thumb.width / 2 - px);
      }, x),
    );
  }
  await context.close();
  return gaps;
};

/** The copy pattern with a clipboard that works, that refuses and that is missing. */
const copy = async (browser, origin, mode) => {
  const context = await browser.newContext({ viewport: { width: 700, height: 900 } });
  await context.addInitScript(copyModes[mode]);
  const page = await context.newPage();
  await page.goto(`${origin}${base}/clean-360.html`);
  const button = page.locator('controls-probe [data-pattern=copy] button');
  await button.click();
  await page.waitForTimeout(100);
  const out = {
    button: await button.textContent(),
    hint: await page.locator('controls-probe [data-pattern=copy] [role=status]').textContent(),
    selection: await page.evaluate(() => {
      const el = document.querySelector('controls-probe').shadowRoot.activeElement;
      return el && el.matches('.c-line') ? el.value.slice(el.selectionStart, el.selectionEnd) : '';
    }),
  };
  await context.close();
  return out;
};

/**
 * The stage of US1.4 (`--target stage`): at 100% with every card at home, every grip, toolbar button and the chip is
 * a target of 44 by 44 with a focus mark met by Tab; the target of a grip ends at the top and the right edge of its
 * card with no text and no control of a fixture under it; every control of the fixtures is reached by Tab and used by
 * the keyboard with no card moved.
 */
const stage = async () => {
  const { buildDeck, deckPage } = await import('./deckPage.mjs');
  const local = await serveBuilt(await buildDeck(), [{ path: '/stage.html', html: deckPage() }]);
  try {
    const engines = await eachEngine(async (name, browser) => {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const page = await context.newPage();
      await page.goto(`${local.origin}${base}/stage.html?n=12&fixtures=1&tiles=1&switch=5`);
      await page.evaluate(() => document.fonts.ready);
      // past the entrance, so that every button shows and every card is at home.
      await page.waitForTimeout(3100);
      // measured upright: the tilt and the bob move the card and its grip together.
      const upright = await page.addStyleTag({
        content:
          '.deck-rise{transform:none!important;transition:none!important}.deck-bob{animation:none!important}',
      });
      const found = await page.evaluate(() => {
        const problems = [];
        const all = [...document.querySelectorAll('.deck-grip, .deck-tool, .deck-chip')];
        for (const el of all) {
          const box = el.getBoundingClientRect();
          if (box.width < 43.5 || box.height < 43.5)
            problems.push(`${el.className}: ${box.width} by ${box.height}`);
        }
        const overlap = (a, b) =>
          a.left < b.right - 0.5 &&
          b.left < a.right - 0.5 &&
          a.top < b.bottom - 0.5 &&
          b.top < a.bottom - 0.5;
        document.querySelectorAll('.deck-slot').forEach((slot) => {
          const grip = slot.querySelector('.deck-grip').getBoundingClientRect();
          const card = slot.querySelector('.deck-card, .deck-tile');
          const box = card.getBoundingClientRect();
          const tag = card.querySelector('[data-tag]').localName;
          const off = [box.right - grip.right, grip.top - box.top];
          if (off.some((d) => Math.abs(d) > 1))
            problems.push(`grip of ${tag} ends ${off} from the corner`);
          const root = card.querySelector('[data-tag]').shadowRoot;
          if (!root) return;
          const marks = [
            ...root.querySelectorAll('button, input, textarea, select, a[href], [tabindex]'),
          ].map((e) => e.getBoundingClientRect());
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const range = document.createRange();
            range.selectNodeContents(walker.currentNode);
            if (
              walker.currentNode.textContent.trim() &&
              walker.currentNode.parentElement.localName !== 'style'
            )
              marks.push(...range.getClientRects());
          }
          if (marks.some((m) => m.width && overlap(m, grip)))
            problems.push(`something of ${tag} stands under the grip`);
        });
        return { count: all.length, problems };
      });
      const problems = [...found.problems];
      await upright.evaluate((node) => node.remove());
      const tab = name === 'webkit' ? 'Alt+Tab' : 'Tab';
      const places = () =>
        page.evaluate(() =>
          [...document.querySelectorAll('.deck-slot')]
            .map((s) => `${s.style.getPropertyValue('--x')} ${s.style.getPropertyValue('--y')}`)
            .join(),
        );
      const before = await places();
      // one walk by Tab alone: the marks of the panels and of every grip, and the controls of the fixtures.
      const keys = {
        input: ['a', 'ArrowLeft', 'ArrowRight', 'b'],
        button: ['Enter'],
        area: ['ArrowLeft', 'Enter'],
        region: ['ArrowDown', 'ArrowDown'],
      };
      const marks = [];
      const used = [];
      await page.locator('.deck-chip').focus();
      await page.keyboard.press(`Shift+${tab}`);
      for (let i = 0; i < 90; i++) {
        await page.keyboard.press(tab);
        await page.waitForTimeout(150);
        const stop = await page.evaluate(() => {
          let el = document.activeElement;
          while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
          const root = el.getRootNode();
          const host = root === document ? el : root.host;
          if (!document.querySelector('.deck-stage').contains(host)) return null;
          const style = getComputedStyle(el);
          return {
            name: el.className || el.id || el.localName,
            panel: root === document && /deck-(chip|tool|grip)/.test(el.className),
            fixture: root === document ? '' : `${host.localName} ${el.id || el.localName}`,
            kind: el.id || el.localName,
            inSwitch: !!el.closest?.('.deck-switch'),
            mark: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0,
          };
        });
        if (!stop) {
          if (i > 0) break;
          continue;
        }
        if (stop.panel) marks.push(stop);
        if (stop.fixture || stop.inSwitch) {
          used.push(stop.fixture || 'switch');
          for (const key of keys[stop.kind] ?? ['Enter']) await page.keyboard.press(key);
        }
      }
      const panels = await page.locator('.deck-grip, .deck-tool, .deck-chip').count();
      if (marks.length !== panels)
        problems.push(`Tab met ${marks.length} of ${panels} buttons, grips and the chip`);
      for (const mark of marks) if (!mark.mark) problems.push(`${mark.name} shows no focus mark`);
      const typed = await page.evaluate(
        () => document.querySelector('fx-controls').shadowRoot.querySelector('input').value,
      );
      if (typed !== 'ab') problems.push(`the field holds "${typed}"`);
      for (const fixture of [
        'fx-controls input',
        'fx-controls button',
        'fx-follow area',
        'fx-list button',
        'fx-scroll region',
        'switch',
      ])
        if (!used.includes(fixture)) problems.push(`Tab never reached ${fixture}`);
      if ((await places()) !== before) problems.push('a card moved while its controls were used');
      await context.close();
      return { targets: found.count, buttons: marks.length, used, problems };
    }, only);
    const problems = Object.entries(engines).flatMap(([e, r]) =>
      r.problems.map((p) => `${e} / ${p}`),
    );
    const record = {
      ...(await stamp('controls')),
      status: 'measured',
      story: 'US1.4',
      engines,
      problems,
    };
    console.log(`controls of the stage: ${problems.length} problems`);
    problems.forEach((p) => console.log(`  ${p}`));
    console.log(await writeRecord('controls-stage', record));
    process.exitCode = problems.length ? 1 : 0;
  } finally {
    local.close();
  }
};

/**
 * The segments of `price-toggle` (US2.3, `--target set`) at 240, 260 and 360 pixels, in each engine: each of the two
 * is a radio of 44 by 44 pixels to hit and drawn 40 high (D136); Tab meets one of them, the arrows, Home and End move
 * and choose, the chosen one is announced by `aria-checked`, the action is a target of 44 pixels, and a press on the
 * action sends `start`.
 */
const segments = async () => {
  const { buildSession, sessionPage } = await import('./lib.mjs');
  const local = await serveBuilt(
    await buildSession(['price-toggle']),
    [240, 260, 360].map((w) => ({
      path: `/segments-${w}.html`,
      html: sessionPage([{ tag: 'price-toggle', attributes: { monthly: '19', yearly: '190' } }], {
        width: w,
      }),
    })),
  );
  try {
    const engines = await eachEngine(async (name, browser) => {
      const problems = [];
      for (const w of [240, 260, 360]) {
        const context = await browser.newContext({ viewport: { width: w + 80, height: 800 } });
        const page = await context.newPage();
        await page.goto(`${local.origin}${base}/segments-${w}.html`);
        await page.waitForFunction(() => document.querySelector('price-toggle')?.shadowRoot);
        await page.evaluate(() => document.fonts.ready);
        const read = () =>
          page.evaluate(() => {
            const root = document.querySelector('price-toggle').shadowRoot;
            return [...root.querySelectorAll('[role="radio"]')].map((el) => {
              const box = el.getBoundingClientRect();
              const style = getComputedStyle(el);
              return {
                checked: el.getAttribute('aria-checked'),
                tabindex: el.tabIndex,
                width: Math.round(box.width * 10) / 10,
                height: Math.round(box.height * 10) / 10,
                drawn:
                  Math.round(
                    (box.height -
                      parseFloat(style.borderTopWidth) -
                      parseFloat(style.borderBottomWidth)) *
                      10,
                  ) / 10,
                focused: root.activeElement === el,
              };
            });
          });
        const first = await read();
        first.forEach((r, i) => {
          if (r.width < 43.5 || r.height < 43.5)
            problems.push(`${w}px segment ${i}: ${r.width} by ${r.height}`);
          if (r.drawn > 40.5) problems.push(`${w}px segment ${i}: drawn ${r.drawn}, not 40`);
        });
        if (first.filter((r) => r.tabindex === 0).length !== 1)
          problems.push(`${w}px: the segments are not one Tab stop`);
        // Tab from the start of the page reaches the chosen segment, then the action; Shift+Tab goes back.
        await page.keyboard.press('Tab');
        let now = await read();
        if (!now[0].focused) problems.push(`${w}px: Tab did not reach the chosen segment`);
        for (const [key, want] of [
          ['ArrowRight', 1],
          ['ArrowRight', 0],
          ['ArrowLeft', 1],
          ['Home', 0],
          ['End', 1],
        ]) {
          await page.keyboard.press(key);
          now = await read();
          if (now[want].checked !== 'true' || !now[want].focused)
            problems.push(`${w}px: ${key} did not choose and focus segment ${want}`);
          if (now.filter((r) => r.checked === 'true').length !== 1)
            problems.push(`${w}px: ${key} left more than one chosen`);
        }
        await page.keyboard.press('Tab');
        // WebKit on macOS skips a button in the Tab order unless the system asks for it; there the focus is put by hand.
        if (name === 'webkit')
          await page.evaluate(() =>
            document.querySelector('price-toggle').shadowRoot.querySelector('.cta .c-btn').focus(),
          );
        const action = await page.evaluate(() => {
          const el = document.querySelector('price-toggle').shadowRoot.querySelector('.cta .c-btn');
          const box = el.getBoundingClientRect();
          return {
            focused: document.querySelector('price-toggle').shadowRoot.activeElement === el,
            width: box.width,
            height: box.height,
          };
        });
        if (!action.focused) problems.push(`${w}px: Tab did not reach the action`);
        if (action.height < 43.5 || action.width < 43.5)
          problems.push(`${w}px: the action is ${action.width} by ${action.height}`);
        await page.evaluate(() => {
          window.__started = [];
          document
            .querySelector('price-toggle')
            .addEventListener('start', (e) => window.__started.push(e.detail));
        });
        await page.keyboard.press('Enter');
        const started = await page.evaluate(() => window.__started);
        if (started.length !== 1 || started[0].plan !== 'yearly' || started[0].price !== 190)
          problems.push(`${w}px: Enter on the action sent ${JSON.stringify(started)}`);
        await context.close();
      }
      return { problems };
    }, only);
    const problems = Object.entries(engines).flatMap(([e, r]) =>
      r.problems.map((p) => `${e} / ${p}`),
    );
    const record = {
      ...(await stamp('controls')),
      status: 'measured',
      story: 'US2.3',
      engines,
      problems,
    };
    console.log(`controls of the segments: ${problems.length} problems`);
    problems.forEach((p) => console.log(`  ${p}`));
    console.log(await writeRecord('controls-set', record));
    process.exitCode = problems.length ? 1 : 0;
  } finally {
    local.close();
  }
};

/**
 * The controls of the four widgets of section 02 (US2.4, `--target ask`) at 240, 260 and 360 pixels, in each engine:
 * the two radio groups of `slot-picker` (44 by 44 pixels, one Tab stop each, the keys choose and send `pick`); the
 * field of `waitlist-card` (44 pixels, refuses a bad address with `aria-invalid`, sends `join` on Enter); the buttons
 * of `poll-card` (44 pixels, a press votes once, marks the option and leaves the focus on it); and the switches of `consent-card` (the
 * row is the target, the locked one can be focused and does not turn, Space turns the others, the action sends `save`).
 */
const ask = async () => {
  const { buildSession, sessionPage } = await import('./lib.mjs');
  const tags = ['slot-picker', 'waitlist-card', 'poll-card', 'consent-card', 'otp-input'];
  const attributes = {
    'slot-picker': {
      zone: 'UTC',
      slots: JSON.stringify([
        { day: 'Mon 12', times: ['09:30', '11:00'] },
        { day: 'Tue 13', times: ['14:00', '15:00'] },
      ]),
    },
    'waitlist-card': {},
    'poll-card': { options: JSON.stringify(['Cats', 'Dogs']), votes: '[3,1]' },
    'consent-card': {},
    // a wait of one second, so that the resend is offered while the check runs (US2.5).
    'otp-input': { resend: '1', 'sent-to': '+420 ••• •• 21' },
  };
  const local = await serveBuilt(
    await buildSession(tags),
    [240, 260, 360].flatMap((w) =>
      tags.map((tag) => ({
        path: `/ask-${tag}-${w}.html`,
        html: sessionPage([{ tag, attributes: attributes[tag] }], { width: w }),
      })),
    ),
  );
  try {
    const engines = await eachEngine(async (name, browser) => {
      const problems = [];
      const pastes = new Set();
      // WebKit on macOS skips a button in the Tab order unless the system asks for it; Alt+Tab visits all.
      const tab = name === 'webkit' ? 'Alt+Tab' : 'Tab';
      for (const w of [240, 260, 360]) {
        for (const tag of tags) {
          const context = await browser.newContext({
            viewport: { width: w + 80, height: 800 },
            permissions: name === 'chromium' ? ['clipboard-read', 'clipboard-write'] : [],
          });
          const page = await context.newPage();
          await page.goto(`${local.origin}${base}/ask-${tag}-${w}.html`);
          await page.waitForFunction((t) => document.querySelector(t)?.shadowRoot, tag);
          await page.evaluate(() => document.fonts.ready);
          await page.evaluate((t) => {
            window.__events = [];
            const host = document.querySelector(t);
            ['pick', 'join', 'vote', 'save', 'complete', 'resend'].forEach((type) =>
              host.addEventListener(type, (e) => window.__events.push({ type, ...e.detail })),
            );
          }, tag);
          const sizes = (selector) =>
            page.evaluate(
              ([t, q]) =>
                [...document.querySelector(t).shadowRoot.querySelectorAll(q)].map((el) => {
                  const b = el.getBoundingClientRect();
                  return { w: Math.round(b.width * 10) / 10, h: Math.round(b.height * 10) / 10 };
                }),
              [tag, selector],
            );
          const events = () => page.evaluate(() => window.__events);
          const small = async (selector, label) =>
            (await sizes(selector)).forEach((b, i) => {
              if (b.w < 43.5 || b.h < 43.5)
                problems.push(`${w}px ${tag} ${label} ${i}: ${b.w} by ${b.h}`);
            });
          const read = (selector, attribute) =>
            page.evaluate(
              ([t, q, a]) =>
                [...document.querySelector(t).shadowRoot.querySelectorAll(q)].map((el) =>
                  a === 'text' ? el.textContent : el.getAttribute(a),
                ),
              [tag, selector, attribute],
            );
          const here = (selector) =>
            page.evaluate(
              ([t, q]) => {
                const root = document.querySelector(t).shadowRoot;
                return root.activeElement === root.querySelector(q);
              },
              [tag, selector],
            );
          if (tag === 'slot-picker') {
            await small('[role="radio"]', 'radio');
            const tabs = await read('.days [role="radio"]', 'tabindex');
            if (tabs.filter((t) => t === '0').length !== 1)
              problems.push(`${w}px: days are not one Tab stop`);
            await page.keyboard.press(tab);
            if (!(await here('.days [role="radio"]')))
              problems.push(`${w}px: Tab did not reach the days`);
            await page.keyboard.press('ArrowRight');
            const days = await read('.days [role="radio"]', 'aria-checked');
            if (days[1] !== 'true') problems.push(`${w}px: ArrowRight did not choose the next day`);
            const caption = (await read('.caption', 'text'))[0];
            if (!/Tue 13, 14:00 UTC/.test(caption))
              problems.push(`${w}px: caption is "${caption}"`);
            await page.keyboard.press(tab);
            await page.keyboard.press('End');
            const times = await read('.times [role="radio"]', 'aria-checked');
            if (times[1] !== 'true') problems.push(`${w}px: End did not choose the last time`);
            const sent = await events();
            if (sent.length !== 2 || sent[1].time !== '15:00' || sent[1].day !== 'Tue 13')
              problems.push(`${w}px: pick sent ${JSON.stringify(sent)}`);
          }
          if (tag === 'waitlist-card') {
            await small('input', 'field');
            await small('.cta .c-btn', 'action');
            await page.keyboard.press(tab);
            if (!(await here('input'))) problems.push(`${w}px: Tab did not reach the field`);
            await page.keyboard.type('ada@');
            await page.keyboard.press('Enter');
            if ((await read('input', 'aria-invalid'))[0] !== 'true')
              problems.push(`${w}px: a bad address is not marked`);
            const error = (await read('.c-error', 'text'))[0];
            if (!error) problems.push(`${w}px: no reason is given`);
            await page.keyboard.type('example.com');
            await page.keyboard.press('Enter');
            const sent = await events();
            if (sent.length !== 1 || sent[0].email !== 'ada@example.com')
              problems.push(`${w}px: join sent ${JSON.stringify(sent)}`);
          }
          if (tag === 'poll-card') {
            await small('button.opt', 'option');
            await page.keyboard.press(tab);
            if (!(await here('button.opt'))) problems.push(`${w}px: Tab did not reach the options`);
            await page.keyboard.press('Space');
            const sent = await events();
            if (sent.length !== 1 || sent[0].index !== 0)
              problems.push(`${w}px: vote sent ${JSON.stringify(sent)}`);
            // as on the board (D232): the options stay buttons, the pressed one keeps the focus and is marked, and a
            // second press changes nothing.
            if (!(await here('button.opt')))
              problems.push(`${w}px: the focus left the pressed option`);
            if ((await read('button.opt', 'class')).filter((c) => c.includes('mine')).length !== 1)
              problems.push(`${w}px: the vote is not marked once`);
            if ((await read('button.opt', 'aria-disabled')).some((a) => a !== 'true'))
              problems.push(`${w}px: an option still offers a vote`);
            if ((await read('button.opt .c-vh', 'text')).join('').trim() !== 'your vote')
              problems.push(`${w}px: the vote is not named to a screen reader`);
            await page.keyboard.press('Space');
            if ((await events()).length !== 1) problems.push(`${w}px: a second press voted again`);
          }
          if (tag === 'consent-card') {
            await small('[role="switch"]', 'switch');
            await small('.cta .c-btn', 'action');
            await page.keyboard.press(tab);
            if (!(await here('[role="switch"]')))
              problems.push(`${w}px: Tab did not reach the locked switch`);
            await page.keyboard.press('Space');
            if ((await read('[role="switch"]', 'aria-checked'))[0] !== 'true')
              problems.push(`${w}px: the locked switch turned`);
            await page.keyboard.press(tab);
            await page.keyboard.press('Space');
            const on = await read('[role="switch"]', 'aria-checked');
            if (on[1] !== 'true') problems.push(`${w}px: Space did not turn the switch`);
            await page.keyboard.press(tab);
            await page.keyboard.press(tab);
            await page.keyboard.press('Enter');
            const sent = await events();
            const choices = sent[0]?.choices;
            if (
              sent.length !== 1 ||
              !choices ||
              !choices.essential ||
              !choices.analytics ||
              choices.marketing
            )
              problems.push(`${w}px: save sent ${JSON.stringify(sent)}`);
          }
          if (tag === 'otp-input') {
            const digits = () => read('.c-code span', 'text').then((cells) => cells.join('|'));
            await small('input', 'field');
            await small('.cta .c-btn', 'action');
            await page.keyboard.press(tab);
            if (!(await here('input'))) problems.push(`${w}px: Tab did not reach the field`);
            // a press on the cell that takes the next digit reaches the field under it (D229).
            await page.evaluate(() =>
              document.querySelector('otp-input').shadowRoot.querySelector('input').blur(),
            );
            const nextCell = await page.locator('otp-input .c-code span.on').boundingBox();
            await page.mouse.click(
              nextCell.x + nextCell.width / 2,
              nextCell.y + nextCell.height / 2,
            );
            if (!(await here('input')))
              problems.push(`${w}px: a press on the active cell did not focus the field`);
            if ((await read('input', 'inputmode'))[0] !== 'numeric')
              problems.push(`${w}px: the field is not numeric`);
            if ((await read('input', 'autocomplete'))[0] !== 'one-time-code')
              problems.push(`${w}px: the field does not offer a one-time code`);
            if ((await read('.cta .c-btn', 'aria-disabled'))[0] !== 'true')
              problems.push(`${w}px: the action is available before the code is whole`);
            await page.keyboard.type('4a1');
            if ((await digits()) !== '4|1||||')
              problems.push(`${w}px: typing gave ${await digits()}`);
            await page.keyboard.press('Backspace');
            if ((await digits()) !== '4|||||')
              problems.push(`${w}px: Backspace gave ${await digits()}`);
            // a paste in this engine: spaces, letters and more digits than cells (AC-05, C07). The clipboard of the
            // system first, with the real key; where the engine does not give the page its clipboard, the paste event
            // is made by hand with the engine's own DataTransfer, and the record says which one it was.
            const clip = ' 12 ab 34 56 789 ';
            let how = 'clipboard';
            const written = await page
              .evaluate(
                (text) =>
                  window.navigator.clipboard.writeText(text).then(
                    () => true,
                    () => false,
                  ),
                clip,
              )
              .catch(() => false);
            if (written) await page.keyboard.press('ControlOrMeta+V');
            if (!written || (await digits()) !== '1|2|3|4|5|6') {
              how = 'event';
              await page.evaluate(
                ([t, text]) => {
                  const field = document.querySelector(t).shadowRoot.querySelector('input');
                  const data = new window.DataTransfer();
                  data.setData('text/plain', text);
                  const event = new window.ClipboardEvent('paste', {
                    bubbles: true,
                    cancelable: true,
                  });
                  Object.defineProperty(event, 'clipboardData', { value: data });
                  field.dispatchEvent(event);
                },
                [tag, clip],
              );
            }
            pastes.add(how);
            if ((await digits()) !== '1|2|3|4|5|6')
              problems.push(`${w}px: paste (${how}) gave ${await digits()}`);
            let sent = await events();
            if (sent.length !== 1 || sent[0].type !== 'complete' || sent[0].code !== '123456')
              problems.push(`${w}px: complete sent ${JSON.stringify(sent)}`);
            if ((await read('.cta .c-btn', 'aria-disabled'))[0] === 'true')
              problems.push(`${w}px: the action is unavailable with a whole code`);
            await page.keyboard.press('Enter');
            sent = await events();
            if (sent.length !== 2 || sent[1].code !== '123456')
              problems.push(`${w}px: Enter sent ${JSON.stringify(sent)}`);
            // the code is not in any attribute of the card (B07).
            const leaked = await page.evaluate((t) => {
              const host = document.querySelector(t);
              return [host, ...host.shadowRoot.querySelectorAll('*')].flatMap((el) =>
                el.getAttributeNames().filter((n) => /123456/.test(el.getAttribute(n))),
              );
            }, tag);
            if (leaked.length) problems.push(`${w}px: the code is in the attribute ${leaked}`);
            // a click on the first cell must not put the next digit in the middle: the code stays whole and unsent.
            const first = await page.evaluate((t) => {
              const b = document
                .querySelector(t)
                .shadowRoot.querySelector('.c-code span')
                .getBoundingClientRect();
              return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
            }, tag);
            await page.mouse.click(first.x, first.y);
            await page.keyboard.type('9');
            if ((await digits()) !== '1|2|3|4|5|6' || (await events()).length !== 2)
              problems.push(`${w}px: a click on a cell and a digit gave ${await digits()}`);
            await page.keyboard.press('Backspace');
            if ((await digits()) !== '1|2|3|4|5|')
              problems.push(`${w}px: Backspace after a click gave ${await digits()}`);
            await page.keyboard.type('6');
            sent = await events();
            if (sent.length !== 3 || sent[2].code !== '123456')
              problems.push(`${w}px: the last digit sent ${JSON.stringify(sent.slice(2))}`);
            // a keyboard that composes (Chromium can say so to the page): the cells show the digit at once, the field
            // is left alone, and the code is taken when the composition is done.
            if (name === 'chromium') {
              await page.keyboard.press('Backspace');
              await page.keyboard.press('Backspace');
              await page.keyboard.press('Backspace');
              await page.keyboard.press('Backspace');
              await page.keyboard.press('Backspace');
              await page.keyboard.press('Backspace');
              const cdp = await context.newCDPSession(page);
              await cdp.send('Input.imeSetComposition', {
                text: '7',
                selectionStart: 1,
                selectionEnd: 1,
              });
              if ((await digits()) !== '7|||||')
                problems.push(`${w}px: composing drew ${await digits()}`);
              await cdp.send('Input.insertText', { text: '7' });
              if ((await digits()) !== '7|||||')
                problems.push(`${w}px: composed gave ${await digits()}`);
            } else {
              await page.keyboard.press('ControlOrMeta+A');
              await page.keyboard.press('Backspace');
              await page.keyboard.insertText('9');
              if ((await digits()).split('|')[0] !== '9')
                problems.push(`${w}px: insertText gave ${await digits()}`);
            }
            // the resend appears when the wait is over, is sent on a press, and the focus goes back to the field.
            await page.waitForFunction(
              (t) => document.querySelector(t).shadowRoot.querySelector('.foot .c-btn'),
              tag,
              { timeout: 4000 },
            );
            await small('.foot .c-btn', 'resend');
            const before = (await events()).length;
            await page.evaluate(
              (t) => document.querySelector(t).shadowRoot.querySelector('.foot .c-btn').click(),
              tag,
            );
            sent = await events();
            if (sent.length !== before + 1 || sent[before].type !== 'resend')
              problems.push(`${w}px: resend sent ${JSON.stringify(sent.slice(before))}`);
            if (!(await here('input')))
              problems.push(`${w}px: the focus did not go back to the field`);
            if ((await sizes('.foot .c-btn')).length)
              problems.push(`${w}px: the resend stays during the new wait`);
            // the new code replaces the old one, which the resend left selected.
            await page.keyboard.type('654321');
            sent = await events();
            if (
              sent[sent.length - 1].type !== 'complete' ||
              sent[sent.length - 1].code !== '654321'
            )
              problems.push(`${w}px: the new code sent ${JSON.stringify(sent.slice(-1))}`);
          }
          await context.close();
        }
      }
      return { problems, paste: [...pastes] };
    }, only);
    const problems = Object.entries(engines).flatMap(([e, r]) =>
      r.problems.map((p) => `${e} / ${p}`),
    );
    const record = {
      ...(await stamp('controls')),
      status: 'measured',
      story: 'US2.4 and US2.5',
      engines,
      problems,
    };
    console.log(`controls of section 02: ${problems.length} problems`);
    problems.forEach((p) => console.log(`  ${p}`));
    console.log(await writeRecord('controls-ask', record));
    process.exitCode = problems.length ? 1 : 0;
  } finally {
    local.close();
  }
};

/**
 * The controls of the three widgets of section 03 (US2.6, `--target sell`) at 240, 260 and 360 pixels, in each engine:
 * the two buttons of `cart-chip` (44 pixels, met by Tab, Enter and Space step, the limits are said and do nothing,
 * `change` carries a number, the focus stays); `launch-countdown` and `testimonial-card` hold no control.
 */
const sell = async () => {
  const { buildSession, sessionPage } = await import('./lib.mjs');
  const tags = ['cart-chip', 'launch-countdown', 'testimonial-card'];
  const widths = [240, 260, 360];
  const local = await serveBuilt(
    await buildSession(tags),
    widths.flatMap((w) =>
      tags.map((tag) => ({
        path: `/sell-${tag}-${w}.html`,
        html: sessionPage([{ tag, attributes: tag === 'cart-chip' ? { max: '3' } : {} }], {
          width: w,
        }),
      })),
    ),
  );
  try {
    const engines = await eachEngine(async (name, browser) => {
      const problems = [];
      const tabKey = name === 'webkit' ? 'Alt+Tab' : 'Tab';
      for (const w of widths) {
        for (const tag of tags) {
          const context = await browser.newContext({ viewport: { width: w + 80, height: 800 } });
          const page = await context.newPage();
          await page.goto(`${local.origin}${base}/sell-${tag}-${w}.html`);
          await page.waitForFunction((t) => document.querySelector(t)?.shadowRoot, tag);
          await page.evaluate(() => document.fonts.ready);
          const found = await page.evaluate(
            (t) =>
              [
                ...document
                  .querySelector(t)
                  .shadowRoot.querySelectorAll('button, input, a[href], [tabindex]'),
              ].map((e) => {
                const r = e.getBoundingClientRect();
                return { name: e.getAttribute('aria-label'), w: r.width, h: r.height };
              }),
            tag,
          );
          if (tag !== 'cart-chip') {
            if (found.length) problems.push(`${w}px ${tag}: holds ${found.length} controls`);
            await context.close();
            continue;
          }
          found
            .filter((f) => f.w < 44 || f.h < 44)
            .forEach((f) => problems.push(`${w}px: ${f.name} is ${f.w}x${f.h}`));
          if (found.length !== 2) problems.push(`${w}px: ${found.length} targets, not 2`);
          await page.evaluate(() => {
            window.__events = [];
            document
              .querySelector('cart-chip')
              .addEventListener('change', (e) => window.__events.push(e.detail?.qty));
          });
          const state = () =>
            page.evaluate(() => {
              const root = document.querySelector('cart-chip').shadowRoot;
              return {
                qty: root.querySelector('output').textContent,
                focused: root.activeElement?.getAttribute('aria-label') ?? '',
                off: [...root.querySelectorAll('button')].map((b) =>
                  b.getAttribute('aria-disabled'),
                ),
                events: window.__events,
              };
            });
          await page.keyboard.press(tabKey);
          if ((await state()).focused !== 'One less') problems.push(`${w}px: Tab missed One less`);
          await page.keyboard.press(tabKey);
          if ((await state()).focused !== 'One more') problems.push(`${w}px: Tab missed One more`);
          await page.keyboard.press('Enter');
          await page.keyboard.press('Space');
          let now = await state();
          if (now.qty !== '3' || now.off[1] !== 'true' || now.focused !== 'One more')
            problems.push(`${w}px: after Enter and Space ${JSON.stringify(now)}`);
          if (JSON.stringify(now.events) !== '[3]')
            problems.push(`${w}px: change sent ${JSON.stringify(now.events)}`);
          await page.locator('cart-chip button').first().click();
          await page.locator('cart-chip button').first().click();
          await page.locator('cart-chip button').first().click();
          await page.locator('cart-chip button').first().click({ force: true });
          now = await state();
          if (now.qty !== '0' || now.off[0] !== 'true' || now.events.join() !== '3,2,1,0')
            problems.push(`${w}px: at the lower limit ${JSON.stringify(now)}`);
          await context.close();
        }
      }
      return { problems };
    }, only);
    const problems = Object.entries(engines).flatMap(([e, r]) =>
      r.problems.map((p) => `${e} / ${p}`),
    );
    const record = {
      ...(await stamp('controls')),
      status: 'measured',
      story: 'US2.6',
      engines,
      problems,
    };
    console.log(`controls of section 03: ${problems.length} problems`);
    problems.forEach((p) => console.log(`  ${p}`));
    console.log(await writeRecord('controls-sell', record));
    process.exitCode = problems.length ? 1 : 0;
  } finally {
    local.close();
  }
};

/**
 * The two widgets of US2.7 (`--target media`) on a session page, in each engine: the divider and the seek bar by the
 * keys and the mouse, and by an emulated touch in Chromium (a vertical swipe scrolls the page and takes the drag
 * back); the values of `split` at and past the ends; no request for the clip before the first press; `play`, `pause`
 * and `ended`; a missing clip says so and a new press asks again; the template does nothing; a removed element stops.
 */
const media = async () => {
  const { buildSession, sessionPage } = await import('./lib.mjs');
  const clip = `${base}/audio/t-rex-roar.mp3`;
  const tags = ['before-after', 'audio-clip'];
  const widths = [240, 260, 360];
  const colours = ['#c2185b', '#0277bd'];
  const picture = (slot, colour) =>
    `<img slot="${slot}" alt="" src="data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="${colour}"/></svg>`)}">`;
  const items = [
    { tag: 'before-after' },
    { tag: 'audio-clip', attributes: { src: clip, label: 'T-rex roar' } },
  ];
  const pages = widths.map((w) => ({
    path: `/media-${w}.html`,
    html: sessionPage(items, { width: w }).replace(
      '<script src',
      '<div style="height:1600px"></div><script src',
    ),
  }));
  pages.push({
    path: '/media-states.html',
    html: sessionPage([
      { tag: 'before-after', attributes: { split: '-5' } },
      { tag: 'before-after', attributes: { split: '140' } },
      { tag: 'before-after', attributes: { split: 'half' } },
      { tag: 'audio-clip' },
      { tag: 'audio-clip', attributes: { src: `${base}/audio/no-such.mp3` } },
    ]).replace(
      '<before-after split="-5"></before-after>',
      `<before-after split="-5">${picture('before', colours[0])}${picture('after', colours[1])}</before-after>`,
    ),
  });
  const local = await serveBuilt(await buildSession(tags), pages);
  try {
    const engines = await eachEngine(async (name, browser) => {
      const problems = [];
      const seen = {};
      const expect = (ok, text) => ok || problems.push(text);
      const tabKey = name === 'webkit' ? 'Alt+Tab' : 'Tab';
      const open = async (path, viewport, options = {}) => {
        const context = await browser.newContext({ viewport, deviceScaleFactor: 2, ...options });
        const page = await context.newPage();
        const asked = [];
        page.on(
          'request',
          (r) => r.url().endsWith('.mp3') && asked.push(r.headers().range ?? 'whole'),
        );
        page.on('pageerror', (e) => problems.push(String(e)));
        await page.goto(`${local.origin}${base}/${path}`);
        await page.waitForFunction(() => document.querySelector('audio-clip')?.shadowRoot);
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => {
          window.__events = [];
          ['change', 'play', 'pause', 'ended'].forEach((type) =>
            document.addEventListener(type, (e) => {
              const tag = e.target.localName;
              if (tag === 'before-after' || tag === 'audio-clip')
                window.__events.push(type === 'change' ? e.detail.split : type);
            }),
          );
        });
        return { context, page, asked };
      };
      const events = (page) => page.evaluate(() => window.__events.splice(0));
      const value = (page, tag) =>
        page.evaluate(
          (t) => Number(document.querySelector(t).shadowRoot.querySelector('input').value),
          tag,
        );
      const clipState = (page, index = 0) =>
        page.evaluate((i) => {
          const root = document.querySelectorAll('audio-clip')[i].shadowRoot;
          return {
            button: root.querySelector('button').getAttribute('aria-label'),
            line: root.querySelector('.length').textContent,
            lit: root.querySelectorAll('.bar.on').length,
            status: root.querySelector('[role="status"]').textContent,
            spoken: root.querySelector('input').getAttribute('aria-valuetext'),
          };
        }, index);

      for (const w of widths) {
        const { context, page, asked } = await open(`media-${w}.html`, {
          width: w + 80,
          height: 800,
        });
        const sizes = await page.evaluate(() =>
          ['.cmp', '.wave', '.play'].map((s) => {
            const tag = s === '.cmp' ? 'before-after' : 'audio-clip';
            const r = document
              .querySelector(tag)
              .shadowRoot.querySelector(s)
              .getBoundingClientRect();
            return { s, w: r.width, h: r.height };
          }),
        );
        sizes
          .filter((s) => s.w < 44 || s.h < 44)
          .forEach((s) => problems.push(`${w}px: ${s.s} is ${s.w}x${s.h}`));

        // the instance with the clip, as the gallery shows it: before the first press and after a pause.
        const shoot = async (state) => {
          if (w !== 360) return;
          await mkdir(`${session}/captures/us2.7`, { recursive: true });
          await page.evaluate(() => {
            let el = document.activeElement;
            while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
            el?.blur();
          });
          await page
            .locator('audio-clip')
            .screenshot({ path: `${session}/captures/us2.7/clip-${state}-${name}.png` });
        };
        await shoot('unread');

        // the keys of the divider.
        await page.keyboard.press(tabKey);
        await page.keyboard.press('ArrowRight');
        expect((await value(page, 'before-after')) === 51, `${w}px: ArrowRight gave no 51`);
        await page.keyboard.press('Home');
        expect((await value(page, 'before-after')) === 10, `${w}px: Home gave no 10`);
        await page.keyboard.press('End');
        expect((await value(page, 'before-after')) === 90, `${w}px: End gave no 90`);
        const spoken = await page.evaluate(() =>
          document
            .querySelector('before-after')
            .shadowRoot.querySelector('input')
            .getAttribute('aria-valuetext'),
        );
        expect(spoken === 'Before 90 percent', `${w}px: spoken ${spoken}`);
        let sent = await events(page);
        expect(sent.join() === '51,10,90', `${w}px: change sent ${sent.join()}`);
        const outline = await page.evaluate(
          () =>
            getComputedStyle(
              document.querySelector('before-after').shadowRoot.querySelector('.cmp'),
            ).outlineStyle,
        );
        expect(outline === 'solid', `${w}px: no focus mark on the picture`);

        // the drag of the divider, also past the edge.
        const box = await page.locator('before-after .cmp').boundingBox();
        const y = box.y + box.height / 3;
        await page.mouse.move(box.x + box.width * 0.25, y);
        await page.mouse.down();
        expect((await value(page, 'before-after')) === 25, `${w}px: a press at 25% gave no 25`);
        await page.mouse.move(box.x + box.width * 0.75, y, { steps: 5 });
        expect((await value(page, 'before-after')) === 75, `${w}px: a drag to 75% gave no 75`);
        await page.mouse.move(box.x + box.width + 30, y + 250, { steps: 5 });
        expect((await value(page, 'before-after')) === 90, `${w}px: past the edge gave no 90`);
        await page.mouse.up();
        await events(page);

        // the clip: nothing is asked for before the first press.
        expect(asked.length === 0, `${w}px: the clip was asked before a press`);
        await page.keyboard.press(tabKey);
        const bar = await page.evaluate(
          () => document.querySelector('audio-clip').shadowRoot.activeElement?.type,
        );
        if (bar !== 'range') {
          await page.locator('audio-clip input').focus();
        }
        await page.keyboard.press('ArrowRight');
        await page.keyboard.press('ArrowRight');
        let state = await clipState(page);
        expect(state.lit === 2, `${w}px: two arrows lit ${state.lit} bars`);
        await page.keyboard.press('Home');
        expect(asked.length === 0, `${w}px: the seek bar asked for the clip`);
        await page.locator('audio-clip .play').click();
        await page
          .waitForFunction(() => window.__events.includes('play'), null, {
            timeout: 5000,
          })
          .catch(() => problems.push(`${w}px: the clip did not play`));
        // the script makes no sound (`launchSilent`); only WebKit shows that on the element.
        if (name === 'webkit') {
          const muted = await page.evaluate(
            () => document.querySelector('audio-clip').shadowRoot.querySelector('audio').muted,
          );
          expect(muted, `${w}px: WebKit plays the clip aloud`);
        }
        await page.locator('audio-clip .play').click();
        await page
          .waitForFunction(() => window.__events.includes('pause'), null, {
            timeout: 5000,
          })
          .catch(() => problems.push(`${w}px: the clip did not pause`));
        state = await clipState(page);
        expect(state.button === 'Play the clip', `${w}px: after pause ${state.button}`);
        expect(state.line === '0:02 clip', `${w}px: the line is ${state.line}`);
        await shoot('paused');
        await page.locator('audio-clip .play').click();
        await page
          .waitForFunction(() => window.__events.includes('ended'), null, {
            timeout: 8000,
          })
          .catch(() => problems.push(`${w}px: the clip did not end`));
        state = await clipState(page);
        sent = await events(page);
        expect(sent.join() === 'play,pause,play,ended', `${w}px: sent ${sent.join()}`);
        expect(state.lit === 32, `${w}px: at the end ${state.lit} bars`);
        // a seek by a press on the bars.
        const wave = await page.locator('audio-clip .wave').boundingBox();
        await page.mouse.click(wave.x + wave.width * 0.5, wave.y + wave.height / 2);
        state = await clipState(page);
        expect(state.lit === 16, `${w}px: a press in the middle lit ${state.lit}`);
        // one load after the press; WebKit asks for the first two bytes before it asks for the file.
        const loads = asked.filter((range) => range !== 'bytes=0-1');
        expect(loads.length === 1, `${w}px: the clip was loaded ${loads.length} times: ${asked}`);
        seen[`${w}px`] = { asked: [...asked], spoken: state.spoken, line: state.line };

        // the removed element stops.
        await page.locator('audio-clip .play').click();
        await page
          .waitForFunction(() => window.__events.includes('play'), null, {
            timeout: 5000,
          })
          .catch(() => problems.push(`${w}px: the clip did not play again`));
        const stopped = await page.evaluate(async () => {
          const host = document.querySelector('audio-clip');
          const sound = host.shadowRoot.querySelector('audio');
          host.remove();
          await new Promise((done) => setTimeout(done, 100));
          return sound.paused && !sound.hasAttribute('src');
        });
        expect(stopped, `${w}px: the removed element still plays`);
        await context.close();
      }

      const { context, page, asked } = await open('media-states.html', {
        width: 480,
        height: 900,
      });
      const splits = await page.evaluate(() =>
        [...document.querySelectorAll('before-after')].map((e) =>
          Number(e.shadowRoot.querySelector('input').value),
        ),
      );
      expect(splits.join() === '10,90,50', `split of -5, 140 and a word: ${splits.join()}`);
      // the pictures of the page fill the slots, and a drag over them moves the divider.
      const pictures = await page.evaluate(() => {
        const host = document.querySelector('before-after');
        const cmp = host.shadowRoot.querySelector('.cmp').getBoundingClientRect();
        return [...host.querySelectorAll('img')].map((img) => {
          const r = img.getBoundingClientRect();
          return Math.round(r.width - cmp.width) === 0 && Math.round(r.height - cmp.height) === 0;
        });
      });
      expect(pictures.join() === 'true,true', `the pictures do not fill the slots: ${pictures}`);
      const first = await page.locator('before-after .cmp').first().boundingBox();
      await page.mouse.move(first.x + first.width * 0.3, first.y + 40);
      await page.mouse.down();
      await page.mouse.move(first.x + first.width * 0.6, first.y + 40, { steps: 5 });
      await page.mouse.up();
      const moved = await value(page, 'before-after');
      expect(moved === 60, `a drag over a picture gave ${moved}`);
      await page.evaluate(() => document.activeElement?.blur());
      await mkdir(`${session}/captures/us2.7`, { recursive: true });
      await page
        .locator('before-after')
        .first()
        .screenshot({ path: `${session}/captures/us2.7/pictures-${name}.png` });

      // the template: the button and the bars do nothing.
      const template = await clipState(page, 0);
      await page.locator('audio-clip .play').first().click({ force: true });
      const bars = await page.locator('audio-clip .wave').first().boundingBox();
      await page.mouse.click(bars.x + 4, bars.y + bars.height / 2);
      const after = await clipState(page, 0);
      expect(
        JSON.stringify(after) === JSON.stringify(template) && template.lit === 13,
        `the template changed: ${JSON.stringify(after)}`,
      );
      expect(asked.length === 0, 'the page of states asked for a clip before a press');

      // a missing clip.
      const play = page.locator('audio-clip .play').nth(1);
      for (const times of [1, 2]) {
        await play.click();
        await page
          .waitForFunction(
            () =>
              document.querySelectorAll('audio-clip')[1].shadowRoot.querySelector('.length')
                .textContent === 'clip unavailable',
            null,
            { timeout: 5000 },
          )
          .catch(() => problems.push(`press ${times}: no line for a missing clip`));
        await page.waitForTimeout(300);
        const state = await clipState(page, 1);
        expect(
          state.button === 'Play the clip' && state.status === 'clip unavailable',
          `press ${times} on a missing clip: ${JSON.stringify(state)}`,
        );
      }
      seen.missing = { asked: asked.length };
      expect(asked.length >= 2, `a new press asked ${asked.length} times in all`);
      await context.close();

      // a right-to-left page: the divider still goes the way of the arrow, as it is drawn from the left.
      const rtl = await open('media-360.html', { width: 440, height: 800 });
      await rtl.page.evaluate(() => (document.documentElement.dir = 'rtl'));
      await rtl.page.locator('before-after input').focus();
      await rtl.page.keyboard.press('ArrowRight');
      const turned = await value(rtl.page, 'before-after');
      expect(turned === 51, `ArrowRight on a right-to-left page gave ${turned}`);
      await rtl.context.close();

      // touch: Chromium only can send a real one.
      if (name === 'chromium') {
        const { context, page } = await open(
          'media-360.html',
          { width: 440, height: 700 },
          { hasTouch: true },
        );
        const cdp = await context.newCDPSession(page);
        const swipe = async (from, dx, dy) => {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
          for (let i = 1; i <= 10; i++) {
            await cdp.send('Input.dispatchTouchEvent', {
              type: 'touchMove',
              touchPoints: [{ x: from.x + (dx * i) / 10, y: from.y + (dy * i) / 10 }],
            });
            await page.waitForTimeout(16);
          }
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await page.waitForTimeout(400);
        };
        for (const [tag, selector] of [
          ['before-after', '.cmp'],
          ['audio-clip', '.wave'],
        ]) {
          await page.evaluate(() => window.scrollTo(0, 0));
          const box = await page.locator(`${tag} ${selector}`).boundingBox();
          const from = { x: box.x + box.width * 0.25, y: box.y + box.height / 2 };
          await swipe(from, box.width * 0.5, 0);
          const across = await value(page, tag);
          expect(
            tag === 'before-after' ? across === 75 : across === 24,
            `touch across ${tag}: ${across}`,
          );
          await swipe({ x: box.x + box.width * 0.1, y: from.y }, 0, -150);
          const down = await value(page, tag);
          const scrolled = await page.evaluate(() => window.scrollY);
          expect(scrolled > 0, `a vertical swipe on ${tag} did not scroll the page`);
          expect(down === across, `a vertical swipe on ${tag} moved ${across} to ${down}`);
          seen[`touch ${tag}`] = { across, down, scrolled };
        }
        await context.close();
      }
      return { seen, problems };
    }, only);
    const problems = Object.entries(engines).flatMap(([e, r]) =>
      r.problems.map((p) => `${e} / ${p}`),
    );
    const record = {
      ...(await stamp('controls')),
      status: 'measured',
      story: 'US2.7',
      engines,
      problems,
    };
    console.log(`controls of the media pair: ${problems.length} problems`);
    problems.forEach((p) => console.log(`  ${p}`));
    console.log(await writeRecord('controls-media', record));
    process.exitCode = problems.length ? 1 : 0;
  } finally {
    local.close();
  }
};

/**
 * The controls of the two widgets of US2.8 (`--target build`) at 240, 260 and 360 pixels, in each engine: the tabs of
 * `copy-command` (targets of 44 pixels, the arrows, Home and End, the panel names its tab), its button with a
 * clipboard that takes, refuses and is missing (on the last two the line is selected, one line says to copy by hand
 * and the button claims nothing), the two buttons of `recipe-scale`, and `contrast-check`, which holds no control.
 * The states are captured to `captures/us2.8/`.
 */
const buildSection = async () => {
  const { buildSession, sessionPage } = await import('./lib.mjs');
  const tags = ['copy-command', 'contrast-check', 'recipe-scale'];
  const widths = [240, 260, 360];
  const failing = { fg: '#777777', bg: '#FFFFFF' };
  const local = await serveBuilt(await buildSession(tags), [
    ...widths.flatMap((w) =>
      tags.map((tag) => ({
        path: `/build-${tag}-${w}.html`,
        html: sessionPage([{ tag, attributes: {} }], { width: w }),
      })),
    ),
    {
      path: '/build-failing.html',
      html: sessionPage([{ tag: 'contrast-check', attributes: failing }], { width: 260 }),
    },
  ]);
  await mkdir(`${session}/captures/us2.8`, { recursive: true });
  try {
    const engines = await eachEngine(async (name, browser) => {
      const problems = [];
      const tabKey = name === 'webkit' ? 'Alt+Tab' : 'Tab';
      const open = async (path, tag, clipboard) => {
        const context = await browser.newContext({
          viewport: { width: 440, height: 800 },
          deviceScaleFactor: 2,
        });
        if (clipboard) await context.addInitScript(copyModes[clipboard]);
        const page = await context.newPage();
        await page.goto(`${local.origin}${base}${path}`);
        await page.waitForFunction((t) => document.querySelector(t)?.shadowRoot, tag);
        await page.evaluate(() => document.fonts.ready);
        return { context, page };
      };
      const shot = (page, tag, state) =>
        page.locator(tag).screenshot({ path: `${session}/captures/us2.8/${state}-${name}.png` });
      const boxes = (page, tag) =>
        page.evaluate(
          (t) =>
            [
              ...document
                .querySelector(t)
                .shadowRoot.querySelectorAll('button, input, [tabindex]:not([tabindex="-1"])'),
            ].map((e) => {
              const r = e.getBoundingClientRect();
              return {
                name: e.getAttribute('aria-label') || e.textContent,
                w: r.width,
                h: r.height,
              };
            }),
          tag,
        );
      for (const w of widths) {
        for (const tag of tags) {
          const { context, page } = await open(`/build-${tag}-${w}.html`, tag);
          const found = await boxes(page, tag);
          found
            .filter((f) => f.w < 43.5 || f.h < 43.5)
            .forEach((f) => problems.push(`${w}px ${tag}: ${f.name} is ${f.w}x${f.h}`));
          const count = { 'copy-command': 5, 'contrast-check': 0, 'recipe-scale': 2 }[tag];
          if (found.length !== count)
            problems.push(`${w}px ${tag}: ${found.length} targets, not ${count}`);
          await context.close();
        }
        // the tabs and the button, by the keyboard.
        for (const mode of ['ok', 'denied', 'missing']) {
          const { context, page } = await open(
            `/build-copy-command-${w}.html`,
            'copy-command',
            mode,
          );
          await page.evaluate(() => {
            window.__events = [];
            document
              .querySelector('copy-command')
              .addEventListener('copy', (e) => window.__events.push(e.detail));
          });
          const state = () =>
            page.evaluate(() => {
              const root = document.querySelector('copy-command').shadowRoot;
              const line = root.querySelector('input');
              const hint = root.querySelector('[role=status]');
              const focused = root.activeElement;
              const panel = root.querySelector('[role=tabpanel]');
              return {
                focused: focused?.matches('input') ? 'line' : (focused?.textContent ?? ''),
                command: line.value,
                selected: line.value.slice(line.selectionStart, line.selectionEnd),
                button: root.querySelector('.c-btn').textContent,
                hint: hint.textContent,
                shown: hint.getBoundingClientRect().width > 1,
                named:
                  root.getElementById(panel.getAttribute('aria-labelledby'))?.textContent ?? '',
                events: window.__events,
              };
            });
          await page.keyboard.press(tabKey);
          if ((await state()).focused !== 'npm') problems.push(`${w}px: Tab missed the tabs`);
          for (const [key, tab, command] of [
            ['ArrowRight', 'pnpm', 'pnpm add ecmact'],
            ['End', 'bun', 'bun add ecmact'],
            ['Home', 'npm', 'npm i ecmact'],
            ['ArrowLeft', 'bun', 'bun add ecmact'],
          ]) {
            await page.keyboard.press(key);
            const now = await state();
            if (now.focused !== tab || now.command !== command || now.named !== tab)
              problems.push(`${w}px: after ${key} ${JSON.stringify(now)}`);
          }
          await page.keyboard.press(tabKey);
          if ((await state()).focused !== 'line') problems.push(`${w}px: Tab missed the line`);
          await page.keyboard.press(tabKey);
          if ((await state()).focused !== 'COPY') problems.push(`${w}px: Tab missed the button`);
          await page.keyboard.press('Enter');
          await page.waitForTimeout(200);
          const now = await state();
          if (mode === 'ok') {
            if (
              now.button !== 'COPIED ✓' ||
              now.hint !== 'COPIED ✓' ||
              now.shown ||
              JSON.stringify(now.events) !== '[{"manager":"bun","command":"bun add ecmact"}]'
            )
              problems.push(`${w}px copied: ${JSON.stringify(now)}`);
          } else if (
            now.button !== 'COPY' ||
            now.hint !== 'SELECT AND COPY THE LINE' ||
            !now.shown ||
            now.focused !== 'line' ||
            now.selected !== 'bun add ecmact' ||
            now.events.length
          )
            problems.push(`${w}px ${mode}: ${JSON.stringify(now)}`);
          if (w !== 360 && mode !== 'missing')
            await shot(page, 'copy-command', `${mode === 'ok' ? 'copied' : 'refused'}-${w}`);
          await context.close();
        }
        const { context, page } = await open(`/build-recipe-scale-${w}.html`, 'recipe-scale');
        const state = () =>
          page.evaluate(() => {
            const root = document.querySelector('recipe-scale').shadowRoot;
            return {
              serves: root.querySelector('output').textContent,
              focused: root.activeElement?.getAttribute('aria-label') ?? '',
              first: root.querySelector('.much').textContent,
              off: [...root.querySelectorAll('button')].map((b) => b.getAttribute('aria-disabled')),
            };
          });
        await page.keyboard.press(tabKey);
        if ((await state()).focused !== 'Fewer servings') problems.push(`${w}px: Tab missed fewer`);
        await page.keyboard.press(tabKey);
        if ((await state()).focused !== 'More servings') problems.push(`${w}px: Tab missed more`);
        await page.keyboard.press('Enter');
        await page.keyboard.press('Space');
        let now = await state();
        if (now.serves !== '6' || now.first !== '750 g')
          problems.push(`${w}px: scaled ${JSON.stringify(now)}`);
        if (w !== 360) await shot(page, 'recipe-scale', `scaled-${w}`);
        for (let i = 0; i < 8; i += 1) await page.keyboard.press('Enter');
        now = await state();
        if (now.serves !== '12' || now.off[1] !== 'true' || now.focused !== 'More servings')
          problems.push(`${w}px: at the upper limit ${JSON.stringify(now)}`);
        await context.close();
      }
      const { context, page } = await open('/build-failing.html', 'contrast-check');
      const read = await page.evaluate(() =>
        [...document.querySelector('contrast-check').shadowRoot.querySelectorAll('.verdict')].map(
          (e) => e.textContent,
        ),
      );
      if (read.join() !== 'AA ✗fails,AAA ✗fails') problems.push(`failing pair: ${read.join()}`);
      await shot(page, 'contrast-check', 'failing-pair');
      await context.close();
      return { problems };
    }, only);
    const problems = Object.entries(engines).flatMap(([e, r]) =>
      r.problems.map((p) => `${e} / ${p}`),
    );
    const record = {
      ...(await stamp('controls')),
      status: 'measured',
      story: 'US2.8',
      engines,
      problems,
    };
    console.log(`controls of section 04: ${problems.length} problems`);
    problems.forEach((p) => console.log(`  ${p}`));
    console.log(await writeRecord('controls-build', record));
    process.exitCode = problems.length ? 1 : 0;
  } finally {
    local.close();
  }
};

/**
 * The two widgets of US2.9 (`--target daily`) in each engine: the button of `whats-new` by the keyboard, its states
 * (all read, a failed address), the glow that ends within five seconds and does not run under reduced motion, the
 * timer by the keyboard with a faked clock (running, paused, a break, done), and both cards at 240 pixels with the
 * longest values. The states are captured to `captures/us2.9/`.
 */
const dailySection = async () => {
  const { buildSession, sessionPage, installFixtures } = await import('./lib.mjs');
  const { setAttributes } = await import('./lists.mjs');
  const tags = ['whats-new', 'pomodoro-timer'];
  const local = await serveBuilt(await buildSession(tags), [
    ...tags.map((tag) => ({
      path: `/daily-${tag}.html`,
      html: sessionPage([{ tag, attributes: {} }], { width: 260 }),
    })),
    ...tags.map((tag) => ({
      path: `/daily-long-${tag}.html`,
      html: sessionPage([{ tag, attributes: setAttributes[tag] }], { width: 240 }),
    })),
    {
      path: '/daily-failed.html',
      html: sessionPage([{ tag: 'whats-new', attributes: { src: '/ecmact/missing.json' } }], {
        width: 260,
      }),
    },
  ]);
  await mkdir(`${session}/captures/us2.9`, { recursive: true });
  try {
    const engines = await eachEngine(async (name, browser) => {
      const problems = [];
      const tabKey = name === 'webkit' ? 'Alt+Tab' : 'Tab';
      const open = async (path, tag, { install = false, reduced = false } = {}) => {
        const context = await browser.newContext({
          viewport: { width: 440, height: 800 },
          deviceScaleFactor: 2,
          reducedMotion: reduced ? 'reduce' : 'no-preference',
        });
        await installFixtures(context);
        if (install) await context.clock.install();
        const page = await context.newPage();
        await page.goto(`${local.origin}${base}${path}`);
        await page.waitForFunction((t) => document.querySelector(t)?.shadowRoot, tag);
        await page.evaluate(() => document.fonts.ready);
        return { context, page };
      };
      const shot = (page, tag, state) =>
        page.locator(tag).screenshot({ path: `${session}/captures/us2.9/${state}-${name}.png` });
      const read = (page, tag, selector) =>
        page.evaluate(
          ([t, sel]) => document.querySelector(t).shadowRoot.querySelector(sel)?.textContent ?? '',
          [tag, selector],
        );
      const expect = (what, got, want) => {
        if (got !== want) problems.push(`${what}: ${JSON.stringify(got)}, not ${want}`);
      };
      const moving = (page) =>
        page.evaluate(
          () =>
            document
              .querySelector('whats-new')
              .shadowRoot.getAnimations()
              .filter((a) => a.playState === 'running').length,
        );
      // the glow runs, ends within five seconds, and does not start under reduced motion.
      for (const reduced of [false, true]) {
        const { context, page } = await open('/daily-whats-new.html', 'whats-new', { reduced });
        await page.waitForTimeout(300);
        expect(`glow at the start, reduced ${reduced}`, await moving(page), reduced ? 0 : 1);
        await page.waitForTimeout(4800);
        expect(`glow after five seconds, reduced ${reduced}`, await moving(page), 0);
        await context.close();
      }
      {
        const { context, page } = await open('/daily-whats-new.html', 'whats-new');
        await page.keyboard.press(tabKey);
        await page.keyboard.press('Enter');
        expect('the dot after reading', await read(page, 'whats-new', '.dot'), '0');
        await shot(page, 'whats-new', 'all-read');
        await context.close();
      }
      {
        const { context, page } = await open('/daily-failed.html', 'whats-new');
        await page.waitForTimeout(600);
        const found = await read(page, 'whats-new', '.fail');
        if (!found) problems.push('the failed address shows no line');
        await shot(page, 'whats-new', 'failed-address');
        await context.close();
      }
      {
        const { context, page } = await open('/daily-pomodoro-timer.html', 'pomodoro-timer', {
          install: true,
        });
        const state = async (label, time, caption) => {
          expect(`${label} button`, await read(page, 'pomodoro-timer', '.go'), label);
          expect(`${label} time`, await read(page, 'pomodoro-timer', '.time'), time);
          expect(`${label} caption`, await read(page, 'pomodoro-timer', '.round'), caption);
        };
        await page.keyboard.press(tabKey);
        await page.keyboard.press('Enter');
        await page.clock.runFor(61_000);
        await state('pause', '23:59', 'round 1 of 4');
        await shot(page, 'pomodoro-timer', 'running');
        await page.keyboard.press('Enter');
        await page.clock.runFor(5000);
        await state('resume', '23:59', 'round 1 of 4');
        await shot(page, 'pomodoro-timer', 'paused');
        await page.keyboard.press('Space');
        await page.clock.runFor(24 * 60_000);
        await state('pause', '04:59', 'break');
        await shot(page, 'pomodoro-timer', 'break');
        await page.clock.runFor(5 * 60_000);
        await state('start focus', '25:00', 'round 2 of 4');
        for (let round = 2; round <= 4; round += 1) {
          await page.keyboard.press('Enter');
          await page.clock.runFor(30 * 60_000);
        }
        await state('start focus', '00:00', 'done for now');
        await shot(page, 'pomodoro-timer', 'done');
        await context.close();
      }
      for (const tag of tags) {
        const { context, page } = await open(`/daily-long-${tag}.html`, tag);
        await page.waitForTimeout(5200);
        const small = await page.evaluate(
          (t) =>
            [...document.querySelector(t).shadowRoot.querySelectorAll('button')].filter((b) => {
              const r = b.getBoundingClientRect();
              return r.width < 43.5 || r.height < 43.5;
            }).length,
          tag,
        );
        expect(`${tag} small targets`, small, 0);
        await shot(page, tag, `longest-240-${tag}`);
        await context.close();
      }
      return { problems };
    }, only);
    const problems = Object.entries(engines).flatMap(([e, r]) =>
      r.problems.map((p) => `${e} / ${p}`),
    );
    const record = {
      ...(await stamp('controls')),
      status: 'measured',
      story: 'US2.9',
      engines,
      problems,
    };
    console.log(`controls daily: ${problems.length} problems`);
    problems.forEach((p) => console.log(`  ${p}`));
    console.log(await writeRecord('controls-daily', record));
    process.exitCode = problems.length ? 1 : 0;
  } finally {
    local.close();
  }
};

/**
 * The search dock of US4.2 (`--target dock`), in each engine, at 240, 260 and 360 pixels: the combobox (the list and
 * the active result named by the field; Down, Up, Enter and Escape; the count announced politely), the scope picker
 * (Enter, Space, Down, the arrows, Escape, a press outside, the focus back on the button), the chips and the clear
 * button, the shortcut on an Apple system and elsewhere, two docks and an outside field, `ask`, and the target sizes
 * with the list open (C10). In Chromium an index of two thousand entries is typed into on the phone profile with the
 * processor slowed four times, and no task may last over 50 ms (AC-07).
 */
const dock = async () => {
  const { buildSession, installFixtures, require, sessionPage } = await import('./lib.mjs');
  const index = await readFile(new URL('./fixtures/ask-index.json', import.meta.url), 'utf8');
  const attributes = {
    items: index,
    suggestions: JSON.stringify([
      { label: 'Signals', query: 'signal' },
      { label: 'Theming', query: 'theming' },
      { label: 'Widgets', query: 'widget' },
    ]),
    scopes: '["Docs","Widgets","Examples"]',
    hint: 'Try "signal" or "theme"',
    hotkey: 'k',
  };
  const two = JSON.parse(index);
  const big = JSON.stringify(
    Array.from({ length: 2000 }, (_, at) => ({
      ...two[at % two.length],
      title: `${two[at % two.length].title} ${at}`,
    })),
  );
  const room = (html) => html.replace('<body>', '<body><div style="height:240px"></div>');
  const widths = [240, 260, 360];
  const pages = widths.map((w) => ({
    path: `/dock-${w}.html`,
    html: room(sessionPage([{ tag: 'ask-dock', attributes }], { width: w })),
  }));
  pages.push(
    {
      path: '/dock-two.html',
      html: room(
        sessionPage(
          [
            { tag: 'ask-dock', attributes },
            { tag: 'ask-dock', attributes },
          ],
          { width: 360 },
        ),
      ).replace('<script src', '<input id="outside"><script src'),
    },
    {
      path: '/dock-quiet.html',
      html: room(
        sessionPage([{ tag: 'ask-dock', attributes: { ...attributes, hotkey: '' } }], {
          width: 360,
        }),
      ),
    },
    {
      path: '/dock-ask.html',
      html: room(
        sessionPage([{ tag: 'ask-dock', attributes: { ...attributes, ask: '' } }], { width: 360 }),
      ),
    },
    {
      path: '/dock-big.html',
      html: room(
        sessionPage(
          [{ tag: 'ask-dock', attributes: { src: '/ecmact/fixtures/ask-big.json', hotkey: 'k' } }],
          {
            width: 360,
          },
        ),
      ),
    },
    { path: '/fixtures/ask-big.json', html: big },
  );
  const local = await serveBuilt(await buildSession(['ask-dock']), pages);
  const agents = {
    apple: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36',
    other: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  };
  try {
    const engines = await eachEngine(async (name, browser) => {
      const problems = [];
      const out = { targets: {}, shortcut: {} };
      const tabKey = name === 'webkit' ? 'Alt+Tab' : 'Tab';
      const open = async (path, { agent, viewport = { width: 440, height: 800 } } = {}) => {
        const context = await browser.newContext({
          viewport,
          ...(agent ? { userAgent: agents[agent] } : {}),
        });
        const log = await installFixtures(context);
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        await page.goto(`${local.origin}${base}${path}`);
        await page.waitForFunction(() => document.querySelector('ask-dock')?.shadowRoot);
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => {
          window.__events = [];
          document.querySelectorAll('ask-dock').forEach((host, at) =>
            ['search', 'pick', 'ask'].forEach((type) =>
              host.addEventListener(type, (e) => {
                if (type === 'pick') e.preventDefault();
                window.__events.push({ type, at, ...e.detail });
              }),
            ),
          );
        });
        return { context, page, log, errors };
      };
      const state = (page, at = 0) =>
        page.evaluate((i) => {
          const root = document.querySelectorAll('ask-dock')[i].shadowRoot;
          const field = root.querySelector('.c-combo input');
          const list = root.querySelector('.results');
          const options = [...list.querySelectorAll('[role=option]')];
          const activeId = field.getAttribute('aria-activedescendant');
          return {
            value: field.value,
            placeholder: field.placeholder,
            expanded: field.getAttribute('aria-expanded'),
            controls: field.getAttribute('aria-controls') === list.id,
            listHidden: list.hidden,
            options: options.map((o) => o.textContent),
            active: activeId ? options.findIndex((o) => o.id === activeId) : -1,
            selected: options.findIndex((o) => o.getAttribute('aria-selected') === 'true'),
            status: root.querySelector('.c-combo [role=status]').textContent,
            polite: root.querySelector('.c-combo [role=status]').getAttribute('aria-live'),
            line: root.querySelector('.status').textContent,
            focus: root.activeElement === field ? 'field' : (root.activeElement?.className ?? ''),
            key: root.querySelector('.key')?.textContent ?? '',
          };
        }, at);
      const events = (page) => page.evaluate(() => window.__events);
      const sizes = (page) =>
        page.evaluate(() => {
          const root = document.querySelector('ask-dock').shadowRoot;
          const shown = (el) => !el.closest('[hidden]') && el.getBoundingClientRect().width > 0;
          const boxes = [...root.querySelectorAll('button, input, [role=option]')]
            .filter(shown)
            .map((el) => {
              const r = el.getBoundingClientRect();
              return {
                name:
                  el.getAttribute('aria-label') ||
                  el.textContent.trim().slice(0, 24) ||
                  el.localName,
                kind: el.getAttribute('role') === 'option' ? 'option' : el.localName,
                chip: !!el.closest('.chips'),
                layer: el.closest('.results')
                  ? 'results'
                  : el.closest('.c-pick .c-list')
                    ? 'scopes'
                    : 'dock',
                x: r.left,
                y: r.top,
                w: r.width,
                h: r.height,
              };
            });
          const small = boxes.filter((b) => b.w < 43.5 || b.h < 43.5);
          const overlaps = [];
          boxes.forEach((a, i) =>
            boxes.slice(i + 1).forEach((b) => {
              const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
              const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
              // a chip scrolled out of the row has no box that is drawn.
              // the scope list is a popup over the dock; the results lie over the chips as the board draws them.
              const layers = [a.layer, b.layer].sort().join();
              if (x > 0.5 && y > 0.5 && !layers.includes('scopes'))
                overlaps.push({
                  a: a.name,
                  b: b.name,
                  board: layers === 'dock,results' && (a.chip || b.chip),
                  y,
                });
              if (x > 0.5 && y > 0.5 && layers === 'scopes,scopes')
                overlaps.push({ a: a.name, b: b.name, board: false, y });
            }),
          );
          return {
            small: small.map((b) => `${b.name}: ${b.w.toFixed(1)} x ${b.h.toFixed(1)}`),
            overlaps: overlaps.map((o) => ({
              pair: `${o.a} / ${o.b}`,
              board: o.board,
              height: o.y,
            })),
          };
        });

      for (const w of widths) {
        const expect = (ok, text, detail) =>
          ok || problems.push(`${w}px: ${text}${detail ? ` ${JSON.stringify(detail)}` : ''}`);
        const { context, page, errors } = await open(`/dock-${w}.html`, { agent: 'apple' });
        const field = page.locator('ask-dock .c-combo input');
        let s = await state(page);
        expect(s.controls && s.expanded === 'false' && s.listHidden, 'at rest', s);
        expect(s.polite === 'polite', 'the count is not polite', s.polite);
        await field.focus();
        await page.keyboard.type('si');
        s = await state(page);
        expect(s.expanded === 'true' && !s.listHidden && s.options.length > 0, 'typing', s);
        expect(
          /^\d+ in Docs$/.test(s.status) && s.status.startsWith(`${s.options.length} `),
          'the count announced',
          s.status,
        );
        const count = s.options.length;
        await page.keyboard.press('ArrowDown');
        s = await state(page);
        expect(s.active === 0 && s.selected === 0, 'Down', s);
        await page.keyboard.press('ArrowUp');
        s = await state(page);
        expect(s.active === count - 1 && s.selected === count - 1, 'Up wraps', s);
        out.targets[`${w} results`] = await sizes(page);
        await page.keyboard.press('Enter');
        let sent = (await events(page)).filter((e) => e.type === 'pick');
        s = await state(page);
        expect(
          sent.length === 1 && sent[0].href && sent[0].title && sent[0].scope === 'Docs',
          'Enter sends pick',
          sent,
        );
        expect(s.listHidden && s.focus === 'field', 'Enter closes the list', s);
        await page.keyboard.type('g');
        await page.keyboard.press('Escape');
        s = await state(page);
        expect(s.listHidden && s.value === 'sig', 'first Escape closes', s);
        await page.keyboard.press('Escape');
        expect((await state(page)).value === '', 'second Escape clears', (await state(page)).value);
        const search = (await events(page)).filter((e) => e.type === 'search');
        expect(
          search.length > 0 && search.every((e) => 'count' in e && e.scope === 'Docs'),
          'search events',
          search.slice(0, 2),
        );

        // the chips and the clear button.
        await page.locator('ask-dock .chips .gbtn', { hasText: 'Theming' }).click();
        s = await state(page);
        expect(s.value === 'theming' && s.focus === 'field' && !s.listHidden, 'a chip', s);
        await page.locator('ask-dock .clear').click();
        s = await state(page);
        expect(s.value === '' && s.focus === 'field' && s.listHidden, 'the clear button', s);

        // the picker.
        const trigger = page.locator('ask-dock .c-pick > button');
        const pick = () =>
          page.evaluate(() => {
            const root = document.querySelector('ask-dock').shadowRoot;
            const button = root.querySelector('.c-pick > button');
            const list = root.querySelector('.c-pick .c-list');
            return {
              expanded: button.getAttribute('aria-expanded'),
              open: !list.hidden,
              chosen: button.textContent,
              name: button.getAttribute('aria-label'),
              focus:
                root.activeElement === button
                  ? 'button'
                  : root.activeElement === list
                    ? 'list'
                    : '',
              active: list.getAttribute('aria-activedescendant')?.split('-').pop(),
              popup: button.getAttribute('aria-haspopup'),
            };
          });
        await trigger.focus();
        for (const key of ['Enter', 'Space', 'ArrowDown']) {
          await page.keyboard.press(key);
          await page.waitForTimeout(50);
          const p = await pick();
          expect(
            p.open && p.expanded === 'true' && p.focus === 'list',
            `picker opens by ${key}`,
            p,
          );
          if (key === 'Enter') out.targets[`${w} scopes`] = await sizes(page);
          await page.keyboard.press('Escape');
          await page.waitForTimeout(50);
          const c = await pick();
          expect(!c.open && c.focus === 'button', `Escape closes after ${key}`, c);
        }
        await page.keyboard.press('Enter');
        await page.waitForTimeout(50);
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('End');
        await page.keyboard.press('Home');
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');
        await page.waitForTimeout(50);
        let p = await pick();
        expect(
          p.chosen === 'Widgets' && !p.open && p.focus === 'button' && p.popup === 'listbox',
          'Enter chooses',
          p,
        );
        await trigger.click();
        await page.mouse.click(2, 2);
        p = await pick();
        expect(!p.open, 'a press outside closes', p);
        await field.focus();
        await page.keyboard.type('a');
        s = await state(page);
        expect(/in Widgets$/.test(s.status), 'the chosen scope is searched', s.status);
        expect(errors.length === 0, 'page errors', errors);
        await context.close();
      }

      // `ask`, and Tab reaches every control.
      {
        const { context, page, log } = await open('/dock-ask.html');
        const s = await state(page);
        if (!/ask anything/.test(s.placeholder)) problems.push(`ask placeholder ${s.placeholder}`);
        await page.locator('ask-dock .c-combo input').focus();
        const before = log.requests.length;
        await page.keyboard.type('zzzz');
        await page.keyboard.press('Enter');
        const sent = (await events(page)).filter((e) => e.type === 'ask');
        if (sent.length !== 1 || sent[0].query !== 'zzzz')
          problems.push(`ask sent ${JSON.stringify(sent)}`);
        if (log.requests.length !== before) problems.push('ask made a request');
        await context.close();
        const quiet = await open('/dock-quiet.html');
        await quiet.page.locator('ask-dock .c-combo input').focus();
        await quiet.page.keyboard.type('zzzz');
        await quiet.page.keyboard.press('Enter');
        if ((await events(quiet.page)).some((e) => e.type === 'ask'))
          problems.push('without ask, Enter on an empty result sent ask');
        await quiet.context.close();
      }
      {
        const { context, page } = await open('/dock-360.html');
        await page.locator('ask-dock .chips .clear').focus();
        const seen = [];
        for (let i = 0; i < 8; i++) {
          seen.push(
            await page.evaluate(() => {
              const el = document.querySelector('ask-dock').shadowRoot.activeElement;
              return el
                ? el.getAttribute('aria-label') || el.textContent.trim() || el.localName
                : '';
            }),
          );
          await page.keyboard.press(tabKey);
        }
        out.tabOrder = seen;
        for (const want of [
          'Clear the search',
          'Signals',
          'Theming',
          'Widgets',
          'Search the docs',
          'Search in: Docs',
        ])
          if (!seen.includes(want)) problems.push(`Tab does not reach ${want}: ${seen}`);
        await context.close();
      }

      // the shortcut on both kinds of system.
      for (const [system, key, other] of [
        ['apple', 'Meta+k', 'Control+k'],
        ['other', 'Control+k', 'Meta+k'],
      ]) {
        const { context, page } = await open('/dock-two.html', { agent: system });
        const hint = (await state(page)).key;
        await page.keyboard.press(other);
        const wrong = (await state(page)).focus;
        await page.keyboard.press(key);
        const first = (await state(page, 0)).focus;
        const second = (await state(page, 1)).focus;
        await page.locator('#outside').focus();
        await page.keyboard.press(key);
        const outside = await page.evaluate(() => document.activeElement.id);
        out.shortcut[system] = { hint, wrong, first, second, outside };
        if (
          hint !== (system === 'apple' ? '⌘K' : 'Ctrl K') ||
          wrong === 'field' ||
          first !== 'field' ||
          second === 'field' ||
          outside !== 'outside'
        )
          problems.push(`shortcut ${system}: ${JSON.stringify(out.shortcut[system])}`);
        await context.close();
      }
      {
        const { context, page } = await open('/dock-quiet.html', { agent: 'apple' });
        await page.keyboard.press('Meta+k');
        await page.keyboard.press('Control+k');
        const s = await state(page);
        if (s.focus === 'field' || s.key !== '')
          problems.push(`without hotkey: ${JSON.stringify(s)}`);
        await context.close();
      }

      // every documented custom property changes the computed style (W-2).
      {
        const { context, page } = await open('/dock-360.html');
        await page.locator('ask-dock .c-combo input').fill('s');
        await page.keyboard.press('ArrowDown');
        out.properties = await page.evaluate(() => {
          const host = document.querySelector('ask-dock');
          const root = host.shadowRoot;
          const read = (selector, name) => getComputedStyle(root.querySelector(selector))[name];
          const reads = {
            '--w-fg': ['#ff0000', () => read('.c-pick > button', 'color')],
            '--w-accent': ['#ff0000', () => read('.results [aria-selected=true]', 'boxShadow')],
            '--w-font': ['serif', () => read('.c-pick > button', 'fontFamily')],
            '--w-radius': ['3px', () => read('.panel', 'borderTopLeftRadius')],
            '--w-focus': ['#ff0000', () => read('.c-combo input', 'outlineColor')],
            '--w-glass-tint': ['0.97', () => read('.panel', 'backgroundImage')],
            '--w-glass-blur': ['4px', () => read('.panel', 'backdropFilter')],
          };
          return Object.fromEntries(
            Object.entries(reads).map(([name, [value, get]]) => {
              const before = get();
              host.style.setProperty(name, value);
              const after = get();
              host.style.removeProperty(name);
              return [name, { before, after }];
            }),
          );
        });
        for (const [property, { before, after }] of Object.entries(out.properties))
          if (before === after) problems.push(`${property} changes nothing (${before})`);
        await context.close();
      }

      for (const [kind, found] of Object.entries(out.targets)) {
        found.small.forEach((t) => problems.push(`${kind}: small target ${t}`));
        found.overlaps
          .filter((o) => !o.board)
          .forEach((o) => problems.push(`${kind}: overlap ${o.pair}`));
      }

      if (name === 'chromium') {
        const { devices } = require('playwright');
        const runs = [];
        for (let run = 0; run < 3; run++) {
          const context = await browser.newContext({ ...devices['Pixel 5'] });
          const log = await installFixtures(context);
          const page = await context.newPage();
          const cdp = await context.newCDPSession(page);
          await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
          await page.goto(`${local.origin}${base}/dock-big.html`);
          await page.waitForFunction(() =>
            document.querySelector('ask-dock')?.shadowRoot?.querySelector('.c-pick'),
          );
          await page.evaluate(() => document.fonts.ready);
          await page.locator('ask-dock .c-combo input').focus();
          await page.waitForTimeout(500);
          const asked = log.requests.length;
          await page.evaluate(() => {
            window.__long = [];
            window.__frames = [];
            new PerformanceObserver((list) =>
              window.__long.push(...list.getEntries().map((e) => Math.round(e.duration))),
            ).observe({ type: 'longtask' });
            const root = document.querySelector('ask-dock').shadowRoot;
            root.querySelector('.c-combo input').addEventListener('keydown', () => {
              const from = performance.now();
              requestAnimationFrame(() =>
                requestAnimationFrame(() =>
                  window.__frames.push(Math.round(performance.now() - from)),
                ),
              );
            });
          });
          await page.keyboard.type('signa', { delay: 200 });
          await page.waitForTimeout(500);
          const found = await page.evaluate(() => {
            const list = document.querySelector('ask-dock').shadowRoot.querySelector('.results');
            return {
              longTasks: window.__long,
              keyToFrame: window.__frames,
              // the options of the scope picker are options too: only the list of results counts.
              results: list.querySelectorAll('[role=option]').length,
              open: !list.hidden,
            };
          });
          runs.push({ ...found, requestsWhileTyping: log.requests.length - asked });
          await context.close();
        }
        out.trace = { entries: 2000, profile: 'Pixel 5, CPU 4x', runs };
        const worst = Math.max(0, ...runs.flatMap((r) => r.longTasks));
        if (worst > 50) problems.push(`a task of ${worst} ms while typing`);
        if (runs.some((r) => r.results !== 3 || !r.open || r.requestsWhileTyping))
          problems.push(`trace: ${JSON.stringify(runs)}`);
      }
      return { ...out, problems };
    }, only);
    const problems = Object.entries(engines).flatMap(([e, r]) =>
      r.problems.map((p) => `${e} / ${p}`),
    );
    const record = {
      ...(await stamp('controls')),
      status: 'measured',
      story: 'US4.2',
      engines,
      problems,
    };
    console.log(`controls of the dock: ${problems.length} problems`);
    problems.forEach((p) => console.log(`  ${p}`));
    console.log(JSON.stringify(engines.chromium?.trace?.runs));
    console.log(await writeRecord('controls-dock', record));
    process.exitCode = problems.length ? 1 : 0;
  } finally {
    local.close();
  }
};

/**
 * `toast-stack` and `reader-controls` (US4.3, AC-02 to AC-07, W-3): the keyboard, the focus, the sizes of the targets,
 * the custom properties and what a choice does to the page, at 240, 260 and 360 pixels.
 */
const liquid = async () => {
  const { buildSession, installFixtures, sessionPage } = await import('./lib.mjs');
  const items = JSON.stringify([
    { id: '1', title: 'Saved', body: 'Your draft is safe.', kind: 'ok' },
    { id: '2', title: 'Deployed', body: 'Pages finished the build.', kind: 'info' },
    { id: '3', title: 'New comment', body: 'On the pricing page.', kind: 'warn' },
  ]);
  const story =
    '<div id="story" style="margin:0 0 24px">' +
    '<p>Sample text of a story.</p>'.repeat(60) +
    '</div>';
  const widths = [240, 260, 360];
  const pages = widths.map((width) => ({
    path: `/liquid-${width}.html`,
    html: sessionPage(
      [
        { tag: 'toast-stack', attributes: { items } },
        { tag: 'reader-controls', attributes: { target: '#story', 'storage-key': 'check' } },
      ],
      { width },
    ).replace('<body>', `<body>${story}`),
  }));
  const local = await serveBuilt(await buildSession(['toast-stack', 'reader-controls']), pages);
  try {
    const engines = await eachEngine(async (name, browser) => {
      const problems = [];
      const out = { targets: {}, focus: [], order: [], custom: {} };
      const expect = (ok, text) => ok || problems.push(text);
      const tabKey = name === 'webkit' ? 'Alt+Tab' : 'Tab';
      const open = async (width) => {
        const context = await browser.newContext({ viewport: { width: 440, height: 800 } });
        const log = await installFixtures(context);
        const page = await context.newPage();
        page.on('pageerror', (error) => problems.push(error.message));
        await page.goto(`${local.origin}${base}/liquid-${width}.html`);
        await page.waitForFunction(() => document.querySelector('reader-controls')?.shadowRoot);
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => {
          window.__events = [];
          document
            .querySelector('toast-stack')
            .addEventListener('dismiss', (e) => window.__events.push(e.detail));
          document
            .querySelector('reader-controls')
            .addEventListener('change', (e) => window.__events.push(e.detail));
        });
        return { context, page, log };
      };
      const focused = (page) =>
        page.evaluate(() => {
          let el = document.activeElement;
          while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
          const s = getComputedStyle(el);
          return {
            host: document.activeElement.localName,
            name: el.getAttribute('aria-label') || el.textContent.trim().slice(0, 40),
            role: el.getAttribute('role') || el.localName,
            ring: s.outlineStyle === 'none' ? 0 : parseFloat(s.outlineWidth),
          };
        });
      // a target is 44 pixels when a press 21.5 pixels from its middle, each way, still reaches it (a scaled card
      // draws a smaller box, the area that answers is what counts).
      const sizes = async (page, tag) => {
        const found = [];
        const buttons = page.locator(`${tag} button`);
        for (let at = 0; at < (await buttons.count()); at++)
          found.push(
            await buttons.nth(at).evaluate((el) => {
              el.scrollIntoView({ block: 'center' });
              const r = el.getBoundingClientRect();
              const x = r.left + r.width / 2;
              const y = r.top + r.height / 2;
              const reaches = [
                [-21.5, 0],
                [21.5, 0],
                [0, -21.5],
                [0, 21.5],
              ].every(([dx, dy]) => el.getRootNode().elementFromPoint(x + dx, y + dy) === el);
              return {
                name: el.getAttribute('aria-label') || el.textContent.trim(),
                w: Math.round(r.width),
                h: Math.round(r.height),
                reaches,
              };
            }),
          );
        return found;
      };

      for (const width of widths) {
        const { context, page } = await open(width);
        for (const tag of ['toast-stack', 'reader-controls']) {
          const found = await sizes(page, tag);
          out.targets[`${tag} ${width}`] = found;
          for (const t of found)
            expect(
              t.reaches,
              `${tag} ${width}: "${t.name}" answers under 44 pixels (${t.w} by ${t.h})`,
            );
          const wide = await page.evaluate((host) => {
            const el = document.querySelector(host);
            return el.scrollWidth - el.clientWidth;
          }, tag);
          expect(wide <= 1, `${tag} ${width}: ${wide} pixels wider than its place`);
        }
        await context.close();
      }

      // the keyboard, at 360 pixels.
      const { context, page, log } = await open(360);
      const read = () =>
        page.evaluate(() => {
          const story = document.querySelector('#story');
          const root = document.querySelector('reader-controls').shadowRoot;
          return {
            size: story.style.fontSize,
            theme: story.getAttribute('data-reader-theme'),
            output: root.querySelector('output').textContent,
            checked: root.querySelector('[aria-checked=true]').textContent,
            stored: window.localStorage.getItem('ecmact-reader:check'),
            events: window.__events.length,
          };
        });
      await page.locator('toast-stack button').first().focus();
      for (let i = 0; i < 9; i++) {
        const at = await focused(page);
        if (at.host === 'body') break;
        out.order.push(`${at.host}: ${at.name}`);
        expect(at.ring >= 2, `no focus ring on ${at.host} "${at.name}"`);
        await page.keyboard.press(tabKey);
      }
      const names = out.order.join(' | ');
      for (const wanted of [
        'Dismiss Saved',
        'Dismiss Deployed',
        'Dismiss New comment',
        'Smaller text',
        'Larger text',
        'Night',
      ])
        expect(names.includes(wanted), `the Tab key never reaches "${wanted}": ${names}`);
      expect(!names.includes('Paper'), 'the radio group is more than one stop of the Tab key');

      await page.locator('toast-stack button').nth(1).focus();
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300);
      const after = await focused(page);
      out.focus.push(`after dismiss of the second: ${after.host} "${after.name}"`);
      expect(after.host === 'toast-stack', `focus fell to ${after.host} after a dismiss`);
      expect((await page.locator('toast-stack .c-note').count()) === 2, 'the notice stayed');
      for (let left = 2; left > 0; left--) {
        await page.locator('toast-stack button').first().focus();
        await page.keyboard.press('Space');
        await page.waitForTimeout(200);
      }
      const last = await focused(page);
      out.focus.push(`after the last dismiss: ${last.host} "${last.name}" ${last.role}`);
      expect(
        last.host === 'toast-stack' && last.role === 'log',
        `focus fell to ${last.host} ${last.role}`,
      );
      const region = await page.evaluate(() => {
        const log = document.querySelector('toast-stack').shadowRoot.querySelector('[role=log]');
        return { live: log.getAttribute('aria-live'), name: log.getAttribute('aria-label') };
      });
      expect(
        region.live === 'polite' && region.name === 'Notifications',
        `the region is ${JSON.stringify(region)}`,
      );

      const start = await read();
      out.start = start;
      expect(
        start.size === '' && start.theme === 'night' && start.stored === null,
        `at the start ${JSON.stringify(start)}`,
      );
      await page.locator('reader-controls button[aria-label="Larger text"]').focus();
      await page.keyboard.press('Enter');
      const bigger = await read();
      expect(
        bigger.size === '112%' && bigger.output === '112%',
        `after Larger: ${JSON.stringify(bigger)}`,
      );
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
      const limit = await read();
      expect(limit.output === '124%', `past the last step: ${limit.output}`);
      const off = await page
        .locator('reader-controls button[aria-label="Larger text"]')
        .getAttribute('aria-disabled');
      expect(off === 'true', `Larger at the limit: aria-disabled ${off}`);
      await page.locator('reader-controls [role=radio][aria-checked=true]').focus();
      const walk = [];
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End']) {
        await page.keyboard.press(key);
        walk.push((await read()).checked);
      }
      out.walk = walk;
      expect(
        walk.join() === 'Paper,Sepia,Night,Sepia,Night,Sepia',
        `the arrows walk ${walk.join()}`,
      );
      const chosen = await read();
      expect(
        chosen.theme === 'sepia' && chosen.stored === '{"size":124,"theme":"sepia"}',
        `what is kept: ${JSON.stringify(chosen)}`,
      );
      await page.reload();
      await page.waitForFunction(() => document.querySelector('reader-controls')?.shadowRoot);
      await page.waitForTimeout(300);
      await page.evaluate(() => (window.__events = []));
      const again = await read();
      out.again = again;
      expect(
        again.output === '124%' && again.checked === 'Sepia',
        `after a reload: ${JSON.stringify(again)}`,
      );

      const custom = (tag, selector, property, value, prop) =>
        page.evaluate(
          ([host, q, name, v, p]) => {
            const el = document.querySelector(host);
            const part = () => getComputedStyle(el.shadowRoot.querySelector(q))[p];
            const before = part();
            el.style.setProperty(name, v);
            const after = part();
            el.style.removeProperty(name);
            return { before, after };
          },
          [tag, selector, property, value, prop],
        );
      await page.reload();
      await page.waitForFunction(() =>
        document.querySelector('toast-stack')?.shadowRoot?.querySelector('.c-note'),
      );
      for (const [tag, selector, property, value, prop] of [
        ['toast-stack', '.title', '--w-fg', 'rgb(1, 2, 3)', 'color'],
        ['toast-stack', '.dot.info', '--w-accent', 'rgb(1, 2, 3)', 'backgroundColor'],
        ['toast-stack', '.title', '--w-font', 'monospace', 'fontFamily'],
        ['toast-stack', '.c-note', '--w-radius', '3px', 'borderTopLeftRadius'],
        ['toast-stack', '.c-note', '--w-glass-tint', '0.9', 'backgroundImage'],
        ['reader-controls', 'output', '--w-fg', 'rgb(1, 2, 3)', 'color'],
        ['reader-controls', '.fill', '--w-accent', 'rgb(1, 2, 3)', 'backgroundColor'],
        ['reader-controls', '.c-step button', '--w-font', 'monospace', 'fontFamily'],
        ['reader-controls', '.bar', '--w-radius', '3px', 'borderTopLeftRadius'],
        [
          'reader-controls',
          '.c-seg',
          '--w-glass-blur',
          '3px',
          name === 'webkit' ? 'webkitBackdropFilter' : 'backdropFilter',
        ],
      ]) {
        const read = await custom(tag, selector, property, value, prop);
        out.custom[`${tag} ${property}`] = read;
        expect(read.before !== read.after, `${tag}: ${property} changes nothing (${read.before})`);
      }
      // the focus ring takes `--w-focus`; the dismiss buttons take `--w-glass-blur`.
      for (const [tag, selector] of [
        ['toast-stack', 'button'],
        ['reader-controls', '.c-step button'],
      ]) {
        const read = await page.evaluate(
          ([host, q]) => {
            const el = document.querySelector(host);
            const button = el.shadowRoot.querySelector(q);
            button.focus({ focusVisible: true });
            const before = getComputedStyle(button).outlineColor;
            el.style.setProperty('--w-focus', 'rgb(1, 2, 3)');
            const after = getComputedStyle(button).outlineColor;
            el.style.removeProperty('--w-focus');
            return { before, after };
          },
          [tag, selector],
        );
        out.custom[`${tag} --w-focus`] = read;
        expect(read.before !== read.after, `${tag}: --w-focus changes nothing (${read.before})`);
      }
      const blur = await page.evaluate(
        (prop) => {
          const el = document.querySelector('toast-stack');
          const part = () =>
            getComputedStyle(el.shadowRoot.querySelector('button'), '::before')[prop];
          const before = part();
          el.style.setProperty('--w-glass-blur', '3px');
          const after = part();
          el.style.removeProperty('--w-glass-blur');
          return { before, after };
        },
        name === 'webkit' ? 'webkitBackdropFilter' : 'backdropFilter',
      );
      out.custom['toast-stack --w-glass-blur'] = blur;
      expect(
        blur.before !== blur.after,
        `toast-stack: --w-glass-blur changes nothing (${blur.before})`,
      );
      // a step is read from the size the element has of its own, so that a larger one is never smaller.
      await page.evaluate(() => {
        window.localStorage.clear();
      });
      const sized = () =>
        page.evaluate(() =>
          parseFloat(getComputedStyle(document.querySelector('#story')).fontSize),
        );
      await page.evaluate(() => {
        const bar = document.querySelector('reader-controls');
        bar.setAttribute('target', '');
        bar.setAttribute('size', '88');
        bar.setAttribute('size', '100');
        document.querySelector('#story').style.fontSize = '20px';
        bar.setAttribute('target', '#story');
        bar.removeAttribute('storage-key');
      });
      await page.waitForTimeout(200);
      const own = await sized();
      const larger = page.locator('reader-controls button[aria-label="Larger text"]');
      await larger.click();
      const one = await sized();
      await larger.click();
      const two = await sized();
      out.scale = { own, one, two };
      expect(
        own === 20 && Math.abs(one - 22.4) < 0.1 && Math.abs(two - 24.8) < 0.1,
        `sizes of a 20px story: ${JSON.stringify(out.scale)}`,
      );
      // the same with a transition on the font size of the story, which would answer with the size it starts from.
      await page.evaluate(() => {
        const bar = document.querySelector('reader-controls');
        bar.setAttribute('target', '');
        bar.setAttribute('size', '88');
        bar.setAttribute('size', '100');
        const story = document.querySelector('#story');
        story.style.fontSize = '20px';
        story.style.transition = 'all 0.3s';
        bar.setAttribute('target', '#story');
      });
      await page.waitForTimeout(600);
      await larger.click();
      await page.waitForTimeout(600);
      out.faded = await sized();
      expect(Math.abs(out.faded - 22.4) < 0.1, `a story that fades: ${out.faded}`);

      // a row that is drawn anew under a pointer that rests on it stays.
      await page.evaluate(() => {
        const stack = document.querySelector('toast-stack');
        stack.setAttribute(
          'items',
          '[{"id":"r","title":"Rest","body":"A long line that the page changes."}]',
        );
        stack.setAttribute('duration', '5');
      });
      await page.locator('toast-stack .c-note').hover();
      await page.evaluate(() =>
        document
          .querySelector('toast-stack')
          .setAttribute('items', '[{"id":"r","title":"Rest","body":"Changed."}]'),
      );
      await page.waitForTimeout(7000);
      const rested = await page.locator('toast-stack .c-note').count();
      expect(rested === 1, 'a redrawn row ran out under the pointer');
      await page.mouse.move(430, 790);
      await page.waitForTimeout(6500);
      const left = await page.locator('toast-stack .c-note').count();
      out.rest = { rested, left };
      expect(left === 0, 'the row never ran out after the pointer left');
      const leaks = log.requests.filter((r) => !r.local).map((r) => r.url);
      expect(leaks.length === 0, `requests outside: ${leaks.join(' ')}`);
      await context.close();
      return { ...out, problems };
    }, only);
    const problems = Object.entries(engines).flatMap(([e, r]) =>
      r.problems.map((p) => `${e} / ${p}`),
    );
    const record = {
      ...(await stamp('controls')),
      status: 'measured',
      story: 'US4.3',
      engines,
      problems,
    };
    console.log(`controls of the liquid widgets: ${problems.length} problems`);
    problems.forEach((p) => console.log(`  ${p}`));
    console.log(await writeRecord('controls-liquid', record));
    process.exitCode = problems.length ? 1 : 0;
  } finally {
    local.close();
  }
};

/**
 * The buttons of `big-stat` and `photo-stack` (US5.2): at 240, 260 and 360 pixels every one is 44 by 44 or more and
 * none overlaps, the keyboard reaches each and it has a focus mark; Enter and Space press it; a press on the action is
 * sent once; the arrows step the stack and the new title and place are said.
 */
const editorialControls = async () => {
  const { buildSession, sessionPage } = await import('./lib.mjs');
  const tags = ['big-stat', 'photo-stack'];
  const widths = [240, 260, 360];
  const items = [
    {
      tag: 'big-stat',
      attributes: { value: '6226', unit: 'km', before: 'Along', cta: 'See the route' },
    },
    { tag: 'photo-stack' },
  ];
  const local = await serveBuilt(
    await buildSession(tags),
    widths.map((w) => ({ path: `/pair-${w}.html`, html: sessionPage(items, { width: w }) })),
  );
  try {
    const engines = await eachEngine(async (name, browser) => {
      const problems = [];
      const seen = {};
      const tabKey = name === 'webkit' ? 'Alt+Tab' : 'Tab';
      for (const w of widths) {
        const context = await browser.newContext({ viewport: { width: w + 80, height: 900 } });
        const page = await context.newPage();
        page.on('pageerror', (error) => problems.push(String(error)));
        await page.goto(`${local.origin}${base}/pair-${w}.html`);
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => {
          window.__events = [];
          ['action', 'change'].forEach((type) =>
            document.addEventListener(type, () => window.__events.push(type)),
          );
        });
        const boxes = await page.evaluate(() =>
          ['big-stat', 'photo-stack'].flatMap((tag) =>
            [...document.querySelector(tag).shadowRoot.querySelectorAll('button')].map((el) => {
              const r = el.getBoundingClientRect();
              return { tag, l: r.left, t: r.top, r: r.right, b: r.bottom };
            }),
          ),
        );
        boxes.forEach((box, at) => {
          if (box.r - box.l < 44 || box.b - box.t < 44)
            problems.push(`${w}px: target ${at} is ${box.r - box.l}x${box.b - box.t}`);
          boxes.slice(at + 1).forEach((other) => {
            if (box.l < other.r && other.l < box.r && box.t < other.b && other.t < box.b)
              problems.push(`${w}px: targets overlap`);
          });
        });
        const focused = () =>
          page.evaluate(() => {
            const el = document.activeElement?.shadowRoot?.activeElement;
            return (
              el && {
                name: el.getAttribute('aria-label') ?? el.textContent,
                outline: getComputedStyle(el).outlineStyle,
              }
            );
          });
        const said = () =>
          page.evaluate(() => {
            const root = document.querySelector('photo-stack').shadowRoot;
            return [
              root.querySelector('.title').textContent,
              root.querySelector('[role=status]').textContent,
            ];
          });
        const stops = [];
        for (let at = 0; at < 3; at += 1) {
          await page.keyboard.press(tabKey);
          const stop = await focused();
          stops.push(stop?.name);
          if (stop?.outline !== 'solid') problems.push(`${w}px: no focus mark on ${stop?.name}`);
          if (at === 0) {
            await page.keyboard.press('Enter');
            await page.keyboard.press('Space');
          }
        }
        if (stops.join() !== 'See the route,Previous photo,Next photo')
          problems.push(`${w}px: the keyboard reaches ${stops.join()}`);
        const steps = [];
        for (const key of ['Enter', 'Space', 'ArrowRight', 'ArrowLeft']) {
          await page.keyboard.press(key);
          steps.push((await said()).join(' | '));
        }
        const expected = [
          'Coast | Coast, 2 / 3',
          'Cliffs | Cliffs, 3 / 3',
          'Cottage | Cottage, 1 / 3',
          'Cliffs | Cliffs, 3 / 3',
        ];
        if (steps.join() !== expected.join()) problems.push(`${w}px: steps ${steps.join(' ; ')}`);
        const sent = await page.evaluate(() => window.__events);
        if (sent.filter((type) => type === 'action').length !== 2)
          problems.push(`${w}px: action sent ${sent}`);
        if (sent.filter((type) => type === 'change').length !== 4)
          problems.push(`${w}px: change sent ${sent}`);
        // five pictures that take the focus: the one that goes out of sight hands it on, and the arrows go on.
        await page.evaluate(() => {
          const stack = document.querySelector('photo-stack');
          ['A', 'B', 'C', 'D', 'E'].forEach((title) => {
            const link = document.createElement('a');
            link.slot = 'photo';
            link.href = '#';
            link.dataset.title = title;
            stack.append(link);
          });
        });
        await page.waitForTimeout(200);
        await page.evaluate(() =>
          document.querySelector('photo-stack a[data-photo-place="0"]').focus(),
        );
        const kept = [];
        for (let at = 0; at < 3; at += 1) {
          await page.keyboard.press('ArrowRight');
          await page.waitForTimeout(100);
          kept.push((await said())[0]);
        }
        if (kept.join() !== 'D,E,A') problems.push(`${w}px: from a focused picture ${kept.join()}`);
        seen[w] = { boxes, stops, steps, kept };
        await context.close();
      }
      return { problems, seen };
    }, only);
    console.log(
      await writeRecord('controls-editorial', {
        ...(await stamp('controls')),
        target: 'editorial',
        engines,
      }),
    );
    for (const [name, result] of Object.entries(engines)) {
      console.log(name, result.problems.length, result.problems.slice(0, 10));
      if (result.problems.length) process.exitCode = 1;
    }
  } finally {
    local.close();
  }
};

if (options.target === 'editorial') {
  await editorialControls();
  process.exit();
}
if (options.target === 'daily') {
  await dailySection();
  process.exit();
}
if (options.target === 'liquid') {
  await liquid();
  process.exit();
}
if (options.target === 'dock') {
  await dock();
  process.exit();
}
if (options.target === 'build') {
  await buildSection();
  process.exit();
}
if (options.target === 'media') {
  await media();
  process.exit();
}
if (options.target === 'sell') {
  await sell();
  process.exit();
}
if (options.target === 'stage') {
  await stage();
  process.exit();
}
if (options.target === 'set') {
  await segments();
  process.exit();
}
if (options.target === 'ask') {
  await ask();
  process.exit();
}

const built = await buildControls();
const server = await serveBuilt(built, pages);
if (options.serve) {
  console.log(
    `the page of the patterns: ${server.origin}${base}/clean-360.html (Control C stops it)`,
  );
  await new Promise(() => {});
}
try {
  const engines = await eachEngine(async (name, browser) => {
    const out = { pages: {}, copy: {}, problems: [] };
    for (const [kind, path, width, height] of [
      ['clean-360', 'clean-360', 700, 900],
      ['clean-260', 'clean-260', 700, 900],
      ['clean-240', 'clean-240', 700, 900],
      ['hostile-360', 'hostile-360', 700, 900],
      ['hostile-240', 'hostile-240', 700, 900],
      ['low', 'low', 700, 500],
    ]) {
      const context = await browser.newContext({
        viewport: { width, height },
        hasTouch: true,
        colorScheme: 'dark',
      });
      const page = await context.newPage();
      await page.goto(`${server.origin}${base}/${path}.html`);
      await page.evaluate(() => document.fonts.ready);
      const checks = await exercise(page, name, kind);
      out.pages[kind] = checks;
      if (kind === 'clean-360' || kind === 'hostile-360') {
        await mkdir(`${session}/captures/us1.2`, { recursive: true });
        await page.evaluate(() =>
          document.querySelector('controls-probe').shadowRoot.activeElement?.blur(),
        );
        await page.screenshot({
          path: `${session}/captures/us1.2/${kind}-${name}.png`,
          fullPage: true,
        });
      }
      out.problems.push(
        ...checks
          .filter((c) => !c.ok)
          .map((c) => `${kind}: ${c.name}${c.detail ? ` (${c.detail})` : ''}`),
      );
      await context.close();
    }
    for (const dir of ['clean', 'rtl']) {
      // the step of the probe is 5 of 100, so a click is rounded by up to 7.3 pixels
      const gaps = await alignment(browser, server.origin, dir);
      out.alignment = { ...out.alignment, [dir]: gaps };
      if (gaps.some((g) => g > 8))
        out.problems.push(`slider thumb is off the pointer on a ${dir} page: ${gaps.join()}`);
    }
    for (const mode of ['ok', 'denied', 'missing'])
      out.copy[mode] = await copy(browser, server.origin, mode);
    const { ok, denied, missing } = out.copy;
    if (ok.button !== 'Copied' || ok.hint !== 'Copied')
      out.problems.push(`copy ok: ${JSON.stringify(ok)}`);
    for (const [mode, c] of [
      ['denied', denied],
      ['missing', missing],
    ]) {
      if (c.button !== 'Copy')
        out.problems.push(`copy ${mode}: the button claims a copy: ${c.button}`);
      if (c.hint !== 'Copy it by hand') out.problems.push(`copy ${mode}: the hint is "${c.hint}"`);
      if (c.selection !== 'npm i ecmact')
        out.problems.push(`copy ${mode}: the selection is "${c.selection}"`);
    }
    return out;
  }, only);
  const problems = Object.entries(engines).flatMap(([e, r]) =>
    r.problems.map((p) => `${e} / ${p}`),
  );
  const record = {
    ...(await stamp('controls')),
    status: 'measured',
    story: 'US1.2',
    args: options,
    patterns: 12,
    engines,
    problems,
  };
  console.log(`controls: ${problems.length} problems`);
  problems.slice(0, 60).forEach((p) => console.log(`  ${p}`));
  console.log(await writeRecord('controls', record));
  process.exitCode = problems.length ? 1 : 0;
} finally {
  server.close();
}
