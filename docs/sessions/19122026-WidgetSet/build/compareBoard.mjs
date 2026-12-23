import { mkdir, readFile } from 'node:fs/promises';
import {
  base,
  buildSession,
  eachEngine,
  installFixtures,
  serveBuilt,
  session,
  sessionPage,
} from './lib.mjs';

/*
 * A card of the design board (`canvas/Main.dc.html`), drawn flat at 260 by 360 pixels, beside the widget at 260 pixels
 * with the same state. The board card is cut from the board's own source: its rules `.w`, `.lb`, `.cap` and `.hud`, and
 * its markup. Its faces are the fonts of the widgets, because the board loads them from the network.
 *
 *   node docs/sessions/19122026-WidgetSet/build/compareBoard.mjs [card ...]
 *
 * With no card the cards of the table below are captured. The picture of each goes to
 * `captures/<story>/board-vs-widget-<card>.png` (for `otp-input`, `board-vs-widget.png`).
 */
const source = await readFile(`${session}/canvas/Main.dc.html`, 'utf8');
const lines = source.split('\n');
const rule = (start) => lines.find((l) => l.startsWith(start));
const css = [
  rule('.w{'),
  rule('.brut{'),
  rule('.lb{'),
  rule('.hud::before'),
  rule('.hud::after'),
].join('\n');
const fonts = [
  [/'Chakra Petch'/g, "'ecmact-w-chakra-petch'"],
  [/Chakra Petch/g, 'ecmact-w-chakra-petch'],
  [/'Fraunces'/g, "'ecmact-w-fraunces'"],
  [/Fraunces/g, 'ecmact-w-fraunces'],
  [/'Archivo Black'/g, "'ecmact-w-archivo-black'"],
  [/Archivo Black/g, 'ecmact-w-archivo-black'],
  [/'Space Mono'/g, "'ecmact-w-space-mono'"],
  [/Space Mono/g, 'ecmact-w-space-mono'],
  [/'Bricolage Grotesque'/g, "'ecmact-w-bricolage-grotesque'"],
  [/Bricolage Grotesque/g, 'ecmact-w-bricolage-grotesque'],
];
const cut = (mark, before, after) => {
  const from = lines.findIndex((l) => l.includes(mark));
  return lines.slice(from - before, from + after).join('\n');
};
const faced = (text) => fonts.reduce((t, [from, to]) => t.replace(from, to), text);

