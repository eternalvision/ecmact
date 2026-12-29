import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mount } from 'ecmact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { disposeRouters, makeRouter, resetLocale, useLocale } from '@tests/helpers';
import { WidgetFrame } from '@site/ui/widgetFrame';
import { notFound } from '@site/pages/notFound';
import { widgetsPage } from '@site/pages/widgets';
import { Dock } from '@site/ui/dock';

afterEach(() => {
  disposeRouters();
  document.body.replaceChildren();
});

describe('notFound', () => {
  it('says so and offers two ways out', () => {
    const page = notFound(makeRouter('/nope'));
    mount(document.body, page);
    expect(page.querySelector('h1')?.textContent).toBe('Page not found');
    expect([...page.querySelectorAll('a')].map((a) => a.textContent)).toEqual([
      'Back to the home page',
      'Read the docs',
    ]);
  });
});

describe('notFound, the sheet (W07)', () => {
  it('shows the decorative 404 above the heading, and the pills solid then ghost', () => {
    const page = notFound(makeRouter('/nope'));
    const code = page.querySelector('.nf-code');
    expect(code?.textContent).toBe('404');
    expect(code?.getAttribute('aria-hidden')).toBe('true');
    expect(page.className).toContain('nf');
    expect(page.querySelector('.nf-code + h1')).not.toBeNull();
    expect([...page.querySelectorAll('a')].map((a) => a.className)).toEqual([
      'pill solid',
      'pill ghost',
    ]);
  });
});

describe('notFound, the way back', () => {
  it('is the main region, and its links lead home and to the documentation', () => {
    const page = notFound(makeRouter('/nope'));
    expect(page.localName).toBe('main');
    expect([...page.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      '/',
      '/docs',
    ]);
  });
});

describe('notFound in Russian', () => {
  it('says so in Russian', async () => {
    await useLocale('ru');
    const page = notFound(makeRouter('/nope'));
    expect(page.querySelector('h1')?.textContent).toBe('Страница не найдена');
    expect([...page.querySelectorAll('a')].map((a) => a.textContent)).toEqual([
      'На главную',
      'Читать документацию',
    ]);
    await resetLocale();
  });
});

