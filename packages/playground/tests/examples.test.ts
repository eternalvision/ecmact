import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  exampleCode,
  findExample,
  menuModel,
  maxShown,
  mountLines,
  setupExamples,
  type ExamplesData,
} from '@play/examples';
import type { Locale } from '@play/messages';

/** A small set that has the shape of the real one. */
const data: ExamplesData = {
  groupTitles: {
    start: { en: 'Start', ru: 'Начало' },
    state: { en: 'State', ru: 'Состояние' },
    interface: { en: 'Interface', ru: 'Интерфейс' },
    requests: { en: 'Requests', ru: 'Запросы' },
    lifecycle: { en: 'Lifecycle', ru: 'Жизненный цикл' },
  },
  examples: [
    {
      id: 'estimate',
      group: 'start',
      answers: [],
      title: { en: 'Estimate', ru: 'Оценка' },
      source: 'estimate()',
    },
    {
      id: 'exposure',
      group: 'state',
      answers: ['counter'],
      title: { en: 'Exposure', ru: 'Экспозиция' },
      source: 'export const create = 1;',
    },
    {
      id: 'gels',
      group: 'interface',
      answers: [],
      title: { en: 'Gels', ru: 'Гели' },
      source: 'gels',
    },
  ],
};

const fakes = () => {
  document.body.innerHTML = '<span id="slot"></span><div id="bars"></div>';
  const slot = document.getElementById('slot') as HTMLElement;
  const listeners: ((locale: Locale) => void)[] = [];
  let locale: Locale = 'en';
  const shell = {
    slots: { examples: slot } as never,
    bars: document.getElementById('bars') as HTMLElement,
    locale: () => locale,
    showResult: vi.fn(),
    onLocale: (listener: (locale: Locale) => void) => {
      listeners.push(listener);
      listener(locale);
    },
  };
  return {
    slot,
    shell,
    editor: { setCode: vi.fn() },
    run: vi.fn(() => Promise.resolve()),
    switchTo: (next: Locale) => {
      locale = next;
      listeners.forEach((listener) => listener(next));
    },
  };
};

const start = (search: string) => {
  window.history.replaceState(null, '', `/${search}`);
  const parts = fakes();
  setupExamples({ doc: document, shell: parts.shell, editor: parts.editor, run: parts.run, data });
  return parts;
};

beforeEach(() => window.history.replaceState(null, '', '/'));
afterEach(() => vi.restoreAllMocks());

describe('the model (X01, X02, X03)', () => {
  it('opens estimate as it is and a demo with the two lines of Q2', () => {
    expect(exampleCode(data.examples[0]!)).toBe('estimate()');
    expect(exampleCode(data.examples[1]!)).toBe(`export const create = 1;\n\n${mountLines}\n`);
    expect(mountLines).toContain("import { mount } from 'ecmact';");
    expect(mountLines).toContain("mount('#app', create());");
  });

  it('finds an example by its id and by an old id that it answers for', () => {
    expect(findExample(data, 'gels')?.id).toBe('gels');
    expect(findExample(data, 'counter')?.id).toBe('exposure');
    expect(findExample(data, 'nope')).toBeUndefined();
  });

  it('groups the menu in the order of the group titles, titled in the language (AC-25)', () => {
    expect(menuModel(data, 'en').map((group) => group.title)).toEqual([
      'Start',
      'State',
      'Interface',
      'Requests',
      'Lifecycle',
    ]);
    expect(menuModel(data, 'ru')[1]).toEqual({
      id: 'state',
      title: 'Состояние',
      items: [{ id: 'exposure', title: 'Экспозиция' }],
    });
    expect(menuModel(data, 'en')[3]!.items).toEqual([]);
  });
});

