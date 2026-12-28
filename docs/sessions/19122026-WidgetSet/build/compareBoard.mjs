import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { PNG } from 'pngjs';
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
 * A card with a `size` is a scene of the board and not a card of 260 by 360: the two halves are drawn at that size
 * (`ask-dock`, whose board is the stage of section 05, 920 by 460). `ENGINES=chromium,firefox,webkit` compares in
 * more than Chromium.
 *
 * With no card the cards of the table below are captured. The picture of each goes to
 * `captures/<story>/board-vs-widget-<card>.png` (for `otp-input`, `board-vs-widget.png`).
 *
 * With `PIXELS=<folder>` each card is also compared pixel by pixel, each half drawn alone with its shadow (600 by 800
 * device pixels): the number of pixels that differ, the largest difference of a channel, the box they lie in and how
 * many differ by more than 8 are printed, and `<card>.png` in that folder shows them in magenta.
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
  rule('.ghost{'),
  rule('@keyframes glow'),
  rule('.disp{'),
  rule('.disp b{'),
  rule('.ghost-btn{'),
  rule('.photo{'),
].join('\n');
const fonts = [
  [/Syne/g, 'ecmact-w-syne'],
  [/Italiana/g, 'ecmact-w-italiana'],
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
  [/'Instrument Serif'/g, "'ecmact-w-instrument-serif'"],
  [/Instrument Serif/g, 'ecmact-w-instrument-serif'],
  [/'JetBrains Mono'/g, "'ecmact-w-jetbrains-mono'"],
  [/JetBrains Mono/g, 'ecmact-w-jetbrains-mono'],
  [/'Courier Prime'/g, "'ecmact-w-courier-prime'"],
  [/Courier Prime/g, 'ecmact-w-courier-prime'],
  [/'Familjen Grotesk'/g, "'ecmact-w-familjen-grotesk'"],
  [/Familjen Grotesk/g, 'ecmact-w-familjen-grotesk'],
  [/'Inter Tight'/g, "'ecmact-w-inter-tight'"],
  [/Inter Tight/g, 'ecmact-w-inter-tight'],
  [/'Bebas Neue'/g, "'ecmact-w-bebas-neue'"],
  [/Bebas Neue/g, 'ecmact-w-bebas-neue'],
  [/Marcellus/g, 'ecmact-w-marcellus'],
  [/'Unbounded'/g, "'ecmact-w-unbounded'"],
  [/Unbounded/g, 'ecmact-w-unbounded'],
  [/'Space Grotesk'/g, "'ecmact-w-space-grotesk'"],
  [/Space Grotesk/g, 'ecmact-w-space-grotesk'],
];
const cut = (mark, before, after) => {
  const from = lines.findIndex((l) => l.includes(mark));
  return lines.slice(from - before, from + after).join('\n');
};
const faced = (text) => fonts.reduce((t, [from, to]) => t.replace(from, to), text);

/** The poll card of the board's script (`poll`), with these counts and this vote. */
const pollBoard = (votes, voted) => {
  const total = votes.reduce((a, b) => a + b, 0);
  const shapes = [
    '18px 26px 16px 22px / 16px 22px 14px 18px',
    '24px 16px 22px 14px / 20px 14px 18px 12px',
    '16px 22px 26px 18px / 14px 18px 22px 16px',
  ];
  const options = ['Tabs', 'Spaces', 'Linter decides']
    .map((name, i) => {
      const pct = Math.round((votes[i] / total) * 100);
      return `<button style="position:relative;overflow:hidden;min-height:44px;border:0;background:#F6F0DE;color:#3A2E14;text-align:left;padding:0 16px;font:400 16px/1 Fraunces;border-radius:${shapes[i]}"><span style="position:absolute;left:0;top:0;bottom:0;width:${pct}%;background:${voted === i ? '#C9A66B' : '#E3D3AC'}"></span><span style="position:relative;display:flex;justify-content:space-between"><span>${name}</span><span>${pct}%</span></span></button>`;
    })
    .join('');
  return faced(
    cut('text-align:center">poll</p>', 1, 5)
      .replace(/<sc-for[\s\S]*?<\/sc-for>/, options)
      .replace('{{pollNote}}', voted >= 0 ? `${total} votes · thanks` : `${total} votes · sample`),
  );
};

/** The consent card of the board's script (`cookies`), with these switches on. */
const consentBoard = (on) => {
  const rows = ['Essential (always on)', 'Analytics', 'Marketing']
    .map((name, i) => {
      const track = `flex:none;position:relative;width:48px;height:28px;padding:0;border-radius:999px;border:2px solid #3B2410;${i === 0 ? 'opacity:.6;' : ''}background:${on[i] ? '#3B2410' : 'transparent'}`;
      const knob = `position:absolute;top:3px;left:${on[i] ? '23px' : '3px'};width:18px;height:18px;border-radius:50%;background:${on[i] ? '#D9B98B' : '#3B2410'}`;
      return `<div style="display:flex;justify-content:space-between;align-items:center;min-height:36px;border-bottom:1px dashed #3B241066;font-size:14px"><span>${name}</span><button style="${track}"><span style="${knob}"></span></button></div>`;
    })
    .join('');
  return faced(cut('>consent-card</p>', 1, 5).replace(/<sc-for[\s\S]*?<\/sc-for>/, rows));
};

/** The cart card of the board's script (`qty`, `shipBar`, `shipNote`) with this quantity; free shipping at 4. */
const cartBoard = (qty) => {
  const left = Math.max(0, 4 - qty);
  const bar = `height:8px;border-radius:9px;background:#FFFFFF;width:${Math.min(100, (qty / 4) * 100)}%`;
  return faced(
    cut('>cart-chip</p>', 1, 4)
      .replace('{{qty}}', String(qty))
      .replace('{{shipBar}}', bar)
      .replace('{{shipNote}}', left ? `${left} more for free shipping` : 'Free shipping unlocked'),
  );
};

