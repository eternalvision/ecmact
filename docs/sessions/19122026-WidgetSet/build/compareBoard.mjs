import { readFile } from 'node:fs/promises';
import { base, buildSession, eachEngine, serveBuilt, session, sessionPage } from './lib.mjs';

/*
 * The card of `otp-input` on the design board (section "02 · ask" of `canvas/Main.dc.html`), drawn flat at 260 by 360
 * pixels, beside the widget at 260 pixels with the same state (three digits typed, 0:24 of the wait left). The board
 * card is cut from the board's own source: its rules `.w`, `.lb` and `.hud`, and its markup. Its face is the font of
 * the widget, because the board loads Chakra Petch from the network.
 *
 *   node docs/sessions/19122026-WidgetSet/build/compareBoard.mjs
 *
 * The picture goes to `captures/us2.5/board-vs-widget.png`.
 */
const source = await readFile(`${session}/canvas/Main.dc.html`, 'utf8');
const lines = source.split('\n');
const rule = (start) => lines.find((l) => l.startsWith(start));
const css = [rule('.w{'), rule('.lb{'), rule('.hud::before'), rule('.hud::after')].join('\n');
const from = lines.findIndex((l) => l.includes('OTP-INPUT // VERIFY'));
const card = lines.slice(from - 1, from + 6).join('\n');
const cells = ['4', '1', '7', '', '', '']
  .map(
    (d, i) =>
      `<span style="height:44px;display:grid;place-items:center;font:700 22px/1 Chakra Petch;border:1px solid ${i === 3 ? '#9DFF6A' : '#9DFF6A55'};background:${i === 3 ? '#9DFF6A1A' : 'transparent'}">${d}</span>`,
  )
  .join('');
const markup = card
  .replace(/<sc-for[\s\S]*?<\/sc-for>/, cells)
  .replace(/'Chakra Petch'/g, "'ecmact-w-chakra-petch'")
  .replace(/Chakra Petch/g, 'ecmact-w-chakra-petch')
  .replace(/^<div class="w hud"/m, '<div class="w hud"');
const built = await buildSession(['otp-input']);
const widget = sessionPage(
  [{ tag: 'otp-input', attributes: { 'sent-to': '+420 ••• •• 21', resend: '25' } }],
  {
    width: 260,
  },
);
const page = widget
  .replace(
    '</style>',
    `${css}.w{margin:0;transform:none!important;box-shadow:none}.pair{display:flex;gap:40px;align-items:flex-start;padding:20px;background:#F1F0EC}</style>`,
  )
  .replace(/<body>/, '<body><div class="pair"><div id="board">' + markup + '</div><div id="mine">')
  .replace('</body>', '</div></div></body>');
const local = await serveBuilt(built, [{ path: '/compare.html', html: page }]);
try {
  await eachEngine(
    async (_name, browser) => {
      const context = await browser.newContext({
        viewport: { width: 760, height: 460 },
        deviceScaleFactor: 2,
      });
      const tab = await context.newPage();
      await tab.goto(`${local.origin}${base}/compare.html`);
      await tab.evaluate(() => document.fonts.ready);
      await tab.waitForFunction(() => document.querySelector('otp-input')?.shadowRoot);
      await tab.locator('otp-input input').focus();
      await tab.keyboard.type('417');
      await tab.waitForTimeout(1300);
      await tab
        .locator('.pair')
        .screenshot({ path: `${session}/captures/us2.5/board-vs-widget.png` });
    },
    ['chromium'],
  );
} finally {
  local.close();
}
process.exit();