describe('the menu in the toolbar', () => {
  it('lists every example under its group, behind an empty first entry, and opens nothing without ?example', () => {
    const { slot, editor, run } = start('');
    const select = slot.querySelector('select') as HTMLSelectElement;

    expect(select.getAttribute('aria-label')).toBe('Examples');
    expect([...select.querySelectorAll('optgroup')].map((group) => group.label)).toEqual([
      'Start',
      'State',
      'Interface',
      'Requests',
      'Lifecycle',
    ]);
    expect(select.querySelectorAll('optgroup option')).toHaveLength(3);
    expect(select.value).toBe('');
    expect(editor.setCode).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });

  it('puts the chosen example in the editor, shows the Result tab and runs it at once (X02)', () => {
    const { slot, shell, editor, run } = start('');
    const select = slot.querySelector('select') as HTMLSelectElement;

    select.value = 'exposure';
    select.dispatchEvent(new Event('change'));

    expect(editor.setCode).toHaveBeenCalledWith(exampleCode(data.examples[1]!));
    expect(shell.showResult).toHaveBeenCalledOnce();
    expect(run).toHaveBeenCalledOnce();
    expect(select.value).toBe('exposure');
  });

  it('does nothing for the empty entry', () => {
    const { slot, editor } = start('');
    const select = slot.querySelector('select') as HTMLSelectElement;

    select.value = '';
    select.dispatchEvent(new Event('change'));

    expect(editor.setCode).not.toHaveBeenCalled();
  });

  it('is written again in the language in use', () => {
    const { slot, switchTo } = start('?example=exposure');

    switchTo('ru');

    const select = slot.querySelector('select') as HTMLSelectElement;
    expect(select.getAttribute('aria-label')).toBe('Примеры');
    expect(select.querySelector('optgroup')?.label).toBe('Начало');
    expect(select.value).toBe('exposure');
    expect(select.selectedOptions[0]?.textContent).toBe('Экспозиция');
  });
});

describe('?example= (X03, AC-26, H08)', () => {
  it('opens the example the address names, and runs it, without switching the tab', () => {
    const { slot, shell, editor, run } = start('?example=gels');

    expect(editor.setCode).toHaveBeenCalledWith(exampleCode(data.examples[2]!));
    expect(run).toHaveBeenCalledOnce();
    expect(shell.showResult).not.toHaveBeenCalled();
    expect((slot.querySelector('select') as HTMLSelectElement).value).toBe('gels');
    expect((document.querySelector('.notice') as HTMLElement).hidden).toBe(true);
  });

  it('opens the example that an old id answers for', () => {
    const { editor } = start('?example=counter');

    expect(editor.setCode).toHaveBeenCalledWith(exampleCode(data.examples[1]!));
  });

  it('tells an unknown id, in both languages, and leaves the editor and the run alone', () => {
    const { editor, run, switchTo } = start('?example=nope');
    const notice = document.querySelector('.notice') as HTMLElement;

    expect(notice.hidden).toBe(false);
    expect(notice.textContent).toBe('There is no example nope');
    switchTo('ru');
    expect(notice.textContent).toBe('Нет примера nope');
    expect(editor.setCode).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });

  it('shows at most maxShown characters of the id, and treats an empty id as absent', () => {
    const long = start(`?example=${'x'.repeat(maxShown + 50)}`);
    expect(document.querySelector('.notice')?.textContent).toBe(
      `There is no example ${'x'.repeat(maxShown)}`,
    );
    expect(long.editor.setCode).not.toHaveBeenCalled();

    const empty = start('?example=');
    expect((document.querySelector('.notice') as HTMLElement).hidden).toBe(true);
    expect(empty.editor.setCode).not.toHaveBeenCalled();
  });

  it('shows a hostile id as text and clears the notice when an example is chosen', () => {
    const { slot } = start('?example=<img src=x onerror=alert(1)>');
    const notice = document.querySelector('.notice') as HTMLElement;

    expect(notice.textContent).toBe('There is no example <img src=x onerror=alert(1)>');
    expect(notice.querySelector('img')).toBeNull();
    const select = slot.querySelector('select') as HTMLSelectElement;
    select.value = 'gels';
    select.dispatchEvent(new Event('change'));
    expect(notice.hidden).toBe(true);
  });
});