/** The before-after card of the board's script (`split`, `afterStyle`, `handleStyle`) with the divider here. */
const compareCard = (split) => {
  const after = `position:absolute;top:0;bottom:0;right:0;width:${100 - split}%;background:#3D5AFE;border-left:3px solid #fff`;
  const handle = `position:absolute;top:50%;left:calc(${split}% - 20px);width:40px;height:40px;margin-top:-20px;border-radius:50%;background:#fff;color:#101426;box-shadow:0 6px 16px #10142655;display:grid;place-items:center;font:700 13px/1 Unbounded;pointer-events:none`;
  return faced(
    cut('>before-after</p>', 1, 8)
      .replace('{{afterStyle}}', after)
      .replace('{{handleStyle}}', handle)
      .replace('{{split}}', String(split)),
  );
};

/** The audio card of the board's script (`wave`): thirty-two bars, the first thirteen lit. */
const audioCard = () => {
  const wave = Array.from({ length: 32 }, (_, i) => {
    const height = Math.round(18 + Math.abs(Math.sin(i * 0.8) * 50 + Math.cos(i * 1.9) * 18));
    return `<span style="flex:1;border-radius:3px;height:${height}px;background:${i < 13 ? '#FFB8E0' : '#FFB8E055'}"></span>`;
  }).join('');
  return faced(cut('>audio-clip</p>', 1, 4).replace(/<sc-for[\s\S]*?<\/sc-for>/, wave));
};

/** The copy card of the board's script (`pms`, `cmd`, `copyLabel`) with npm chosen. */
const copyBoard = (label) => {
  const tabs = ['npm', 'pnpm', 'bun']
    .map(
      (name, i) =>
        `<button style="flex:1;min-height:36px;border:1px solid #3CF0FF;border-radius:2px;font:700 13px/1 Chakra Petch;${i === 0 ? 'background:#3CF0FF;color:#05080A' : 'background:transparent;color:#3CF0FF'}">${name}</button>`,
    )
    .join('');
  return faced(
    cut('>COPY-COMMAND</p>', 1, 5)
      .replace(/<sc-for[\s\S]*?<\/sc-for>/, tabs)
      .replace('{{cmd}}', 'npm i ecmact')
      .replace('{{copyLabel}}', label),
  );
};

/** The recipe card of the board's script (`serves`, `ingredients`) for this many servings. */
const recipeBoard = (serves) => {
  const rows = [
    ['Flour', 500, 'g'],
    ['Water', 350, 'ml'],
    ['Salt', 10, 'g'],
  ]
    .map(
      ([name, amount, unit]) =>
        `<div style="display:flex;justify-content:space-between;border-bottom:1px solid #3B321833;padding-bottom:5px"><span>${name}</span><span style="font-weight:600">${Math.round((amount * serves) / 4)} ${unit}</span></div>`,
    )
    .join('');
  return faced(
    cut('>recipe-scale</p>', 1, 4)
      .replace('{{serves}}', String(serves))
      .replace(/<sc-for[\s\S]*?<\/sc-for>/, rows),
  );
};

/**
 * The code card of the board's script (`qr`): 441 cells of its sample pattern. `blank` leaves the cells empty and hides
 * the plate, so that everything but the inside of the frame can be compared.
 */
const qrBoard = (blank) => {
  const finder = (x, y, ox, oy) => {
    const dx = x - ox;
    const dy = y - oy;
    if (dx < -1 || dy < -1 || dx > 7 || dy > 7) return null;
    if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return false;
    return Math.max(Math.abs(dx - 3), Math.abs(dy - 3)) !== 2;
  };
  const cells = Array.from({ length: 441 }, (_, i) => {
    const x = i % 21;
    const y = Math.floor(i / 21);
    const f = [finder(x, y, 0, 0), finder(x, y, 14, 0), finder(x, y, 0, 14)].find(
      (v) => v !== null,
    );
    const middle = x >= 8 && x <= 12 && y >= 8 && y <= 12;
    const timing = (x === 6 || y === 6) && !middle;
    const on =
      f !== undefined
        ? f
        : middle
          ? false
          : timing
            ? (x + y) % 2 === 0
            : (x * 31 + y * 17 + x * y * 7) % 11 < 5;
    return `<span style="aspect-ratio:1;background:${on && !blank ? '#000' : 'transparent'}"></span>`;
  }).join('');
  const card = faced(cut('>QR-SHARE</p>', 1, 5).replace(/<sc-for[\s\S]*?<\/sc-for>/, cells));
  return blank
    ? card.replace('position:absolute;top:50%', 'visibility:hidden;position:absolute;top:50%')
    : card;
};

/** The rules of the board that its liquid stage draws with, with the orbs at rest. */
const sceneCss = [
  rule('.stage{'),
  rule('.orb{'),
  rule('.glass{'),
  rule('.gbtn{'),
  rule('.gbtn:hover'),
  rule('.gbtn:focus-visible'),
  rule('.ask{'),
  rule('.ask::placeholder'),
  rule('.chips{'),
  rule('.chips::-webkit'),
  '.orb{animation:none}',
].join('\n');