const story = 'The story that the read meter follows. ';
const cards = {
  'otp-input': {
    folder: 'us2.5',
    file: 'board-vs-widget.png',
    markup: () => {
      const cells = ['4', '1', '7', '', '', '']
        .map(
          (d, i) =>
            `<span style="height:44px;display:grid;place-items:center;font:700 22px/1 Chakra Petch;border:1px solid ${i === 3 ? '#9DFF6A' : '#9DFF6A55'};background:${i === 3 ? '#9DFF6A1A' : 'transparent'}">${d}</span>`,
        )
        .join('');
      return faced(cut('OTP-INPUT // VERIFY', 1, 6).replace(/<sc-for[\s\S]*?<\/sc-for>/, cells));
    },
    attributes: { 'sent-to': '+420 ••• •• 21', resend: '25' },
    act: async (tab) => {
      await tab.locator('otp-input input').focus();
      await tab.keyboard.type('417');
      await tab.waitForTimeout(1300);
    },
  },
  'uptime-bar': {
    folder: 'us2.1',
    file: 'board-vs-widget-uptime-bar.png',
    markup: () => {
      const bars = Array.from({ length: 30 }, (_, i) => {
        const colour = i === 9 ? '#FFC24B' : i === 21 ? '#FF6B6B' : '#3CF0FF';
        const opacity = i === 9 || i === 21 ? 1 : 0.85;
        return `<span style="flex:1;border-radius:1px;background:${colour};opacity:${opacity}"></span>`;
      }).join('');
      return faced(cut('UPTIME-BAR // API', 1, 6).replace(/<sc-for[\s\S]*?<\/sc-for>/, bars));
    },
    attributes: {},
    act: async (tab) => {
      await tab.waitForTimeout(400);
    },
  },
  'repo-pulse': {
    folder: 'us2.2',
    file: 'board-vs-widget-repo-pulse.png',
    markup: () => {
      // the board draws 98 cells from a formula of its own (`heat` of its script), row by row.
      const heat = Array.from({ length: 98 }, (_, i) => {
        const v = (Math.sin(i * 2.3) + Math.cos(i * 0.7)) * 1.4 + 1.5;
        const colour = v > 2.6 ? '#000' : v > 1.7 ? '#FF3B1F' : v > 0.9 ? '#FFE500' : '#fff';
        return `<span style="aspect-ratio:1;border:1.5px solid #000;background:${colour}"></span>`;
      }).join('');
      return faced(
        cut('>REPO-PULSE</p>', 1, 5)
          .replace(/<sc-for[\s\S]*?<\/sc-for>/, heat)
          .replace('[N]', '842'),
      );
    },
    attributes: {},
    act: async (tab) => {
      await tab.waitForTimeout(400);
    },
  },
  'local-price': {
    folder: 'us2.2',
    file: 'board-vs-widget-local-price.png',
    markup: () => faced(cut('>local-price</p>', 1, 5)),
    attributes: { amount: '49', currency: 'EUR', to: 'CZK' },
    act: async (tab) => {
      // the board has a placeholder where the widget has the converted amount of the fixture rate.
      await tab.locator('local-price').evaluate(async (host) => {
        for (let i = 0; i < 50 && !host.shadowRoot.querySelector('.local'); i += 1)
          await new Promise((done) => setTimeout(done, 100));
      });
      const line = await tab
        .locator('local-price')
        .evaluate((host) => host.shadowRoot.querySelector('.local')?.textContent);
      const amount = /≈\s*(.+?)\s*Kč/.exec(line ?? '')?.[1] ?? '[AMOUNT]';
      await tab.evaluate((value) => {
        const node = document.querySelector('#board');
        node.innerHTML = node.innerHTML.replace('[AMOUNT]', value);
      }, amount);
      await tab.waitForTimeout(300);
    },
  },
  'read-meter': {
    folder: 'us2.1',
    file: 'board-vs-widget-read-meter.png',
    markup: () => faced(cut('font-style:italic;text-align:center">read-meter', 1, 4)),
    attributes: { target: '#story' },
    story: true,
    act: async (tab) => {
      // 2100 words are 11 minutes at 200 a minute; at 62.5% 3.94 minutes are left, which reads 4.
      await tab.evaluate(() => {
        const target = document.querySelector('#story');
        const top = target.getBoundingClientRect().top + window.scrollY;
        window.scrollTo(0, top + 0.625 * (target.offsetHeight - window.innerHeight));
      });
      await tab.waitForTimeout(600);
    },
  },
};

const wanted = process.argv.slice(2);
const chosen = Object.entries(cards).filter(
  ([name]) => wanted.length === 0 || wanted.includes(name),
);
const built = await buildSession(chosen.map(([name]) => name));
const pages = chosen.map(([name, card]) => {
  const widget = sessionPage([{ tag: name, attributes: card.attributes }], { width: 260 });
  const html = widget
    .replace(
      '</style>',
      `${css}.w{margin:0;transform:none!important}.cap{margin:0}.pair{display:flex;gap:40px;align-items:flex-start;padding:20px;background:#F1F0EC;position:sticky;top:0}</style>`,
    )
    .replace(
      /<body>/,
      '<body><div class="pair"><div id="board">' + card.markup() + '</div><div id="mine">',
    )
    .replace(
      '</body>',
      `</div></div>${card.story ? `<div id="story" style="height:3000px">${`${story}`.repeat(300)}</div>` : ''}</body>`,
    );
  // the reading meter counts the words of its target: 300 sentences of 7 words are 2100.
  return { path: `/compare-${name}.html`, html };
});
const local = await serveBuilt(built, pages);
try {
  await eachEngine(
    async (_name, browser) => {
      for (const [name, card] of chosen) {
        const context = await browser.newContext({
          viewport: { width: 760, height: 460 },
          deviceScaleFactor: 2,
        });
        await installFixtures(context);
        const tab = await context.newPage();
        await tab.goto(`${local.origin}${base}/compare-${name}.html`);
        await tab.evaluate(() => document.fonts.ready);
        await tab.waitForFunction((t) => document.querySelector(t)?.shadowRoot, name);
        await card.act(tab);
        await mkdir(`${session}/captures/${card.folder}`, { recursive: true });
        await tab
          .locator('.pair')
          .screenshot({ path: `${session}/captures/${card.folder}/${card.file}` });
        await context.close();
      }
    },
    ['chromium'],
  );
} finally {
  local.close();
}
process.exit();
