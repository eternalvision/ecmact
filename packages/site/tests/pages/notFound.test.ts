import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mount } from 'ecmact';
import { afterEach, describe, expect, it } from 'vitest';
import { disposeRouters, makeRouter, resetLocale, useLocale } from '@tests/helpers';
import { atlasPage, examples } from '@site/pages/examples';
import { notFound } from '@site/pages/notFound';
import { widgetsPage } from '@site/pages/widgets';
import { Footer } from '@site/ui/footer';
import { Header } from '@site/ui/header';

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
    'src/pages/examples.ts',
    'src/ui/demoFrame.ts',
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

  it('has no animation, and no transition over 200 ms, in any rule of the page, the bar or the footer', () => {
    const router = makeRouter('/nope');
    const page = notFound(router);
    document.body.append(Header(router), page, Footer(router));
    const classes = new Set(
      [...document.body.querySelectorAll('[class]')].flatMap((element) => [...element.classList]),
    );
    classes.add('nf');
    const rules = [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((match) =>
      [...classes].some((name) => new RegExp(`\\.${name}(?![\\w-])`).test(match[1]!)),
    );
    expect(rules.length).toBeGreaterThan(20);
    rules.forEach((match) => {
      expect(match[2], match[1]).not.toMatch(/animation/);
      [...match[2]!.matchAll(/transition:[^;]*/g)].forEach((transition) =>
        [...transition[0].matchAll(/([\d.]+)(m?s)/g)].forEach((time) =>
          expect(Number(time[1]) * (time[2] === 's' ? 1000 : 1), match[1]).toBeLessThanOrEqual(200),
        ),
      );
    });
  });

  it('has no animation, and no transition over 200 ms, in any rule of the examples and their frame', () => {
    const router = makeRouter('/examples');
    const stage = document.createElement('p');
    document.body.append(Header(router), examples(router), Footer(router));
    document.body.append(atlasPage(router, stage));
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
      expect(match[2], match[1]).not.toMatch(/animation/);
      [...match[2]!.matchAll(/transition:[^;]*/g)].forEach((transition) =>
        [...transition[0].matchAll(/([\d.]+)(m?s)/g)].forEach((time) =>
          expect(Number(time[1]) * (time[2] === 's' ? 1000 : 1), match[1]).toBeLessThanOrEqual(200),
        ),
      );
    });
  });

  it('keeps the widget gallery page calm: no animation in its source, the one scroll listener is the hash holder of D71', () => {
    const source = readFileSync(resolve(root, 'src/pages/widgets.ts'), 'utf8');
    expect(source).not.toMatch(/animation|keyframes|requestAnimationFrame|IntersectionObserver/i);
    expect(source.match(/['"]scroll['"]/g)).toHaveLength(1);
    expect(source).not.toMatch(/onscroll|scrollend/i);
  });

  it('has no animation, and no transition over 200 ms, in any rule of the widget gallery page', () => {
    const page = widgetsPage();
    const classes = new Set(
      [...page.querySelectorAll('[class]'), page].flatMap((element) => [...element.classList]),
    );
    const rules = [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((match) =>
      [...classes].some((name) => new RegExp(`\\.${name}(?![\\w-])`).test(match[1]!)),
    );
    expect(rules.length).toBeGreaterThan(15);
    rules.forEach((match) => {
      expect(match[2], match[1]).not.toMatch(/animation/);
      [...match[2]!.matchAll(/transition:[^;]*/g)].forEach((transition) =>
        [...transition[0].matchAll(/([\d.]+)(m?s)/g)].forEach((time) =>
          expect(Number(time[1]) * (time[2] === 's' ? 1000 : 1), match[1]).toBeLessThanOrEqual(200),
        ),
      );
    });
  });
});