/** The index of the board's script (`docsIndex`) and its three scopes. */
const dockIndex = [
  ['Signals', 'signal()'],
  ['Computed values', 'computed()'],
  ['Effects', 'effect()'],
  ['Define a widget', 'defineWidget()'],
  ['Theme a widget', '--w-*'],
  ['Routing', 'router'],
  ['Embed on any page', '<script>'],
];
const dockScopes = ['Docs', 'Widgets', 'Examples'];
const dockChips = [
  ['◎', 'Explain signals', 'signal'],
  ['▦', 'Build a widget', 'widget'],
  ['◐', 'Theme with --w-*', 'theme'],
];
const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/** The lines of the liquid stage of section 05 of the board. */
const dockStage = () => {
  const from = lines.findIndex((l) => l.includes('05 · liquid'));
  const start = lines.findIndex((l, at) => at > from && l.startsWith('<div class="stage">'));
  const end = lines.findIndex((l, at) => at > start && l.startsWith('<div class="pair">'));
  return lines.slice(start, end).join('\n');
};

/** The dock of the board in one state: the query of its field and whether the scope list is open. */
const dockBoard = ({ query = '', open = false } = {}) => {
  const q = query.toLowerCase();
  const found = q
    ? dockIndex.filter(([t, k]) => `${t} ${k}`.toLowerCase().includes(q)).slice(0, 3)
    : [];
  const results = found
    .map(
      ([t, k]) =>
        `<button role="option" class="gbtn" style="justify-content:space-between;border:0;background:transparent;color:#F2FBFF;border-radius:18px"><span>${escape(t)}</span><span style="font:500 12px/1 'JetBrains Mono',monospace;color:#5FE3FF">${escape(k)}</span></button>`,
    )
    .join('');
  const chips = dockChips
    .map(
      ([icon, t]) =>
        `<button class="gbtn glass" style="min-height:56px;flex:none">${icon} ${escape(t)}</button>`,
    )
    .join('');
  const options = dockScopes
    .map(
      (t, i) =>
        `<button role="option" class="gbtn" style="border:0;justify-content:flex-start;color:#F2FBFF;border-radius:16px;background:${i === 0 ? '#5FE3FF33' : 'transparent'}">${t}</button>`,
    )
    .join('');
  const hint = !q
    ? 'Try "signal" or "theme"'
    : found.length
      ? `${found.length} in Docs · sample`
      : 'Nothing yet, press Enter to ask';
  let html = dockStage()
    .replace(/<sc-if value="\{\{dockHasResults\}\}">([\s\S]*?)<\/sc-if>/, (_, inside) =>
      found.length ? inside.replace(/<sc-for[\s\S]*?<\/sc-for>/, results) : '',
    )
    .replace(/<sc-for list="\{\{dockChips\}\}"[\s\S]*?<\/sc-for>/, chips)
    .replace(/<sc-if value="\{\{dockOpen\}\}">([\s\S]*?)<\/sc-if>/, (_, inside) =>
      open ? inside.replace(/<sc-for[\s\S]*?<\/sc-for>/, options) : '',
    )
    .replace('{{dockQuery}}', escape(query))
    .replace('{{dockHint}}', escape(hint))
    .replace('{{dockScope}}', 'Docs')
    .replace('{{dockOpenAria}}', String(open))
    .replace('{{dockCaret}}', open ? '▲' : '▼');
  return faced(html);
};

/** The ground of the board's stage with the widget in the place of the board's dock. */
const dockMine = () => {
  const stage = dockStage();
  const ground = stage.slice(0, stage.indexOf('<sc-if value="{{dockHasResults}}">'));
  const attributes = {
    items: JSON.stringify(
      dockIndex.map(([title, hint]) => ({ title, hint, href: '/a', scope: 'Docs' })),
    ),
    scopes: JSON.stringify(dockScopes),
    suggestions: JSON.stringify(
      dockChips.map(([icon, t, query]) => ({ label: `${icon} ${t}`, query })),
    ),
    hint: 'Try "signal" or "theme"',
    'count-text': '{n} in {scope} · sample',
    'clear-name': 'New question',
    hotkey: 'k',
    ask: '',
    clear: '',
  };
  const written = Object.entries(attributes)
    .map(([name, value]) => ` ${name}="${escape(value)}"`)
    .join('');
  return faced(
    `${ground}<div style="position:absolute;left:40px;right:40px;top:40px;bottom:40px;display:flex;flex-direction:column"><ask-dock${written}></ask-dock></div></div>`,
  );
};

/**
 * The two scenes of the pair after the dock (US4.3), 446 by 440 each: the notices of `toast-stack` and the bar of
 * `reader-controls`. The board's script gives the notices (`toastData`) and the themes; both halves keep the ground
 * and the parts of the page, and the widget stands where the board draws the notices or the bar.
 */
const scene = { width: 446, height: 440 };
const pairLines = () => {
  const from = lines.findIndex((l) => l.startsWith('<div class="pair">'));
  const second = lines.findIndex(
    (l, at) => at > from + 1 && l.startsWith('<div class="stage" style='),
  );
  const end = lines.findIndex((l, at) => at > second && l.startsWith('<section'));
  return {
    toasts: lines.slice(from + 1, second).join('\n'),
    // the last `</div>` before the next section closes the pair.
    reader: lines
      .slice(second, end)
      .join('\n')
      .trimEnd()
      .replace(/<\/div>$/, ''),
  };
};

const notices = [
  ['Saved', 'Your draft is safe in this browser.', '#9DFF6A', 'ok'],
  ['Deployed', 'Pages finished the build in 41 s · sample', '#5FE3FF', 'info'],
  ['New comment', '"Ship it" on the pricing page · sample', '#FFB347', 'warn'],
];

const toastGround = () =>
  pairLines().toasts.replace('{{toastNote}}', '3 new').replace('onClick="{{toastAdd}}"', '');

