import { mount } from 'ecmact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { demos, findDemo, type Demo } from '@site/demos/index';
import { playLinks } from '@site/content/play';
import { DemoFrame } from '@site/ui/demoFrame';
import { resetLocale, useLocale } from '@tests/helpers';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const exposure = findDemo('exposure')!;

describe('DemoFrame', () => {
  it('shows the title, the description, the stage with the running demo and its source', () => {
    const frame = DemoFrame(exposure);
    mount(document.body, frame);
    expect(frame.querySelector('h3')?.textContent).toBe(exposure.title);
    expect(frame.querySelector('.demo-note')?.textContent).toBe(exposure.description);
    expect(frame.localName).toBe('section');
    expect(frame.getAttribute('aria-label')).toBe(exposure.title);
    expect(frame.querySelector('.stage')?.childElementCount).toBe(1);
    expect(frame.querySelector('.stage-bar')?.textContent).toBe('Live exampletry the keys');
    expect(frame.querySelector('.demo-source pre')?.textContent).toContain('signal');
    expect(frame.querySelector('.demo-since')).toBeNull();
  });

  it('groups the description, the notes and the links of a frame in one block under the head', () => {
    const frame = DemoFrame(findDemo('atlas')!);
    const notes = frame.querySelector('.demo-notes')!;
    const head = frame.querySelector('.demo-head')!;
    expect(notes.parentElement).toBe(frame);
    expect(head.nextElementSibling).toBe(notes);
    expect(frame.querySelectorAll('.demo-note')).toHaveLength(
      notes.querySelectorAll('.demo-note').length,
    );
    expect(notes.querySelectorAll('.demo-note').length).toBeGreaterThanOrEqual(3);
    expect(notes.querySelector('.demo-guide a')).not.toBeNull();
    expect(notes.querySelector('.demo-open a')).not.toBeNull();
    expect(frame.querySelector('.stage-bar')?.closest('.demo-notes')).toBeNull();
  });

  it('shows the source in the code card with its linked names', () => {
    const card = DemoFrame(exposure).querySelector('.demo-source figure.code')!;
    expect(card.querySelector('.code-title')?.textContent).toBe('exposure.ts');
    const link = card.querySelector<HTMLAnchorElement>('a.code-link')!;
    expect(link.dataset.internal).toMatch(/^\/docs\//);
  });

  it('puts the tabs in one tab list of the head and the stage bar in front of the stage', () => {
    const frame = DemoFrame(exposure);
    const list = frame.querySelector('.demo-head [role="tablist"]')!;
    expect([...list.children].every((child) => child.classList.contains('tab'))).toBe(true);
    const run = frame.querySelector('.demo-run')!;
    expect([...run.children].map((child) => child.className)).toEqual(['stage-bar', 'stage']);
  });

  it('names a tab after each file and switches between the stage and a file', () => {
    const frame = DemoFrame(exposure);
    mount(document.body, frame);
    const [run, code] = [...frame.querySelectorAll<HTMLButtonElement>('.tab')];
    const panels = [...frame.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
    expect([...frame.querySelectorAll('.tab')].map((tab) => tab.textContent)).toEqual([
      'Run',
      'exposure.ts',
    ]);
    expect(frame.querySelector('.code-title')?.textContent).toBe('exposure.ts');
    expect(panels.map((panel) => panel.hidden)).toEqual([false, true]);
    expect(run!.getAttribute('aria-selected')).toBe('true');
    code!.click();
    expect(panels.map((panel) => panel.hidden)).toEqual([true, false]);
    expect(code!.getAttribute('aria-selected')).toBe('true');
    expect(run!.getAttribute('aria-selected')).toBe('false');
    run!.click();
    expect(panels.map((panel) => panel.hidden)).toEqual([false, true]);
  });

  it('gives a demo of several files one tab and one panel for each', () => {
    const many: Demo = {
      ...exposure,
      files: [
        { name: 'exposure.ts', source: "import { signal } from 'ecmact';" },
        { name: 'exposure.css', source: 'a { color: red; }' },
      ],
    };
    const frame = DemoFrame(many);
    mount(document.body, frame);
    const tabs = [...frame.querySelectorAll<HTMLButtonElement>('.tab')];
    const panels = [...frame.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Run', 'exposure.ts', 'exposure.css']);
    tabs[2]!.click();
    expect(panels.map((panel) => panel.hidden)).toEqual([true, true, false]);
    expect(panels[2]?.querySelector('pre')?.textContent).toBe('a { color: red; }');
  });

  it('copies a file as it is, without the file name or any label', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const frame = DemoFrame(exposure);
    mount(document.body, frame);
    frame.querySelector<HTMLButtonElement>('.code-copy')!.click();
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledWith(exposure.files[0]!.source);
    expect(exposure.files[0]!.source.startsWith('import {')).toBe(true);
  });

  it('shows the note of an example that depends on the 3.0.1 patch', () => {
    const frame = DemoFrame(findDemo('setlist')!);
    expect(frame.querySelector('.demo-since')?.textContent).toContain('3.0.1');
    expect(DemoFrame(findDemo('customs')!).querySelector('.demo-since')?.textContent).toContain(
      '3.0.1',
    );
  });

  it('links to the guide page of the demo, in the language in use', async () => {
    const link = DemoFrame(exposure).querySelector<HTMLAnchorElement>('.demo-guide a')!;
    expect(DemoFrame(exposure).querySelector('.demo-guide')?.textContent).toBe('Guide: Signals');
    expect(link.getAttribute('href')).toBe('/docs/signals');
    expect(link.dataset.internal).toBe('/docs/signals');
    await useLocale('ru');
    expect(DemoFrame(exposure).querySelector('.demo-guide')?.textContent).toMatch(/^Руководство: /);
    await resetLocale();
    expect(
      DemoFrame({ ...exposure, page: 'nope' }).querySelector('.demo-guide a')?.textContent,
    ).toBe('nope');
  });

  it('links a demo that runs on a page of its own to that page, in both languages, and no other', async () => {
    vi.stubEnv('BASE_URL', '/ecmact/');
    expect(DemoFrame(exposure).querySelector('.demo-open')).toBeNull();
    const atlas = findDemo('atlas')!;
    const link = DemoFrame(atlas).querySelector<HTMLAnchorElement>('.demo-open a')!;
    expect(DemoFrame(atlas).querySelector('.demo-open')?.textContent).toBe(
      'Runs on its own page: Pocket atlas',
    );
    expect(link.getAttribute('href')).toBe('/ecmact/examples/atlas');
    expect(link.dataset.internal).toBe('/examples/atlas');
    await useLocale('ru');
    expect(DemoFrame(atlas).querySelector('.demo-open')?.textContent).toBe(
      'Работает на своей странице: Карманный атлас',
    );
    await resetLocale();
    vi.unstubAllEnvs();
  });

  it('runs every demo of the gallery on its stage', () => {
    demos.forEach((demo) => {
      const frame = DemoFrame(demo);
      expect(frame.querySelector('.stage')?.childElementCount, demo.id).toBe(1);
    });
  });
});

describe('DemoFrame texts', () => {
  it('uses the texts of the language in use', async () => {
    await useLocale('ru');
    const frame = DemoFrame(exposure);
    expect(frame.querySelector('h3')?.textContent).toBe('Треугольник экспозиции');
    expect([...frame.querySelectorAll('.tab')].map((tab) => tab.textContent)).toEqual([
      'Запуск',
      'exposure.ts',
    ]);
    expect(frame.querySelector('.stage-bar')?.textContent).toBe('Живой примерпонажимайте клавиши');
    await resetLocale();
  });

  it('falls back to the texts of the demo when the language has none', () => {
    const frame = DemoFrame({
      ...exposure,
      id: 'unknown',
      title: 'Own',
      description: 'Own text.',
    });
    expect(frame.querySelector('h3')?.textContent).toBe('Own');
    expect(frame.querySelector('.demo-note')?.textContent).toBe('Own text.');
    expect(frame.querySelector('.stage-bar')?.textContent).toBe('Live example');
  });
});

describe('DemoFrame playground link', () => {
  beforeEach(() => {
    playLinks.enabled = true;
  });

  afterEach(() => {
    playLinks.enabled = false;
  });

  it('shows no link while the links are off (D219)', () => {
    playLinks.enabled = false;
    expect(DemoFrame(exposure).querySelector('.demo-play')).toBeNull();
  });

  it('links every demo of the registry to its example, in both languages (AC-31)', async () => {
    for (const locale of ['en', 'ru'] as const) {
      await useLocale(locale);
      for (const demo of demos) {
        const link = DemoFrame(demo).querySelector<HTMLAnchorElement>('.demo-play a')!;
        expect(link.getAttribute('href')).toBe(
          `https://play.ecmact.dev/?example=${demo.id}&lang=${locale}`,
        );
        expect(link.target).toBe('_blank');
        expect(link.rel).toBe('noopener');
        expect(link.getAttribute('aria-label')?.startsWith(`${link.textContent}: `)).toBe(true);
        expect(link.textContent).toBe(
          locale === 'en' ? 'Open in playground' : 'Открыть в песочнице',
        );
      }
    }
    await resetLocale();
  });

  it('puts the link beside the guide link', () => {
    const notes = DemoFrame(exposure).querySelector('.demo-notes')!;
    expect(notes.querySelector('.demo-guide + .demo-play')).not.toBeNull();
  });
});
