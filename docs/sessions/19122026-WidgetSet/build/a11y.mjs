import { args, base, eachEngine, serveBuilt, stamp, writeRecord } from './lib.mjs';
import { engineNames } from './lists.mjs';
import { buildControls, controlsPage } from './controlsPage.mjs';

/*
 * The accessibility pass of the twelve control patterns (US1.2, AC-07). No real screen reader is driven here: it reads
 * what a screen reader is given. For every pattern, in the three engines, it takes the accessibility tree of the
 * browser (`ariaSnapshot`: role, name, state and value of each node, through the shadow root), walks the pattern by
 * keyboard the way a user would, and takes the tree again after every step, so a change of state, value or live
 * text shows. Every step names the lines that must be in the tree afterwards (`expect`) and the lines that must not
 * (`absent`); a missing one is a problem. The trees are kept in the record.
 *
 *   node docs/sessions/19122026-WidgetSet/build/a11y.mjs [--engines chromium,firefox,webkit]
 *
 * Run from the repository root, on Node 22. The record goes to `measure/a11y.json`.
 */
const options = args();
const only = typeof options.engines === 'string' ? options.engines.split(',') : engineNames;

const root = (page) => page.locator('controls-probe');
const tree = (page, pattern) => root(page).locator(`[data-pattern="${pattern}"]`).ariaSnapshot();
const focus = async (page, selector) => {
  await page.evaluate((s) => {
    document.querySelector('controls-probe').shadowRoot.querySelector(s).focus();
  }, selector);
};
/** The value attributes of the slider, which the snapshot does not print. */
const sliderAttrs = (page) =>
  page.evaluate(() => {
    const el = document
      .querySelector('controls-probe')
      .shadowRoot.querySelector('[data-pattern=slider] input');
    const a = (n) => el.getAttribute(n);
    return `\nnow=${el.value} text=${a('aria-valuetext')} min=${el.min} max=${el.max}`;
  });
const press = (page, key) => page.keyboard.press(key);