const toastBoard = () =>
  faced(
    toastGround().replace(
      /<sc-for[\s\S]*?<\/sc-for>/,
      notices
        .map(
          ([title, body, c], k) =>
            `<div class="glass" style="display:flex;align-items:center;gap:14px;border-radius:24px;padding:12px 8px 12px 18px;transform:scale(${1 - k * 0.03})"><span style="flex:none;width:10px;height:10px;border-radius:50%;background:${c};box-shadow:0 0 12px ${c}"></span><div style="flex:1;min-width:0"><p style="margin:0;font:600 15px/1.25 'Inter Tight'">${title}</p><p style="margin:4px 0 0;font:400 13px/1.3 'Inter Tight';color:#D6EEF5CC">${escape(body)}</p></div><button class="gbtn" aria-label="Dismiss" style="width:40px;min-height:40px;padding:0;border:0;background:transparent;color:#F2FBFF"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg></button></div>`,
        )
        .join(''),
    ),
  );

const toastMine = () => {
  const items = JSON.stringify(
    notices.map(([title, body, , kind], at) => ({ id: String(at), title, body, kind })),
  );
  return faced(
    toastGround().replace(
      /<div role="log"[\s\S]*?<\/div>\n(?=<div style="position:absolute;left:28px;right:28px;bottom:28px)/,
      `<div style="position:absolute;left:28px;right:28px;top:72px;display:flex;flex-direction:column"><toast-stack clear items="${escape(items)}"></toast-stack></div>\n`,
    ),
  );
};

/** The themes of the board's script: name, ground, ink and muted ink. */
const readerThemes = [
  ['Night', '#071016', '#EAF6FA', '#D6EEF5B3'],
  ['Paper', '#F1ECE2', '#2A241B', '#5A5248'],
  ['Sepia', '#3A2A1C', '#F3E3CC', '#D9C3A3'],
];

const readerGround = (at) => {
  const [, ground, ink, muted] = readerThemes[at];
  return pairLines()
    .reader.replace('{{readerBg}}', ground)
    .replace('{{readerMuted}}', muted)
    .replace('{{readerFg}}', ink)
    .replace('{{readerSize}}', '17px');
};

const readerBoard = (at) => {
  const themes = readerThemes
    .map(
      ([name], i) =>
        `<button role="radio" aria-checked="${i === at}" class="gbtn" style="min-height:40px;padding:0 14px;border:0;font-size:13px;color:#F2FBFF;background:${i === at ? '#ffffff33;box-shadow:inset 0 1px 0 #ffffff55;backdrop-filter:blur(12px) saturate(150%);-webkit-backdrop-filter:blur(12px) saturate(150%)' : 'transparent'}">${name}</button>`,
    )
    .join('');
  return faced(
    readerGround(at)
      .replace(/<sc-for[\s\S]*?<\/sc-for>/, themes)
      .replace(/onClick="\{\{\w+\}\}"/g, '')
      .replace('{{readerPct}}', '100%'),
  );
};

const readerMine = (at, glass) => {
  const ground = readerGround(at);
  const bar = ground.indexOf('<div class="glass"');
  return faced(
    `${ground.slice(0, bar)}<div style="position:absolute;left:24px;right:24px;bottom:24px"><reader-controls ${glass} target="#story" theme="${readerThemes[at][0].toLowerCase()}"></reader-controls></div></div>`,
  );
};

/** Scrolls the text that the bar reads to the share that the board writes. */
const read38 = async (tab) => {
  await tab.evaluate(() => {
    const target = document.querySelector('#story');
    const top = target.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top + 0.385 * (target.offsetHeight - window.innerHeight));
  });
  await tab.waitForTimeout(600);
  await tab.mouse.move(0, 0);
  await tab.waitForTimeout(300);
};

const readerCard = (at, file, glass = 'clear') => ({
  tag: 'reader-controls',
  folder: 'us4.3',
  file,
  size: scene,
  story: true,
  markup: () => readerBoard(at),
  mine: () => readerMine(at, glass),
  attributes: {},
  act: read38,
});

/** Takes the focus rings off both halves, which the board has only on the one that has the focus. */
const noRing = (tab) =>
  tab.evaluate(() => {
    const style = document.createElement('style');
    style.textContent = ':focus-visible { outline: 0 !important; }';
    document.querySelector('ask-dock').shadowRoot.append(style);
  });

/** The three states of the dock: at rest, with results, and with the scope list open. */
const dockCard = (file, state, act) => ({
  tag: 'ask-dock',
  folder: 'us4.2',
  file,
  size: { width: 920, height: 460 },
  markup: () => dockBoard(state),
  mine: dockMine,
  apple: true,
  attributes: {},
  act: async (tab) => {
    await noRing(tab);
    await act(tab);
    await tab.mouse.move(0, 0);
    await tab.waitForTimeout(400);
  },
});

/** Takes the pointer and the focus off the card, so that nothing is drawn that the board does not draw. */
const still = async (tab) => {
  await tab.mouse.move(0, 0);
  await tab.evaluate(() => document.activeElement?.blur());
  await tab.waitForTimeout(400);
};

/** The updates card of the board's script (`unread`, `newTitle`, `newDot`) with its three new items. */
const updatesBoard = () => {
  const dot =
    '--g:#9FE3C166;flex:none;width:56px;height:56px;border-radius:50%;display:grid;place-items:center;font:700 22px/1 Chakra Petch;background:#9FE3C1;color:#0D0F0E;animation:glow 2s ease-in-out infinite alternate';
  return faced(
    cut('>WHATS-NEW</p>', 1, 5)
      .replace('{{newDot}}', dot)
      .replace('{{unread}}', '3')
      .replace('{{newTitle}}', '3 updates since your last visit'),
  );
};

/** The timer card of the board's script (`focus`, `focusLabel`) before it runs. */
const timerBoard = (label = 'focus-timer') =>
  faced(
    cut('>focus-timer</p>', 2, 4)
      .replace('focus-timer', label)
      .replace('{{focus}}', '25:00')
      .replace('{{focusLabel}}', 'start focus'),
  );

