import { afterEach, describe, expect, it, vi } from 'vitest';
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
    onLocale: (listener: (locale: Locale) => void) => {
      listeners.push(listener);
      listener(locale);
    },
  };
  const onPick = vi.fn();
  const menu = setupExamples({ doc: document, shell, data, onPick });
  return {
    slot,
    menu,
    onPick,
    select: slot.querySelector('select') as HTMLSelectElement,
    notice: document.querySelector('.notice') as HTMLElement,
    switchTo: (next: Locale) => {
      locale = next;
      listeners.forEach((listener) => listener(next));
    },
  };
};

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
  it('lists every example under its group, behind an empty first entry', () => {
    const { select } = fakes();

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
  });

  it('hands the chosen example to onPick and leaves the editor and the run to the session (D213)', () => {
    const { select, onPick } = fakes();

    select.value = 'exposure';
    select.dispatchEvent(new Event('change'));

    expect(onPick).toHaveBeenCalledOnce();
    expect(onPick).toHaveBeenCalledWith(data.examples[1]);
    expect(select.value).toBe('exposure');
  });

  it('does nothing for the empty entry', () => {
    const { select, onPick } = fakes();

    select.value = '';
    select.dispatchEvent(new Event('change'));

    expect(onPick).not.toHaveBeenCalled();
  });

  it('shows the example that is open, and the empty entry for none, and keeps it across a language switch', () => {
    const { select, menu, switchTo } = fakes();

    menu.show('gels');
    expect(select.value).toBe('gels');
    switchTo('ru');
    expect(select.getAttribute('aria-label')).toBe('Примеры');
    expect(select.querySelector('optgroup')?.label).toBe('Начало');
    expect(select.selectedOptions[0]?.textContent).toBe('Гели');
    menu.show(undefined);
    expect(select.value).toBe('');
  });
});

describe('the notice for an unknown ?example= (X03, AC-26, H08)', () => {
  it('is hidden until an id is missing, and says it in both languages', () => {
    const { menu, notice, switchTo } = fakes();

    expect(notice.hidden).toBe(true);
    menu.missing('nope');
    expect(notice.hidden).toBe(false);
    expect(notice.textContent).toBe('There is no example nope');
    switchTo('ru');
    expect(notice.textContent).toBe('Нет примера nope');
    menu.missing(undefined);
    expect(notice.hidden).toBe(true);
    expect(notice.textContent).toBe('');
  });

  it('shows at most maxShown characters of the id', () => {
    const { menu, notice } = fakes();

    menu.missing('x'.repeat(maxShown + 50));

    expect(notice.textContent).toBe(`There is no example ${'x'.repeat(maxShown)}`);
  });

  it('shows a hostile id as text', () => {
    const { menu, notice } = fakes();

    menu.missing('<img src=x onerror=alert(1)>');

    expect(notice.textContent).toBe('There is no example <img src=x onerror=alert(1)>');
    expect(notice.querySelector('img')).toBeNull();
  });
});