/** Every pattern: its steps. A step is `[label, act, expect[], absent[]]`; `act` may be null (the tree as it is). */
const patterns = (page) => [
  [
    'segmented',
    [
      [
        'at rest',
        null,
        ['radiogroup "Billing"', 'radio "Monthly" [checked]', 'radio "Yearly"'],
        [],
      ],
      [
        'ArrowRight',
        async () => {
          await focus(page, '[data-pattern=segmented] [role=radio][aria-checked=true]');
          await press(page, 'ArrowRight');
        },
        ['radio "Yearly" [checked]'],
        ['radio "Monthly" [checked]'],
      ],
    ],
  ],
  [
    'tabs',
    [
      [
        'at rest',
        null,
        ['tablist "Package manager"', 'tab "npm" [selected]', 'tab "pnpm"', 'tabpanel "npm"'],
        [],
      ],
      [
        'ArrowRight',
        async () => {
          await focus(page, '[data-pattern=tabs] [role=tab][aria-selected=true]');
          await press(page, 'ArrowRight');
        },
        ['tab "pnpm" [selected]', 'tabpanel "pnpm"'],
        ['tab "npm" [selected]'],
      ],
    ],
  ],
  [
    'stepper',
    [
      [
        'at rest',
        null,
        ['group "Servings"', 'button "More servings"', 'button "Fewer servings"', '2 servings'],
        [],
      ],
      [
        'press More twice (to the limit)',
        async () => {
          const more = root(page)
            .locator('[data-pattern=stepper]')
            .getByRole('button', { name: 'More servings' });
          await more.click();
          await more.click();
        },
        ['4 servings', 'button "More servings" [disabled]'],
        [],
      ],
    ],
  ],
  [
    'switch',
    [
      [
        'at rest',
        null,
        ['switch "Analytics"', 'switch "Necessary, always on" [checked]'],
        ['switch "Analytics" [checked]'],
      ],
      [
        'Space on Analytics',
        async () => {
          await focus(page, '[data-pattern=switch] [role=switch]');
          await press(page, 'Space');
        },
        ['switch "Analytics" [checked]'],
        [],
      ],
      [
        'Space on the locked one',
        async () => {
          await root(page)
            .locator('[data-pattern=switch]')
            .getByRole('switch', { name: 'Necessary, always on' })
            .focus();
          await press(page, 'Space');
        },
        ['switch "Necessary, always on" [checked]'],
        [],
      ],
    ],
  ],
  [
    'slider',
    [
      [
        'at rest',
        null,
        ['slider "Divider"', 'now=50', 'text=Before 50 percent', 'min=0', 'max=100'],
        [],
      ],
      [
        'ArrowRight',
        async () => {
          await focus(page, '[data-pattern=slider] input');
          await press(page, 'ArrowRight');
        },
        ['slider "Divider"', 'now=55', 'text=Before 55 percent'],
        [],
      ],
    ],
  ],
  [
    'code cells',
    [
      ['at rest', null, ['textbox "Code"'], []],
      [
        'type 123',
        async () => {
          await root(page)
            .locator('[data-pattern="code cells"]')
            .getByRole('textbox', { name: 'Code' })
            .focus();
          await page.keyboard.type('123');
        },
        ['textbox "Code": "123"'],
        [],
      ],
    ],
  ],
  [
    'text field',
    [
      ['at rest', null, ['textbox "Your email"'], []],
      [
        'submit a wrong value',
        async () => {
          await root(page)
            .locator('[data-pattern="text field"]')
            .getByRole('textbox', { name: 'Your email' })
            .focus();
          await page.keyboard.type('nobody');
          await press(page, 'Enter');
        },
        ['textbox "Your email" [invalid]', 'Enter an email like name@site.com'],
        [],
      ],
    ],
  ],
  [
    'search field',
    [
      ['at rest', null, ['combobox "Search the docs"'], []],
      [
        'focus, then ArrowDown',
        async () => {
          await root(page).locator('[data-pattern="search field"]').getByRole('combobox').focus();
          await press(page, 'ArrowDown');
        },
        ['combobox "Search the docs" [expanded]', 'listbox', 'option "Signals"', '3 found'],
        [],
      ],
      [
        'Escape closes the list',
        async () => {
          await press(page, 'Escape');
        },
        ['combobox "Search the docs"'],
        ['option "Signals"'],
      ],
    ],
  ],
  [
    'picker',
    [
      ['at rest', null, ['button "Search in: Everywhere"'], []],
      [
        'open by Enter, ArrowDown',
        async () => {
          await root(page).locator('[data-pattern=picker]').getByRole('button').focus();
          await press(page, 'Enter');
          await press(page, 'ArrowDown');
        },
        ['button "Search in: Everywhere" [expanded]', 'listbox', 'option "Guides"'],
        [],
      ],
      [
        'Enter chooses',
        async () => {
          await press(page, 'Enter');
        },
        ['button "Search in: Guides"'],
        [],
      ],
    ],
  ],
  [
    'notice list',
    [
      [
        'at rest',
        null,
        ['log "Notifications"', 'button "Dismiss Saved"', 'button "Dismiss Sent"'],
        [],
      ],
      [
        'dismiss Saved',
        async () => {
          await root(page)
            .locator('[data-pattern="notice list"]')
            .getByRole('button', { name: 'Dismiss Saved' })
            .click();
        },
        ['button "Dismiss Sent"'],
        ['button "Dismiss Saved"'],
      ],
    ],
  ],
  [
    'previous and next',
    [
      [
        'at rest',
        null,
        ['button "Previous photo"', 'button "Next photo"', 'status'],
        ['Photo 1 of 3'],
      ],
      [
        'Next',
        async () => {
          await root(page)
            .locator('[data-pattern="previous and next"]')
            .getByRole('button', { name: 'Next photo' })
            .click();
        },
        ['Photo 2 of 3'],
        [],
      ],
    ],
  ],
  ['action', [['at rest', null, ['button "Join"', 'link "Docs"'], []]]],
  [
    'copy',
    [
      ['at rest', null, ['textbox "Command"', 'button "Copy"'], []],
      [
        'press Copy (no clipboard permission: by hand)',
        async () => {
          await root(page)
            .locator('[data-pattern=copy]')
            .getByRole('button', { name: 'Copy' })
            .click();
          await page.waitForTimeout(150);
        },
        ['status: '],
        [],
      ],
    ],
  ],
];

const built = await buildControls();
const server = await serveBuilt(built, [
  { path: '/clean-360.html', html: controlsPage({ width: 360 }) },
]);
try {
  const engines = await eachEngine(async (_name, browser) => {
    const out = { patterns: {}, problems: [] };
    const context = await browser.newContext({
      viewport: { width: 700, height: 900 },
      colorScheme: 'dark',
    });
    const page = await context.newPage();
    await page.goto(`${server.origin}${base}/clean-360.html`);
    await page.evaluate(() => document.fonts.ready);
    for (const [pattern, steps] of patterns(page)) {
      out.patterns[pattern] = [];
      for (const [label, act, expect, absent] of steps) {
        if (act) await act();
        let text = await tree(page, pattern);
        if (pattern === 'slider') text += await sliderAttrs(page);
        const missing = expect.filter((line) => !text.includes(line));
        const present = absent.filter((line) => text.includes(line));
        out.patterns[pattern].push({ step: label, tree: text, missing, present });
        for (const m of missing) out.problems.push(`${pattern} / ${label}: missing ${m}`);
        for (const m of present) out.problems.push(`${pattern} / ${label}: still has ${m}`);
      }
    }
    await context.close();
    return out;
  }, only);
  const problems = Object.entries(engines).flatMap(([e, r]) =>
    r.problems.map((p) => `${e} / ${p}`),
  );
  const record = {
    ...(await stamp('a11y')),
    status: 'measured',
    story: 'US1.2',
    args: options,
    engines,
    problems,
  };
  console.log(`a11y: ${problems.length} problems`);
  problems.slice(0, 80).forEach((p) => console.log(`  ${p}`));
  console.log(await writeRecord('a11y', record));
  process.exitCode = problems.length ? 1 : 0;
} finally {
  server.close();
}