/** Holds the glow of the board and of the widget at its first frame, which is where it rests. */
const rest = async (tab) => {
  await tab.evaluate(() => {
    const host = document.querySelector('whats-new');
    [...document.getAnimations(), ...host.shadowRoot.getAnimations()].forEach((animation) => {
      animation.pause();
      animation.currentTime = 0;
    });
  });
  await still(tab);
};

/** The size of the badge and the 24 pixels of the widget's ground around it. */
const badge = { width: 172, height: 172 };

/** The badge of the board's editorial block, at an angle, on the ground of the board without its grain. */
const badgeBoard = (angle) => {
  const ring = lines.find((l) =>
    l.startsWith('<div style="position:relative;width:124px;height:124px"><svg'),
  );
  return faced(
    `<div style="box-sizing:border-box;width:172px;height:172px;padding:24px;background:#0C0B0A;color:#EDE6DA">${ring.replace('animation:spin 22s linear infinite', `transform:rotate(${angle}deg)`)}</div>`,
  );
};

/** The badge at rest, or after a scroll of 500 pixels, which turns it by 100 degrees. */
const badgeCard = (file, scrolled) => ({
  tag: 'scroll-badge',
  folder: 'us5.1',
  file,
  size: badge,
  story: scrolled,
  markup: () => badgeBoard(scrolled ? 100 : 0),
  mine: () => '<scroll-badge style="--w-radius:0"></scroll-badge>',
  attributes: {},
  act: async (tab) => {
    if (scrolled) await tab.evaluate(() => window.scrollTo(0, 500));
    await tab.waitForTimeout(600);
  },
});

/**
 * A part of the editorial block of the board, in the column that the board gives it at 1440 pixels (396 and 516), on
 * its ground without the grain, with the 24 pixels of the widget around it. The caption with the name of the widget
 * belongs to the board, not to the widget (D226).
 */
const editorialPart = (name, last, gap, column, fill) => {
  const from = lines.findIndex((l) => l.includes(`>${name}</span>`));
  // up to the line of `last`, the final part of the column.
  const end = lines.findIndex((l, at) => at > from && l.includes(last));
  const inside = lines.slice(from + 1, end + 1).join('\n');
  return faced(
    `<div style="box-sizing:border-box;width:${column + 48}px;padding:24px;background:#0C0B0A;color:#EDE6DA;line-height:normal"><div style="display:flex;flex-direction:column;gap:${gap}px">${fill(inside)}</div></div>`,
  );
};

const statBoard = () =>
  editorialPart('big-stat', 'statReplay', 22, 396, (inside) =>
    inside
      .replace('{{statValue}}', '6226')
      .replace('clamp(40px,4.6vw,60px)', '60px')
      .replace(' onClick="{{statReplay}}"', ''),
  );

/** The photo stack of the board's script (`photos`) with the picture at this place on top. */
const stackBoard = (ph) => {
  const fields = [
    [
      'linear-gradient(180deg,#9FB7C9 0%,#D9E2E6 38%,#3E5C4C 39%,#5F7A52 70%,#8A9A6A 100%)',
      'Cottage',
    ],
    ['linear-gradient(180deg,#B9C7D1 0%,#E7DCC6 45%,#2E4A5C 46%,#1D3442 100%)', 'Coast'],
    ['linear-gradient(180deg,#C9D3DA 0%,#8FA3B0 40%,#4B5A3E 41%,#6B5B3E 100%)', 'Cliffs'],
  ];
  const photos = [0, 1, 2]
    .map((k) => {
      const [ground] = fields[(ph + k) % 3];
      return `<div class="photo" style="background:${ground};left:${[120, 30, 220][k]}px;top:${[40, 90, 110][k]}px;z-index:${3 - k};transform:rotate(${[-4, -11, 8][k]}deg)${k ? ' scale(.92)' : ''}"></div>`;
    })
    .join('');
  return editorialPart('photo-stack', '{{photoCount}}', 18, 516, (inside) =>
    inside
      .replace(/<sc-for[\s\S]*?<\/sc-for>/, photos)
      .replace('{{photoTitle}}', fields[ph][1])
      .replace('{{photoCount}}', `${ph + 1} / 3`)
      .replace(/ onClick="\{\{\w+\}\}"/g, ''),
  );
};

/** `big-stat` once it has counted. */
const statCard = {
  tag: 'big-stat',
  folder: 'us5.2',
  file: 'board-vs-widget-big-stat.png',
  size: { width: 444, height: 380 },
  markup: statBoard,
  mine: () =>
    '<big-stat style="--w-radius:0;width:444px" value="6226" unit="km" before="Along" after="of coastline" note="the number counts up when the block scrolls in · sample number" cta="See the route"></big-stat>',
  attributes: {},
  act: async (tab) => {
    await tab.waitForTimeout(1800);
  },
};

/** `photo-stack` with its placeholders, at rest or after one step. */
const stackCard = (file, stepped) => ({
  tag: 'photo-stack',
  folder: 'us5.2',
  file,
  size: { width: 564, height: 464 },
  markup: () => stackBoard(stepped ? 1 : 0),
  mine: () => '<photo-stack style="--w-radius:0;width:564px"></photo-stack>',
  attributes: {},
  act: async (tab) => {
    if (stepped) await tab.locator('photo-stack button').nth(1).click();
    await still(tab);
    await tab.waitForTimeout(400);
  },
});

