import { args, base, eachEngine, installFixtures, serveBuilt, stamp, writeRecord } from './lib.mjs';
import { builtSetTags, engineNames, setAttributes } from './lists.mjs';
import { buildDeckPage, buildDeckSet, deckPage, fullPage } from './deckPage.mjs';

/*
 * The press check on the session stage (plan, section 2) for the widgets of the new set: the real widgets stand on the
 * real stage at 1440 by 900. For every widget: a press on the centre of every control holds no card; a press on the
 * bare card (the corner opposite the grip) holds it and a release lets it go; the pointer over the slot or a press
 * inside it does not move the card by a pixel until the card is held; every control used by the keyboard moves no
 * card; the top right 44 by 44 pixels of the card, the grip corner, holds no text and no control.
 *
 *   node docs/sessions/19122026-WidgetSet/build/press.mjs [--engines chromium,firefox,webkit]
 *
 * `--page full` runs it on the session page of the builder (US6.1, `ui/deckPage.ts`), with the attributes of the
 * gallery; its record goes to `measure/press-full.json`.
 *
 * Run from the repository root, on Node 22. The record goes to `measure/press-set.json`.
 */
const options = args();
const only = typeof options.engines === 'string' ? options.engines.split(',') : engineNames;
const grounds = {
  'uptime-bar': '#05080A',
  'read-meter': '#DDE5CF',
  'repo-pulse': '#FFFFFF',
  'local-price': '#DCD6FF',
  'team-clock': '#16205A',
  'price-toggle': '#F2EFE6',
  'slot-picker': '#1C1C1C',
  'waitlist-card': '#FFE500',
  'poll-card': '#DDE5CF',
  'consent-card': '#D9B98B',
  'otp-input': '#0B0F0C',
  'cart-chip': '#E9513A',
  'launch-countdown': '#0B0B0B',
  'testimonial-card': '#ECE7DF',
  'before-after': '#FFFFFF',
  'audio-clip': '#3B0A45',
  'qr-share': '#FFFFFF',
  'copy-command': '#05080A',
  'contrast-check': '#FFE500',
  'recipe-scale': '#E3DCC6',
  'whats-new': '#1D2420',
  'pomodoro-timer': '#F3C9B4',
};