describe('the calm views (M06)', () => {
  const root = resolve(import.meta.dirname, '../..');
  const views = [
    'src/pages/notFound.ts',
    'src/ui/widgetFrame.ts',
    'src/pages/starterPreview.ts',
    'src/ui/starterDialog.ts',
  ];
  // D130: the pulse of the nodes of the logo is the one motion of the bar. Its media blocks are cut out of the sheet
  // here, and nothing else is; `tests/lib/brand.test.ts` holds that they are the only rules that animate a node.
  const sheet = readFileSync(resolve(root, 'src/styles/site.css'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/@media [^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, (block) =>
      /^@media \(prefers-reduced-motion: no-preference\)[^{]*\{\s*\.logo:(hover|focus-visible) \.logo-node\s*\{\s*animation: pulse/.test(
        block,
      )
        ? ''
        : block,
    );

  it.each(views)('%s has no animation and no scroll listener', (view) => {
    const source = readFileSync(resolve(root, view), 'utf8');
    expect(source).not.toMatch(/animation|keyframes|requestAnimationFrame|IntersectionObserver/i);
    expect(source).not.toMatch(/['"]scroll['"]|onscroll|scrollend/i);
  });

  it('has no animation, and no transition over 200 ms, in any rule of the page or the dock', () => {
    const router = makeRouter('/nope');
    const page = notFound(router);
    document.body.append(page, Dock(router));
    const classes = new Set(
      [...document.body.querySelectorAll('[class]')].flatMap((element) => [...element.classList]),
    );
    classes.add('nf');
    const rules = [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((match) =>
      [...classes].some((name) => new RegExp(`\\.${name}(?![\\w-])`).test(match[1]!)),
    );
    expect(rules.length).toBeGreaterThan(20);
    rules.forEach((match) => {
      // the one animation a code block has: the drift of its grain while it is hovered.
      expect(match[2]!.replace(/animation: code-drift[^;]*;/, ''), match[1]).not.toMatch(
        /animation/,
      );
      [...match[2]!.matchAll(/transition:[^;]*/g)].forEach((transition) =>
        [...transition[0].matchAll(/([\d.]+)(m?s)/g)].forEach((time) =>
          expect(Number(time[1]) * (time[2] === 's' ? 1000 : 1), match[1]).toBeLessThanOrEqual(200),
        ),
      );
    });
  });

  it('has no animation, and no transition over 200 ms, in any rule of the widget frame of a guide', () => {
    const router = makeRouter('/docs/signals');
    document.body.append(WidgetFrame('slot-picker')!, Dock(router));
    const classes = new Set(
      [...document.body.querySelectorAll('[class]')].flatMap((element) => [...element.classList]),
    );
    ['demo', 'demo-notes', 'tabs', 'tab', 'stage-bar', 'stage'].forEach((name) =>
      expect(classes.has(name), name).toBe(true),
    );
    const rules = [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((match) =>
      [...classes].some((name) => new RegExp(`\\.${name}(?![\\w-])`).test(match[1]!)),
    );
    expect(rules.length).toBeGreaterThan(20);
    rules.forEach((match) => {
      // the one animation a code block has: the drift of its grain while it is hovered.
      expect(match[2]!.replace(/animation: code-drift[^;]*;/, ''), match[1]).not.toMatch(
        /animation/,
      );
      [...match[2]!.matchAll(/transition:[^;]*/g)].forEach((transition) =>
        [...transition[0].matchAll(/([\d.]+)(m?s)/g)].forEach((time) =>
          expect(Number(time[1]) * (time[2] === 's' ? 1000 : 1), match[1]).toBeLessThanOrEqual(200),
        ),
      );
    });
  });

  it('keeps the source of the widget gallery page calm: no animation and no scroll listener', () => {
    const source = readFileSync(resolve(root, 'src/pages/widgets.ts'), 'utf8');
    expect(source).not.toMatch(/animation|keyframes|requestAnimationFrame|IntersectionObserver/i);
    expect(source).not.toMatch(/['"]scroll['"]|onscroll|scrollend/i);
  });

  it('lets the stage of the gallery run the closed list of animations and nothing else (deck M06)', () => {
    const deck = readFileSync(resolve(root, 'src/styles/deck.css'), 'utf8');
    const named = [...deck.matchAll(/animation(?:-name)?:\s*([\w-]+)/g)].map(([, name]) => name!);
    expect(named.length).toBeGreaterThan(3);
    named.forEach((name) =>
      expect([
        'deck-rise',
        'deck-arrive',
        'deck-glass',
        'deck-bob',
        'deck-floor',
        'none',
      ]).toContain(name),
    );
  });

  it('has no animation, and no transition over 200 ms, in any rule of the part under the stage', async () => {
    vi.useFakeTimers();
    const page = widgetsPage();
    document.body.append(page);
    await vi.advanceTimersByTimeAsync(2000);
    vi.useRealTimers();
    page.querySelector<HTMLButtonElement>('.deck-all')!.click();
    const under = page.querySelector('.deck-under')!;
    const classes = new Set(
      [...under.querySelectorAll('[class]'), under].flatMap((element) => [...element.classList]),
    );
    const all = `${sheet}${readFileSync(resolve(root, 'src/styles/deck.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')}`;
    const rules = [...all.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((match) =>
      [...classes].some((name) => new RegExp(`\\.${name}(?![\\w-])`).test(match[1]!)),
    );
    expect(rules.length).toBeGreaterThan(15);
    rules.forEach((match) => {
      // the one animation a code block has: the drift of its grain while it is hovered.
      expect(match[2]!.replace(/animation: code-drift[^;]*;/, ''), match[1]).not.toMatch(
        /animation/,
      );
      [...match[2]!.matchAll(/transition:[^;]*/g)].forEach((transition) =>
        [...transition[0].matchAll(/([\d.]+)(m?s)/g)].forEach((time) =>
          expect(Number(time[1]) * (time[2] === 's' ? 1000 : 1), match[1]).toBeLessThanOrEqual(200),
        ),
      );
    });
  });
});