const story = 'The story that the read meter follows. ';
const cards = {
  'big-stat': statCard,
  'photo-stack': stackCard('board-vs-widget-photo-stack.png', false),
  'photo-stack-stepped': stackCard('board-vs-widget-photo-stack-stepped.png', true),
  'scroll-badge': badgeCard('board-vs-widget-scroll-badge.png', false),
  'scroll-badge-turned': badgeCard('board-vs-widget-scroll-badge-turned.png', true),
  'toast-stack': {
    folder: 'us4.3',
    file: 'board-vs-widget-toast-stack.png',
    size: scene,
    markup: toastBoard,
    mine: toastMine,
    attributes: {},
    act: async (tab) => {
      await tab.mouse.move(0, 0);
      await tab.waitForTimeout(400);
    },
  },
  'reader-controls': readerCard(0, 'board-vs-widget-reader-controls.png'),
  'reader-controls-paper': readerCard(1, 'board-vs-widget-reader-controls-paper.png'),
  // the default glass in the Paper theme, the light one of AC-04, which a host page gets (D254).
  'reader-controls-paper-default': readerCard(
    1,
    'board-vs-widget-reader-controls-paper-default.png',
    '',
  ),
  'reader-controls-sepia': readerCard(2, 'board-vs-widget-reader-controls-sepia.png'),
  'ask-dock': dockCard('board-vs-widget-ask-dock.png', {}, async () => {}),
  'ask-dock-results': dockCard('board-vs-widget-ask-dock-results.png', { query: 's' }, (tab) =>
    tab.locator('ask-dock input').fill('s'),
  ),
  'ask-dock-scopes': dockCard('board-vs-widget-ask-dock-scopes.png', { open: true }, (tab) =>
    tab.locator('ask-dock .c-pick > button').click(),
  ),
  'qr-share': {
    folder: 'us3.2',
    file: 'board-vs-widget-qr-share.png',
    markup: () => qrBoard(false),
    attributes: { href: 'https://site.com/p/42' },
    act: still,
  },
  'qr-share-frame': {
    tag: 'qr-share',
    folder: 'us3.2',
    file: 'board-vs-widget-qr-share-frame.png',
    markup: () => qrBoard(true),
    attributes: { href: 'https://site.com/p/42' },
    act: async (tab) => {
      await tab.locator('qr-share').evaluate((host) => {
        host.shadowRoot.querySelectorAll('.modules, .plate').forEach((node) => {
          node.style.visibility = 'hidden';
        });
      });
      await still(tab);
    },
  },
  'whats-new': {
    folder: 'us2.9',
    file: 'board-vs-widget-whats-new.png',
    markup: updatesBoard,
    attributes: {},
    act: rest,
  },
  'pomodoro-timer': {
    folder: 'us2.9',
    file: 'board-vs-widget-pomodoro-timer.png',
    markup: () => timerBoard(),
    attributes: {},
    act: still,
  },
  'pomodoro-timer-round-2': {
    tag: 'pomodoro-timer',
    folder: 'us2.9',
    file: 'board-vs-widget-pomodoro-timer-round-2.png',
    // the name of the gallery widget (Q11) in the board's place of `focus-timer`, so that the rest compares.
    markup: () => timerBoard('pomodoro-timer'),
    attributes: {},
    install: true,
    // a round of 25 minutes and its break of 5 leave the next round waiting.
    act: async (tab) => {
      await tab.locator('pomodoro-timer button').click();
      await tab.clock.runFor(30 * 60_000 + 1000);
      await tab.mouse.move(0, 0);
      await tab.evaluate(() => document.activeElement?.blur());
    },
  },
  'copy-command': {
    folder: 'us2.8',
    file: 'board-vs-widget-copy-command.png',
    markup: () => copyBoard('COPY'),
    attributes: {},
    act: still,
  },
  'copy-command-copied': {
    tag: 'copy-command',
    folder: 'us2.8',
    file: 'board-vs-widget-copy-command-copied.png',
    markup: () => copyBoard('COPIED ✓'),
    attributes: {},
    act: async (tab) => {
      // a clipboard that takes the text, which a headless browser may refuse.
      await tab.evaluate(() => {
        window.navigator.clipboard.writeText = async () => {};
      });
      await tab.locator('copy-command .c-btn').click();
      await still(tab);
    },
  },
  'contrast-check': {
    folder: 'us2.8',
    file: 'board-vs-widget-contrast-check.png',
    markup: () => faced(cut('>CONTRAST-CHECK</p>', 1, 4)),
    attributes: {},
    act: still,
  },
  'recipe-scale': {
    folder: 'us2.8',
    file: 'board-vs-widget-recipe-scale.png',
    markup: () => recipeBoard(4),
    attributes: {},
    act: still,
  },
  'recipe-scale-scaled': {
    tag: 'recipe-scale',
    folder: 'us2.8',
    file: 'board-vs-widget-recipe-scale-scaled.png',
    markup: () => recipeBoard(5),
    attributes: {},
    act: async (tab) => {
      await tab.locator('recipe-scale button').nth(1).click();
      await still(tab);
    },
  },
  'cart-chip': {
    folder: 'us2.6',
    file: 'board-vs-widget-cart-chip.png',
    markup: () => cartBoard(2),
    attributes: {},
    act: async (tab) => {
      await tab.waitForTimeout(400);
    },
  },
  'cart-chip-free': {
    tag: 'cart-chip',
    folder: 'us2.6',
    file: 'board-vs-widget-cart-chip-free.png',
    markup: () => cartBoard(4),
    attributes: {},
    act: async (tab) => {
      const more = tab.locator('cart-chip button').nth(1);
      await more.click();
      await more.click();
      await tab.mouse.move(0, 0);
      await tab.evaluate(() => document.activeElement?.blur());
      await tab.waitForTimeout(400);
    },
  },
  'launch-countdown': {
    folder: 'us2.6',
    file: 'board-vs-widget-launch-countdown.png',
    markup: () => faced(cut('>launch-countdown</p>', 3, 4)),
    attributes: {},
    act: async (tab) => {
      await tab.waitForTimeout(400);
    },
  },
  'before-after': {
    folder: 'us2.7',
    file: 'board-vs-widget-before-after.png',
    markup: () => compareCard(50),
    attributes: {},
    act: still,
  },
  'before-after-moved': {
    tag: 'before-after',
    folder: 'us2.7',
    file: 'board-vs-widget-before-after-moved.png',
    markup: () => compareCard(25),
    attributes: {},
    act: async (tab) => {
      const box = await tab.locator('before-after .cmp').boundingBox();
      await tab.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
      await tab.mouse.down();
      await tab.mouse.move(box.x + box.width * 0.25, box.y + box.height / 2, { steps: 5 });
      await tab.mouse.up();
      await still(tab);
    },
  },
  'audio-clip': {
    folder: 'us2.7',
    file: 'board-vs-widget-audio-clip.png',
    markup: audioCard,
    attributes: {},
    act: still,
  },
  'testimonial-card': {
    folder: 'us2.6',
    file: 'board-vs-widget-testimonial-card.png',
    markup: () => faced(cut('>testimonial</p>', 2, 4)),
    attributes: {},
    act: async (tab) => {
      await tab.waitForTimeout(400);
    },
  },
  'slot-picker': {
    folder: 'us2.4',
    file: 'board-vs-widget-slot-picker.png',
    markup: () => {
      // the buttons of the board's script (`days`, `slots`), with its default day and time chosen.
      const button = (text, style, on) =>
        `<button style="${style}${on ? 'background:#F2C230;color:#1C1C1C' : 'background:transparent;color:#F2C230'}">${text}</button>`;
      const days = ['Mon 12', 'Tue 13', 'Wed 14', 'Thu 15'].map((d, i) =>
        button(
          d,
          'min-height:44px;padding:0;border-radius:12px;font:700 11px/1.2 Space Mono;word-spacing:-.4em;border:1.5px solid #8A6E1C;',
          i === 1,
        ),
      );
      const times = ['09:30', '11:00', '14:00', '16:30'].map((t, i) =>
        button(
          t,
          `min-height:44px;border-radius:12px;font:700 14px/1 Space Mono;border:1.5px ${i === 2 ? 'solid' : 'dashed'} #8A6E1C;`,
          i === 2,
        ),
      );
      const lists = [days.join(''), times.join('')];
      return faced(
        cut('>slot-picker</p>', 1, 5)
          .replace(/<sc-for[\s\S]*?<\/sc-for>/g, () => lists.shift())
          .replace('{{slotNote}}', '30 min call · Tue 13, 14:00 CET'),
      );
    },
    attributes: {},
    act: async (tab) => {
      await tab.waitForTimeout(400);
    },
  },
  'waitlist-card': {
    folder: 'us2.4',
    file: 'board-vs-widget-waitlist-card.png',
    markup: () => faced(cut('>WAITLIST</p>', 1, 7)),
    attributes: {},
    act: async (tab) => {
      await tab.waitForTimeout(400);
    },
  },
  'poll-card': {
    folder: 'us2.4',
    file: 'board-vs-widget-poll-card.png',
    markup: () => pollBoard([14, 9, 3], -1),
    attributes: {},
    act: async (tab) => {
      await tab.waitForTimeout(400);
    },
  },
  'poll-card-voted': {
    tag: 'poll-card',
    folder: 'us2.4',
    file: 'board-vs-widget-poll-card-voted.png',
    markup: () => pollBoard([15, 9, 3], 0),
    attributes: {},
    act: async (tab) => {
      await tab.locator('poll-card .opt').first().click();
      await tab.mouse.move(0, 0);
      await tab.evaluate(() => document.activeElement?.blur());
      await tab.waitForTimeout(400);
    },
  },
  'consent-card': {
    folder: 'us2.4',
    file: 'board-vs-widget-consent-card.png',
    markup: () => consentBoard([true, false, false]),
    attributes: {},
    act: async (tab) => {
      await tab.waitForTimeout(400);
    },
  },
  'consent-card-flipped': {
    tag: 'consent-card',
    folder: 'us2.4',
    file: 'board-vs-widget-consent-card-flipped.png',
    markup: () => consentBoard([true, true, false]),
    attributes: {},
    act: async (tab) => {
      await tab.locator('consent-card [role="switch"]').nth(1).click();
      await tab.mouse.move(0, 0);
      await tab.evaluate(() => document.activeElement?.blur());
      await tab.waitForTimeout(600);
    },
  },
  'team-clock': {
    folder: 'us2.3',
    file: 'board-vs-widget-team-clock.png',
    // the time of the board card: 22:14 in Prague, 16:14 in New York and 06:14 in Tokyo.
    time: '2027-01-15T21:14:00Z',
    markup: () => {
      // the rows and dots of the board's script (`zones`).
      const rows = [
        ['Prague', '22:14', '#F6E3A8', false],
        ['New York', '16:14', '#FFB347', true],
        ['Tokyo', '06:14', '#F6E3A8', true],
      ]
        .map(([city, time, colour, sun]) => {
          const dot = `width:12px;height:12px;border-radius:50%;${sun ? `background:${colour};box-shadow:0 0 10px ${colour}` : `border:1.5px solid ${colour}`}`;
          return `<div style="display:flex;align-items:center;gap:10px"><span style="${dot}"></span><span style="flex:1">${city}</span><span style="font-family:'JetBrains Mono';font-size:14px">${time}</span></div>`;
        })
        .join('');
      return faced(cut('>team-clock</p>', 1, 5).replace(/<sc-for[\s\S]*?<\/sc-for>/, rows));
    },
    attributes: {},
    act: async (tab) => {
      await tab.waitForTimeout(600);
    },
  },
  'price-toggle': {
    folder: 'us2.3',
    file: 'board-vs-widget-price-toggle.png',
    markup: () => {
      // the two segments of the board's script (`plans`), with the monthly plan chosen.
      const segments = [
        ['Monthly', true],
        ['Yearly', false],
      ]
        .map(
          ([name, on]) =>
            `<button style="flex:1;min-height:40px;border:0;border-radius:999px;font:700 14px/1 Familjen Grotesk;background:${on ? '#2533D9' : 'transparent'};color:${on ? '#F2EFE6' : '#2533D9'}">${name}</button>`,
        )
        .join('');
      return faced(
        cut('>price-toggle</p>', 1, 5)
          .replace(/<sc-for[\s\S]*?<\/sc-for>/, segments)
          .replace('{{planNote}}', 'a month, cancel any time'),
      );
    },
    attributes: {},
    act: async (tab) => {
      await tab.waitForTimeout(400);
    },
  },
  'otp-input': {
    folder: 'us2.5',
    file: 'board-vs-widget.png',
    markup: () => {
      const cells = ['4', '1', '7', '', '', '']
        .map(
          (d, i) =>
            `<span style="height:44px;display:grid;place-items:center;font:700 22px/1 Chakra Petch;border:1px solid ${i === 3 ? '#9DFF6A' : '#9DFF6A55'};background:${i === 3 ? '#9DFF6A1A;backdrop-filter:blur(12px) saturate(150%);-webkit-backdrop-filter:blur(12px) saturate(150%)' : 'transparent'}">${d}</span>`,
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

/** Draws one half of the pair alone, with its shadow, and reads the picture. */
const half = async (tab, shown, hidden, x, size) => {
  await tab.evaluate(
    ([on, off]) => {
      document.querySelector(on).style.visibility = 'visible';
      document.querySelector(off).style.visibility = 'hidden';
    },
    [shown, hidden],
  );
  const pair = await tab.locator('.pair').boundingBox();
  const picture = await tab.screenshot({
    clip: { x: pair.x + x, y: pair.y, ...size },
    animations: 'allow',
  });
  return PNG.sync.read(picture);
};

/** Compares the two halves pixel by pixel and writes the picture of the differences. */
const compare = async (tab, name, folder, scene) => {
  const size = scene ?? { width: 300, height: 400 };
  const offset = scene ? scene.width + 40 : 300;
  const board = await half(tab, '#board', '#mine', 0, size);
  const mine = await half(tab, '#mine', '#board', offset, size);
  const out = new PNG({ width: board.width, height: board.height });
  let count = 0;
  let large = 0;
  let max = 0;
  let box = [Infinity, Infinity, -1, -1];
  for (let y = 0; y < board.height; y += 1) {
    for (let x = 0; x < board.width; x += 1) {
      const at = (y * board.width + x) * 4;
      const d = Math.max(...[0, 1, 2].map((c) => Math.abs(board.data[at + c] - mine.data[at + c])));
      // only the differences over 8 are marked: below that lies the dither of a gradient and of a shadow.
      out.data.set(d > 8 ? [255, 0, 255, 255] : board.data.subarray(at, at + 4), at);
      if (!d) continue;
      count += 1;
      large += d > 8 ? 1 : 0;
      max = Math.max(max, d);
      box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)];
    }
  }
  await mkdir(folder, { recursive: true });
  await writeFile(`${folder}/${name}.png`, PNG.sync.write(out));
  console.log(name, JSON.stringify({ count, max, box, over8: large }));
};

const wanted = process.argv.slice(2);
const chosen = Object.entries(cards).filter(
  ([name]) => wanted.length === 0 || wanted.includes(name),
);
const built = await buildSession([...new Set(chosen.map(([name, card]) => card.tag ?? name))]);
const pages = chosen.map(([name, card]) => {
  const widget = card.mine
    ? sessionPage([], { width: card.size.width }).replace(
        `<script src=`,
        `${card.mine()}<script src=`,
      )
    : sessionPage([{ tag: card.tag ?? name, attributes: card.attributes }], { width: 260 });
  const html = widget
    .replace(
      '</style>',
      `${faced(css)}${card.size ? faced(sceneCss) : ''}.stage{margin:0;width:${card.size?.width ?? 920}px;height:${card.size?.height ?? 460}px}.w{margin:0;transform:none!important}#board{line-height:normal}.cap{margin:0}.pair{display:flex;gap:40px;align-items:flex-start;padding:20px;background:#F1F0EC;position:sticky;top:0}</style>`,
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
    async (engine, browser) => {
      for (const [name, card] of chosen) {
        const context = await browser.newContext({
          viewport: card.size ? { width: 1960, height: 520 } : { width: 760, height: 460 },
          deviceScaleFactor: 2,
          ...(card.apple
            ? { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36' }
            : {}),
        });
        await installFixtures(context);
        if (card.time) await context.clock.setFixedTime(new Date(card.time));
        if (card.install) await context.clock.install();
        const tab = await context.newPage();
        await tab.goto(`${local.origin}${base}/compare-${name}.html`);
        await tab.evaluate(() => document.fonts.ready);
        await tab.waitForFunction((t) => document.querySelector(t)?.shadowRoot, card.tag ?? name);
        await card.act(tab);
        await mkdir(`${session}/captures/${card.folder}`, { recursive: true });
        await tab.locator('.pair').screenshot({
          path: `${session}/captures/${card.folder}/${engine === 'chromium' ? card.file : card.file.replace('.png', `-${engine}.png`)}`,
        });
        if (process.env.PIXELS)
          await compare(
            tab,
            `${name}${engine === 'chromium' ? '' : `-${engine}`}`,
            process.env.PIXELS,
            card.size,
          );
        await context.close();
      }
    },
    (process.env.ENGINES ?? 'chromium').split(','),
  );
} finally {
  local.close();
}
process.exit();