const full = options.page === 'full';
const local = await serveBuilt(
  full ? await buildDeckPage() : await buildDeckSet(builtSetTags, setAttributes, grounds),
  [{ path: '/stage.html', html: full ? fullPage() : deckPage() }],
);
try {
  const engines = await eachEngine(async (name, browser) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    // the two services answer 429, so that their retry controls show too (no request leaves the machine).
    await installFixtures(context, {
      status: { 'api.github.com': 429, 'api.frankfurter.dev': 429 },
    });
    // the address of the fixture answers with nothing usable, so that the retry control shows too.
    await context.route('**/fixtures/status.json', (route) =>
      route.fulfill({ status: 503, body: 'no' }),
    );
    const page = await context.newPage();
    await page.goto(`${local.origin}${base}/stage.html`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(3600);
    await page.addStyleTag({
      content:
        // the hero of the stage is hidden: at the first placement of four cards it covers the chart of `uptime-bar`, and this
        // script checks the widgets, not the stage (the stage has its own record, `measure/stage.json`).
        '.deck-rise{transform:none!important;transition:none!important}.deck-bob{animation:none!important}.deck-hero{visibility:hidden}',
    });
    const problems = [];
    const report = {};
    for (const tag of builtSetTags) {
      const slot = page.locator(`.deck-slot:has(${tag})`);
      await slot.scrollIntoViewIfNeeded();
      // the stage pans to what has the focus, so a card beyond the window is brought in by its grip (six cards no longer all fit).
      await slot.locator('.deck-grip').focus();
      await page.waitForTimeout(600);
      const info = await page.evaluate((tag) => {
        const host = document.querySelector(tag);
        const slot = host.closest('.deck-slot');
        const card = slot.querySelector('.deck-card, .deck-tile');
        const grip = slot.querySelector('.deck-grip').getBoundingClientRect();
        const box = card.getBoundingClientRect();
        const root = host.shadowRoot;
        const controls = [
          ...root.querySelectorAll(
            'button, input, textarea, select, a[href], [tabindex]:not([tabindex="-1"]), [role="slider"]',
          ),
        ]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          })
          .map((e) => {
            const r = e.getBoundingClientRect();
            // a layer of the control may reach past its box: the glass buttons of `toast-stack` on a scaled notice.
            const x = r.left + r.width / 2;
            const y = r.top + r.height / 2;
            const hit = [
              [-21.5, 0],
              [21.5, 0],
              [0, -21.5],
              [0, 21.5],
            ].every(([dx, dy]) => root.elementFromPoint(x + dx, y + dy) === e);
            return { name: e.className || e.localName, x, y, w: r.width, h: r.height, hit };
          });
        const overlap = (a, b) =>
          a.left < b.right - 0.5 &&
          b.left < a.right - 0.5 &&
          a.top < b.bottom - 0.5 &&
          b.top < a.bottom - 0.5;
        const under = [];
        root.querySelectorAll('button, input, a[href], [tabindex]').forEach((e) => {
          const r = e.getBoundingClientRect();
          if (r.width && overlap(r, grip)) under.push(`control ${e.className || e.localName}`);
        });
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const n = walker.currentNode;
          if (!n.textContent.trim() || n.parentElement.localName === 'style') continue;
          // a word that takes no press is drawing, as the brackets of D223: the board puts the stamp of
          // `consent-card` in this corner (D232).
          if (
            tag === 'consent-card' &&
            n.parentElement.matches('.stamp') &&
            getComputedStyle(n.parentElement).pointerEvents === 'none'
          )
            continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const r of range.getClientRects())
            if (r.width && overlap(r, grip))
              under.push(`text ${n.textContent.trim().slice(0, 20)}`);
        }
        const place = (s) =>
          `${s.style.getPropertyValue('--x')} ${s.style.getPropertyValue('--y')}`;
        return {
          controls,
          under,
          grip: { x: grip.left, y: grip.top },
          box: { x: box.left, y: box.top, w: box.width, h: box.height },
          place: place(slot),
        };
      }, tag);
      if (info.under.length) problems.push(`${tag}: under the grip: ${info.under.join(', ')}`);
      const held = () =>
        page.evaluate(
          (tag) => document.querySelector(tag).closest('.deck-slot').hasAttribute('data-held'),
          tag,
        );
      const place = () =>
        page.evaluate((tag) => {
          const s = document.querySelector(tag).closest('.deck-slot');
          return `${s.style.getPropertyValue('--x')} ${s.style.getPropertyValue('--y')}`;
        }, tag);
      const before = await place();
      // a press on the picture or the meter of the card (not a control) holds it; first, before a retry gives the chart a tabindex
      const shown = await page.evaluate((tag) => {
        const root = document.querySelector(tag).shadowRoot;
        return [...root.querySelectorAll('[role="img"], [role="meter"]')].map((e) => {
          const r = e.getBoundingClientRect();
          return { name: e.className, x: r.left + r.width / 2, y: r.top + r.height / 2 };
        });
      }, tag);
      for (const c of shown) {
        await page.mouse.move(c.x, c.y);
        await page.mouse.down();
        if (!(await held())) {
          const at = await page.evaluate(
            ([x, y]) => {
              let el = document.elementFromPoint(x, y);
              while (el?.shadowRoot?.elementFromPoint(x, y))
                el = el.shadowRoot.elementFromPoint(x, y);
              return `${el?.localName}.${el?.className} in ${el?.closest?.('.deck-slot')?.querySelector('[data-tag], *')?.localName}`;
            },
            [c.x, c.y],
          );
          problems.push(
            `${tag}: a press on ${c.name} holds nothing (${at} at ${Math.round(c.x)},${Math.round(c.y)})`,
          );
        }
        await page.mouse.up();
      }
      // a press on every control holds no card
      for (const c of info.controls) {
        if ((c.w < 43.5 || c.h < 43.5) && !c.hit)
          problems.push(`${tag}: ${c.name} is ${c.w} by ${c.h}`);
        await page.mouse.move(c.x, c.y);
        await page.mouse.down();
        if (await held()) problems.push(`${tag}: a press on ${c.name} holds the card`);
        await page.mouse.up();
      }
      // a press on the bare card (the lower left corner, which holds nothing) holds it
      // the lower left corner of the card; the lower right or the upper left (both are padding, nothing is drawn
      // there) when the first is covered by the toolbar or another card, or lies within 12 pixels of the lower edge of
      // the window, where the press of a mouse is not reliable.
      // the stage pans in its own time after the last control took the focus: the press waits until it rests. A link of
      // a widget (the badge) may have scrolled the document: the page goes back and the card is brought in again.
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await slot.locator('.deck-grip').focus();
      await page.waitForTimeout(700);
      await page.evaluate(() => document.activeElement.blur());
      const bare = await page.evaluate((tag) => {
        const slot = document.querySelector(tag).closest('.deck-slot');
        // the box is read again: a control that focuses a field has the stage pan the card into view.
        const r = slot.getBoundingClientRect();
        const box = { x: r.x, y: r.y, w: r.width, h: r.height };
        // a tile has a round corner of 28 pixels: its corner points stand further in.
        const d = slot.querySelector('.deck-tile') ? 16 : 6;
        const corners = [
          { x: box.x + d, y: box.y + box.h - d },
          { x: box.x + box.w - d, y: box.y + box.h - d },
          { x: box.x + d, y: box.y + d },
        ];
        // a corner that a state of the widget gave to a control is not bare: the address line of `qr-share` after a
        // refused copy stands in the lower left (US3.2).
        const control = (c) => {
          let el = document.elementFromPoint(c.x, c.y);
          while (
            el?.shadowRoot?.elementFromPoint(c.x, c.y) &&
            el.shadowRoot.elementFromPoint(c.x, c.y) !== el
          )
            el = el.shadowRoot.elementFromPoint(c.x, c.y);
          return Boolean(el?.matches('button, input, textarea, select, a[href]'));
        };
        return (
          corners.find(
            (c) =>
              c.y < innerHeight - 12 &&
              document.elementFromPoint(c.x, c.y)?.closest('.deck-slot') === slot &&
              !control(c),
          ) ?? corners[0]
        );
      }, tag);
      await page.mouse.move(bare.x, bare.y);
      const still = await place();
      await page.mouse.down();
      const heldOnBare = await held();
      if (!heldOnBare) problems.push(`${tag}: a press on the bare card holds nothing`);
      await page.mouse.up();
      if (await held()) problems.push(`${tag}: the card stays held after the release`);
      if (still !== before) problems.push(`${tag}: the card moved before a press`);
      if ((await place()) !== before)
        problems.push(`${tag}: a press without a move displaced the card`);
      report[tag] = { controls: info.controls.length, heldOnBare, under: info.under };
    }
    // the keyboard: every control of every widget by Tab, Enter and Space, no card moved
    const placesBefore = await page.evaluate(() =>
      [...document.querySelectorAll('.deck-slot')]
        .map((s) => `${s.style.getPropertyValue('--x')} ${s.style.getPropertyValue('--y')}`)
        .join(),
    );
    const tab = name === 'webkit' ? 'Alt+Tab' : 'Tab';
    await page.locator('.deck-chip').focus();
    let reached = 0;
    for (let i = 0; i < 150; i++) {
      await page.keyboard.press(tab);
      const inside = await page.evaluate(() => {
        let el = document.activeElement;
        while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
        const root = el.getRootNode();
        return root !== document && el.matches('button, input, a[href], [tabindex]');
      });
      if (inside) {
        reached++;
        await page.keyboard.press('Enter');
        await page.keyboard.press('Space');
      }
    }
    const placesAfter = await page.evaluate(() =>
      [...document.querySelectorAll('.deck-slot')]
        .map((s) => `${s.style.getPropertyValue('--x')} ${s.style.getPropertyValue('--y')}`)
        .join(),
    );
    if (placesAfter !== placesBefore)
      problems.push('a card moved while its controls were used by the keyboard');
    report.keyboardControls = reached;
    await context.close();
    return { report, problems };
  }, only);
  const problems = Object.entries(engines).flatMap(([e, r]) =>
    r.problems.map((p) => `${e} / ${p}`),
  );
  console.log(`press check of the set: ${problems.length} problems`);
  problems.forEach((p) => console.log(`  ${p}`));
  console.log(
    await writeRecord(full ? 'press-full' : 'press-set', {
      ...(await stamp('press')),
      status: 'measured',
      story: full ? 'US6.1' : 'US2.1, US2.2',
      engines,
      problems,
    }),
  );
  process.exitCode = problems.length ? 1 : 0;
} finally {
  local.close();
}
process.exit();
