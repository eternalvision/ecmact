import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signal } from 'ecmact';
import {
  action,
  bindHotkey,
  codeCells,
  controlsCss,
  copyAction,
  hotkeyLabel,
  isApple,
  noticeList,
  picker,
  prevNext,
  scrub,
  searchField,
  segmented,
  slider,
  stepper,
  switchControl,
  tabs,
  targetSize,
  textField,
  type Notice,
} from '@site/widgets/controls';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

/** Puts an element on the page and lets the bindings settle. */
const put = async <T extends Element>(element: T) => {
  document.body.append(element);
  await vi.advanceTimersByTimeAsync(0);
  return element;
};
const key = async (target: Element, name: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  await vi.advanceTimersByTimeAsync(0);
  return event;
};
const click = async (target: Element) => {
  (target as HTMLElement).click();
  await vi.advanceTimersByTimeAsync(0);
};
const type = async (field: HTMLInputElement, text: string) => {
  field.value = text;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  await vi.advanceTimersByTimeAsync(0);
};
const all = (root: ParentNode, selector: string) => [
  ...root.querySelectorAll<HTMLElement>(selector),
];

describe('the rules', () => {
  it('make every target 44 pixels and draw one focus mark of 3 pixels', () => {
    expect(targetSize).toBe(44);
    expect(controlsCss).toContain('min-height: 44px');
    expect(controlsCss).toContain('outline: 3px solid var(--w-focus');
  });
});

describe('segmented choice', () => {
  const make = (index = signal(0)) => ({
    index,
    group: segmented({ name: 'Billing', options: ['Monthly', 'Yearly', 'Forever'], index }),
  });

  it('is a radiogroup of radios with one Tab stop on the chosen one', async () => {
    const { group } = make();
    await put(group);
    expect(group.getAttribute('role')).toBe('radiogroup');
    expect(group.getAttribute('aria-label')).toBe('Billing');
    const radios = all(group, '[role=radio]');
    expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual([
      'true',
      'false',
      'false',
    ]);
    expect(radios.map((radio) => radio.tabIndex)).toEqual([0, -1, -1]);
    expect(radios.map((radio) => radio.textContent)).toEqual(['Monthly', 'Yearly', 'Forever']);
  });

  it('moves and chooses with the arrows, Home and End, wrapping around, and moves the focus', async () => {
    const { group, index } = make();
    await put(group);
    const radios = all(group, '[role=radio]');
    const event = await key(radios[0]!, 'ArrowRight');
    expect(event.defaultPrevented).toBe(true);
    expect(index.value).toBe(1);
    expect(document.activeElement).toBe(radios[1]);
    await key(radios[1]!, 'ArrowLeft');
    await key(radios[0]!, 'ArrowLeft');
    expect(index.value).toBe(2);
    await key(radios[2]!, 'Home');
    expect(index.value).toBe(0);
    await key(radios[0]!, 'End');
    expect(index.value).toBe(2);
    expect(radios[2]!.getAttribute('aria-checked')).toBe('true');
    expect(radios[2]!.tabIndex).toBe(0);
    const other = await key(radios[2]!, 'a');
    expect(other.defaultPrevented).toBe(false);
    expect(index.value).toBe(2);
  });

  it('chooses by a press', async () => {
    const { group, index } = make();
    await put(group);
    await click(all(group, '[role=radio]')[1]!);
    expect(index.value).toBe(1);
  });

  it('sets a label as text, never as markup', async () => {
    const group = segmented({ name: 'x', options: ['<b>bold</b>'], index: signal(0) });
    await put(group);
    expect(group.querySelector('b')).toBeNull();
    expect(group.textContent).toBe('<b>bold</b>');
  });
});

describe('tabs', () => {
  const make = () => {
    const index = signal(0);
    const element = tabs({
      name: 'Package manager',
      tabs: [
        { label: 'npm', panel: 'npm i ecmact' },
        { label: 'pnpm', panel: 'pnpm add ecmact' },
        { label: 'yarn', panel: 'yarn add ecmact' },
      ],
      index,
    });
    return { index, element };
  };

  it('has a tablist, tabs with one Tab stop and one panel that names its tab', async () => {
    const { element } = make();
    await put(element);
    expect(element.querySelector('[role=tablist]')?.getAttribute('aria-label')).toBe(
      'Package manager',
    );
    const tabList = all(element, '[role=tab]');
    expect(tabList.map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'true',
      'false',
      'false',
    ]);
    expect(tabList.map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
    const panel = element.querySelector('[role=tabpanel]')!;
    expect(panel.textContent).toBe('npm i ecmact');
    expect(panel.getAttribute('aria-labelledby')).toBe(tabList[0]!.id);
    expect(tabList[0]!.getAttribute('aria-controls')).toBe(panel.id);
  });

  it('moves and chooses with the arrows, Home and End, and shows the panel of the tab', async () => {
    const { element, index } = make();
    await put(element);
    const tabList = all(element, '[role=tab]');
    await key(tabList[0]!, 'ArrowRight');
    expect(index.value).toBe(1);
    expect(document.activeElement).toBe(tabList[1]);
    expect(element.querySelector('[role=tabpanel]')!.textContent).toBe('pnpm add ecmact');
    expect(element.querySelector('[role=tabpanel]')!.getAttribute('aria-labelledby')).toBe(
      tabList[1]!.id,
    );
    await key(tabList[1]!, 'End');
    expect(index.value).toBe(2);
    await key(tabList[2]!, 'Home');
    expect(index.value).toBe(0);
    expect((await key(tabList[0]!, 'x')).defaultPrevented).toBe(false);
    await click(tabList[2]!);
    expect(index.value).toBe(2);
  });

  it('shows an empty panel for an index that has no tab', async () => {
    const { element, index } = make();
    await put(element);
    index.value = 9;
    await vi.advanceTimersByTimeAsync(0);
    expect(element.querySelector('[role=tabpanel]')!.textContent).toBe('');
  });
});

describe('stepper', () => {
  const make = (start = 2) => {
    const value = signal(start);
    const element = stepper({
      name: 'Servings',
      lessName: 'Fewer servings',
      moreName: 'More servings',
      value,
      min: 1,
      max: 4,
      format: (n) => `${n} servings`,
    });
    return { value, element };
  };

  it('is two named buttons around an output that is announced', async () => {
    const { element } = make();
    await put(element);
    const [less, more] = all(element, 'button');
    expect(less!.getAttribute('aria-label')).toBe('Fewer servings');
    expect(more!.getAttribute('aria-label')).toBe('More servings');
    const out = element.querySelector('output')!;
    expect(out.textContent).toBe('2 servings');
    expect(out.getAttribute('aria-live')).toBe('polite');
    expect(element.getAttribute('role')).toBe('group');
  });

  it('steps by Enter and Space as a button does, and says when a limit is reached', async () => {
    const { element, value } = make();
    await put(element);
    const [less, more] = all(element, 'button');
    await click(more!);
    await click(more!);
    expect(value.value).toBe(4);
    expect(more!.getAttribute('aria-disabled')).toBe('true');
    await click(more!);
    expect(value.value).toBe(4);
    await click(less!);
    expect(more!.getAttribute('aria-disabled')).toBe('false');
    expect(element.querySelector('output')!.textContent).toBe('3 servings');
    await click(less!);
    await click(less!);
    await click(less!);
    expect(value.value).toBe(1);
    expect(less!.getAttribute('aria-disabled')).toBe('true');
  });

  it('writes the plain number and steps by one when no format or step is given', async () => {
    const value = signal(5);
    const element = stepper({ name: 'n', lessName: '-', moreName: '+', value, min: 0, max: 9 });
    await put(element);
    await click(all(element, 'button')[1]!);
    expect(element.querySelector('output')!.textContent).toBe('6');
  });

  it('steps by the step it is given', async () => {
    const value = signal(10);
    const element = stepper({
      name: 'n',
      lessName: '-',
      moreName: '+',
      value,
      min: 0,
      max: 100,
      step: 5,
    });
    await put(element);
    await click(all(element, 'button')[1]!);
    expect(value.value).toBe(15);
  });
});

describe('switch', () => {
  it('is a switch button that Enter and Space turn, with its state', async () => {
    const checked = signal(false);
    const element = switchControl({ name: 'Analytics', checked });
    await put(element);
    expect(element.getAttribute('role')).toBe('switch');
    expect(element.getAttribute('aria-checked')).toBe('false');
    expect(element.getAttribute('aria-label')).toBe('Analytics');
    expect(element.hasAttribute('aria-disabled')).toBe(false);
    await click(element);
    expect(checked.value).toBe(true);
    expect(element.getAttribute('aria-checked')).toBe('true');
    await click(element);
    expect(checked.value).toBe(false);
  });

  it('keeps the locked one reachable, on, unavailable and named as always on', async () => {
    const checked = signal(false);
    const element = switchControl({
      name: 'Necessary',
      checked,
      locked: true,
      lockedName: 'Necessary, always on',
    });
    await put(element);
    expect(element.getAttribute('aria-checked')).toBe('true');
    expect(element.getAttribute('aria-disabled')).toBe('true');
    expect(element.getAttribute('aria-label')).toBe('Necessary, always on');
    expect(element.tabIndex).toBe(0);
    element.focus();
    expect(document.activeElement).toBe(element);
    await click(element);
    expect(checked.value).toBe(false);
    expect(element.getAttribute('aria-checked')).toBe('true');
  });

  it('names a locked switch after its name when no locked name is given', async () => {
    const element = switchControl({ name: 'Necessary', checked: signal(true), locked: true });
    await put(element);
    expect(element.getAttribute('aria-label')).toBe('Necessary');
  });
});

describe('slider', () => {
  const make = (extra = {}) => {
    const value = signal(50);
    const element = slider({
      name: 'Divider',
      value,
      min: 0,
      max: 100,
      step: 5,
      spoken: (n) => `Before ${n} percent`,
      ...extra,
    });
    return { value, element };
  };
  const range = (element: Element) => element.querySelector('input')!;
  const thumb = (element: Element) =>
    element.querySelector('i')!.style.getPropertyValue('inset-inline-start');

  it('is a native range input that draws nothing, with its limits, its value and its spoken value', async () => {
    const { element } = make();
    await put(element);
    const field = range(element);
    expect(field.type).toBe('range');
    expect(field.className).toBe('c-range');
    expect(field.getAttribute('aria-label')).toBe('Divider');
    expect(field.min).toBe('0');
    expect(field.max).toBe('100');
    expect(field.step).toBe('5');
    expect(field.value).toBe('50');
    expect(field.getAttribute('aria-valuetext')).toBe('Before 50 percent');
    expect(thumb(element)).toContain('* 0.5)');
  });

  it('follows the signal and the input, and says the number when no words are given', async () => {
    const { element, value } = make({ spoken: undefined, step: undefined });
    await put(element);
    const field = range(element);
    expect(field.step).toBe('1');
    field.value = '75';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await vi.advanceTimersByTimeAsync(0);
    expect(value.value).toBe(75);
    expect(field.getAttribute('aria-valuetext')).toBe('75');
    expect(thumb(element)).toContain('* 0.75)');
    value.value = 20;
    await vi.advanceTimersByTimeAsync(0);
    expect(field.value).toBe('20');
    expect(field.getAttribute('aria-valuetext')).toBe('20');
  });

  it('says and draws the value the input takes: on a step, between the limits, and at the start when the limits meet', async () => {
    const odd = make({ min: 0, max: 100, step: 5 });
    odd.value.value = 52;
    await put(odd.element);
    expect(range(odd.element).getAttribute('aria-valuetext')).toBe('Before 50 percent');
    odd.value.value = 150;
    await vi.advanceTimersByTimeAsync(0);
    expect(range(odd.element).getAttribute('aria-valuetext')).toBe('Before 100 percent');
    expect(thumb(odd.element)).toContain('* 1)');
    const flat = make({ min: 5, max: 5 });
    await put(flat.element);
    expect(range(flat.element).getAttribute('aria-valuetext')).toBe('Before 5 percent');
    expect(thumb(flat.element)).toContain('* 0)');
  });

  it('draws its stylesheet with a transparent range, a thumb beside it and the focus mark of the rule', () => {
    expect(controlsCss).toContain('.c-range { appearance: none;');
    expect(controlsCss).toContain('::-webkit-slider-thumb');
    expect(controlsCss).toContain('::-moz-range-thumb');
    expect(controlsCss).toContain('.c-opt, .c-range, .c-notice, .c-field input');
    expect(controlsCss).toContain('margin-inline-start: -14px');
  });
});

describe('code cells', () => {
  const make = (value = signal('')) => {
    const done = vi.fn();
    const element = codeCells({ name: 'Code', length: 6, value, oncomplete: done });
    return { value, done, element };
  };

  it('is one numeric one-time-code field under drawn cells', async () => {
    const { element } = make();
    await put(element);
    const field = element.querySelector('input')!;
    expect(field.getAttribute('inputmode')).toBe('numeric');
    expect(field.getAttribute('autocomplete')).toBe('one-time-code');
    expect(field.getAttribute('aria-label')).toBe('Code');
    const cells = all(element, 'span');
    expect(cells).toHaveLength(6);
    cells.forEach((cell) => expect(cell.getAttribute('aria-hidden')).toBe('true'));
    expect(cells[0]!.className).toBe('on');
  });

  it('fills from the left, marks the next cell, and takes a digit back', async () => {
    const { element, value } = make();
    await put(element);
    const field = element.querySelector('input')!;
    await type(field, '12');
    expect(all(element, 'span').map((cell) => cell.textContent)).toEqual([
      '1',
      '2',
      '',
      '',
      '',
      '',
    ]);
    expect(all(element, 'span')[2]!.className).toBe('on');
    await type(field, '1');
    expect(value.value).toBe('1');
    expect(all(element, 'span')[1]!.className).toBe('on');
  });

  it('takes only digits, at most the length, and fills every cell from a paste', async () => {
    const { element, value, done } = make();
    await put(element);
    const field = element.querySelector('input')!;
    await type(field, '1a2-3');
    expect(field.value).toBe('123');
    expect(done).not.toHaveBeenCalled();
    await type(field, '123 456789');
    expect(value.value).toBe('123456');
    expect(field.value).toBe('123456');
    expect(done).toHaveBeenCalledWith('123456');
    expect(all(element, 'span')[5]!.className).toBe('on');
    expect(
      all(element, 'span')
        .map((cell) => cell.textContent)
        .join(''),
    ).toBe('123456');
  });

  it('shows the digits while a keyboard composes, leaves the field alone, and reports the code when it is done', async () => {
    const { element, value, done } = make();
    await put(element);
    const field = element.querySelector('input')!;
    field.dispatchEvent(new Event('compositionstart', { bubbles: true }));
    field.value = '1２3456';
    field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
    await vi.advanceTimersByTimeAsync(0);
    expect(field.value).toBe('1２3456');
    expect(value.value).toBe('13456');
    expect(all(element, 'span')[0]!.textContent).toBe('1');
    expect(done).not.toHaveBeenCalled();
    field.value = '123456';
    field.dispatchEvent(new Event('compositionend', { bubbles: true }));
    await vi.advanceTimersByTimeAsync(0);
    expect(field.value).toBe('123456');
    expect(value.value).toBe('123456');
    expect(done).toHaveBeenCalledWith('123456');
  });

  it('keeps the caret at the end of the digits, and leaves a selection alone', async () => {
    const { element } = make();
    await put(element);
    const field = element.querySelector('input')!;
    await type(field, '12');
    for (const make of [
      () => field.dispatchEvent(new Event('focus')),
      () => field.dispatchEvent(new Event('click', { bubbles: true })),
      () => field.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' })),
      () => field.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft' })),
    ]) {
      field.setSelectionRange(0, 0);
      make();
      expect([field.selectionStart, field.selectionEnd]).toEqual([2, 2]);
    }
    field.setSelectionRange(0, 2);
    field.dispatchEvent(new Event('click', { bubbles: true }));
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 2]);
  });

  it('leaves no value attribute behind (B07), and follows a name and a length that are signals', async () => {
    const value = signal('');
    const length = signal(4);
    const name = signal('Code');
    const done = vi.fn();
    const element = codeCells({ name, length, value, oncomplete: done });
    await put(element);
    const field = element.querySelector('input')!;
    await type(field, '1234');
    expect(field.hasAttribute('value')).toBe(false);
    expect(done).toHaveBeenCalledTimes(1);
    name.value = 'Other';
    length.value = 5;
    await vi.advanceTimersByTimeAsync(0);
    expect(field.getAttribute('aria-label')).toBe('Other');
    expect(all(element, 'span')).toHaveLength(5);
    expect(element.querySelector('input')).toBe(field);
  });

  it('does not report a code that was whole already when it is made', async () => {
    const done = vi.fn();
    const element = codeCells({ name: 'Code', length: 4, value: signal('1234'), oncomplete: done });
    await put(element);
    await type(element.querySelector('input')!, '12345');
    expect(done).not.toHaveBeenCalled();
  });

  it('follows the signal when the code is cleared from outside, and works without a callback', async () => {
    const value = signal('');
    const element = codeCells({ name: 'Code', length: 4, value });
    await put(element);
    const field = element.querySelector('input')!;
    await type(field, '1234');
    value.value = '';
    await vi.advanceTimersByTimeAsync(0);
    expect(field.value).toBe('');
    expect(all(element, 'span')[0]!.textContent).toBe('');
  });
});

describe('text field', () => {
  const make = (extra = {}) => {
    const value = signal('');
    const error = signal('');
    const submit = vi.fn();
    const element = textField({
      label: 'Your email',
      value,
      error,
      type: 'email',
      onsubmit: submit,
      ...extra,
    });
    return { value, error, submit, element };
  };

  it('is a real input with a visible label and an error text tied to it', async () => {
    const { element, error } = make({ autocomplete: 'email', placeholder: 'you@example.com' });
    await put(element);
    const field = element.querySelector('input')!;
    const label = element.querySelector('label')!;
    expect(label.getAttribute('for')).toBe(field.id);
    expect(label.textContent).toBe('Your email');
    expect(field.type).toBe('email');
    expect(field.getAttribute('autocomplete')).toBe('email');
    expect(field.placeholder).toBe('you@example.com');
    expect(field.getAttribute('aria-invalid')).toBe('false');
    expect(field.hasAttribute('aria-describedby')).toBe(false);
    error.value = 'Enter an email like name@site.com';
    await vi.advanceTimersByTimeAsync(0);
    expect(field.getAttribute('aria-invalid')).toBe('true');
    const text = element.querySelector('.c-error')!;
    expect(field.getAttribute('aria-describedby')).toBe(text.id);
    expect(text.getAttribute('role')).toBe('alert');
    expect(text.textContent).toBe('Enter an email like name@site.com');
  });

  it('keeps the text, and submits it on Enter only', async () => {
    const { element, value, submit } = make();
    await put(element);
    const field = element.querySelector('input')!;
    await type(field, 'a@b.co');
    expect(value.value).toBe('a@b.co');
    expect((await key(field, 'a')).defaultPrevented).toBe(false);
    expect(submit).not.toHaveBeenCalled();
    expect((await key(field, 'Enter')).defaultPrevented).toBe(true);
    expect(submit).toHaveBeenCalledWith('a@b.co');
  });

  it('is text by default and lets Enter pass when there is nothing to call', async () => {
    const value = signal('');
    const element = textField({ label: 'Name', value, error: signal('') });
    await put(element);
    expect(element.querySelector('input')!.type).toBe('text');
    await key(element.querySelector('input')!, 'Enter');
    expect(value.value).toBe('');
  });

  it('sets a label and an error as text, never as markup', async () => {
    const { element, error } = make({ label: '<i>x</i>' });
    error.value = '<b>bad</b>';
    await put(element);
    expect(element.querySelector('i, b')).toBeNull();
  });
});

describe('search field with results', () => {
  const make = (words: string[] = ['Signals', 'Stores', 'Styled']) => {
    const value = signal('s');
    const results = signal(words);
    const chosen = vi.fn();
    let field!: HTMLInputElement;
    const element = searchField({
      label: 'Search the docs',
      resultsName: 'Results',
      value,
      results,
      countText: (n) => `${n} found`,
      placeholder: 'Search',
      onchoose: chosen,
      ref: (input) => {
        field = input;
      },
    });
    return { value, results, chosen, element, field: () => field };
  };
  const options = (element: Element) => all(element, '[role=option]');

  it('is a combobox that controls a listbox, closed until there is something to say', async () => {
    const { element, field } = make();
    await put(element);
    expect(field().getAttribute('role')).toBe('combobox');
    expect(field().getAttribute('aria-expanded')).toBe('false');
    expect(field().getAttribute('aria-autocomplete')).toBe('list');
    const list = element.querySelector('[role=listbox]')!;
    expect(field().getAttribute('aria-controls')).toBe(list.id);
    expect(list.getAttribute('aria-label')).toBe('Results');
    expect(list.hasAttribute('hidden')).toBe(true);
    expect(field().hasAttribute('aria-activedescendant')).toBe(false);
    expect(options(element).map((option) => option.textContent)).toEqual([
      'Signals',
      'Stores',
      'Styled',
    ]);
    expect(element.querySelector('[role=status]')!.textContent).toBe('');
  });

  it('opens by typing, announces the count politely, and names the active result', async () => {
    const { element, field } = make();
    await put(element);
    await type(field(), 'st');
    expect(field().getAttribute('aria-expanded')).toBe('true');
    expect(element.querySelector('[role=listbox]')!.hasAttribute('hidden')).toBe(false);
    expect(element.querySelector('[role=status]')!.textContent).toBe('3 found');
    expect(element.querySelector('[role=status]')!.getAttribute('aria-live')).toBe('polite');
    await key(field(), 'ArrowDown');
    expect(field().getAttribute('aria-activedescendant')).toBe(options(element)[0]!.id);
    expect(options(element)[0]!.getAttribute('aria-selected')).toBe('true');
    await key(field(), 'ArrowDown');
    await key(field(), 'ArrowDown');
    await key(field(), 'ArrowDown');
    expect(field().getAttribute('aria-activedescendant')).toBe(options(element)[0]!.id);
    await key(field(), 'ArrowUp');
    expect(field().getAttribute('aria-activedescendant')).toBe(options(element)[2]!.id);
  });

  it('opens the list from a closed field with Down on the first result and Up on the last', async () => {
    const { element, field } = make();
    await put(element);
    await key(field(), 'ArrowDown');
    expect(field().getAttribute('aria-expanded')).toBe('true');
    expect(field().getAttribute('aria-activedescendant')).toBe(options(element)[0]!.id);
    await key(field(), 'Escape');
    expect(field().getAttribute('aria-expanded')).toBe('false');
    await key(field(), 'ArrowUp');
    expect(field().getAttribute('aria-activedescendant')).toBe(options(element)[2]!.id);
  });

  it('opens the active result with Enter and closes; Enter with none active does nothing', async () => {
    const { element, field, chosen } = make();
    await put(element);
    await type(field(), 'st');
    await key(field(), 'Enter');
    expect(chosen).not.toHaveBeenCalled();
    await key(field(), 'ArrowDown');
    await key(field(), 'ArrowDown');
    const event = await key(field(), 'Enter');
    expect(event.defaultPrevented).toBe(true);
    expect(chosen).toHaveBeenCalledWith(1);
    expect(field().getAttribute('aria-expanded')).toBe('false');
  });

  it('closes the list on the first Escape and clears the field on the second', async () => {
    const { element, field, value } = make();
    await put(element);
    await type(field(), 'st');
    await key(field(), 'Escape');
    expect(field().getAttribute('aria-expanded')).toBe('false');
    expect(value.value).toBe('st');
    await key(field(), 'Escape');
    expect(value.value).toBe('');
  });

  it('chooses a pressed result and keeps the focus in the field while it is pressed', async () => {
    const { element, field, chosen } = make();
    await put(element);
    await type(field(), 'st');
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    options(element)[2]!.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    await click(options(element)[2]!);
    expect(chosen).toHaveBeenCalledWith(2);
  });

  it('does nothing on Down and Up when there are no results, and announces that none were found', async () => {
    const { element, field, results } = make([]);
    await put(element);
    await type(field(), 'zz');
    expect(element.querySelector('[role=status]')!.textContent).toBe('0 found');
    expect((await key(field(), 'ArrowDown')).defaultPrevented).toBe(false);
    expect(field().getAttribute('aria-expanded')).toBe('false');
    results.value = ['One'];
    await vi.advanceTimersByTimeAsync(0);
    expect(element.querySelector('[role=status]')!.textContent).toBe('1 found');
    expect((await key(field(), 'a')).defaultPrevented).toBe(false);
  });

  it('works without a ref and without a placeholder, and sets results as text', async () => {
    const element = searchField({
      label: 'x',
      resultsName: 'r',
      value: signal(''),
      results: signal(['<b>x</b>']),
      countText: String,
      onchoose: () => undefined,
    });
    await put(element);
    expect(element.querySelector('b')).toBeNull();
  });
});

describe('the shortcut', () => {
  const agent = (text: string) =>
    vi.stubGlobal('navigator', { userAgent: text, clipboard: undefined });
  const press = (init: KeyboardEventInit) => {
    const event = new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      code: `Key${(init.key ?? '').toUpperCase()}`,
      ...init,
    });
    document.dispatchEvent(event);
    return event;
  };

  it('uses Command on Apple systems and Control elsewhere, in the hint and in the key', () => {
    agent('Mozilla/5.0 (Macintosh; Intel Mac OS X)');
    expect(isApple()).toBe(true);
    expect(hotkeyLabel('k')).toBe('⌘K');
    const focus = vi.fn();
    const stop = bindHotkey('k', focus);
    expect(press({ key: 'k', ctrlKey: true }).defaultPrevented).toBe(false);
    expect(press({ key: 'k', metaKey: true, ctrlKey: true }).defaultPrevented).toBe(false);
    expect(press({ key: 'K', metaKey: true }).defaultPrevented).toBe(true);
    expect(focus).toHaveBeenCalledTimes(1);
    stop();
    press({ key: 'k', metaKey: true });
    expect(focus).toHaveBeenCalledTimes(1);

    agent('Mozilla/5.0 (X11; Linux x86_64)');
    expect(isApple()).toBe(false);
    expect(hotkeyLabel('k')).toBe('Ctrl K');
    const other = bindHotkey('k', focus);
    expect(press({ key: 'k', metaKey: true }).defaultPrevented).toBe(false);
    expect(press({ key: 'k', ctrlKey: true, metaKey: true }).defaultPrevented).toBe(false);
    expect(press({ key: 'j', ctrlKey: true }).defaultPrevented).toBe(false);
    expect(press({ key: 'k', ctrlKey: true, altKey: true }).defaultPrevented).toBe(false);
    expect(press({ key: 'k', ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(false);
    expect(press({ key: 'л', code: 'KeyK', ctrlKey: true }).defaultPrevented).toBe(true);
    expect(press({ key: 'k', code: 'KeyV', ctrlKey: true }).defaultPrevented).toBe(true);
    expect(press({ key: 'л', code: 'KeyJ', ctrlKey: true }).defaultPrevented).toBe(false);
    expect(press({ key: 'k', ctrlKey: true }).defaultPrevented).toBe(true);
    expect(focus).toHaveBeenCalledTimes(4);
    other();
  });
});

describe('picker', () => {
  const make = () => {
    const index = signal(0);
    const element = picker({
      name: 'Search in',
      options: ['Everywhere', 'Guides', 'Widgets'],
      index,
    });
    return { index, element };
  };
  const parts = (element: Element) => ({
    trigger: element.querySelector('button')!,
    list: element.querySelector<HTMLElement>('[role=listbox]')!,
    options: all(element, '[role=option]'),
  });

  it('is a button that has a listbox popup, closed, and says what is chosen', async () => {
    const { element } = make();
    await put(element);
    const { trigger, list, options } = parts(element);
    expect(trigger.getAttribute('aria-haspopup')).toBe('listbox');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-controls')).toBe(list.id);
    expect(trigger.getAttribute('aria-label')).toBe('Search in: Everywhere');
    expect(trigger.textContent).toBe('Everywhere');
    expect(list.hasAttribute('hidden')).toBe(true);
    expect(options.map((option) => option.textContent)).toEqual([
      'Everywhere',
      'Guides',
      'Widgets',
    ]);
  });

  it('opens by a press, Enter or Space, puts the focus in the list on the chosen option, and closes by a second press', async () => {
    const { element, index } = make();
    await put(element);
    index.value = 1;
    const { trigger, list } = parts(element);
    await click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(list.hasAttribute('hidden')).toBe(false);
    expect(document.activeElement).toBe(list);
    expect(list.getAttribute('aria-activedescendant')).toBe(parts(element).options[1]!.id);
    await click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
  });

  it('opens with Down, and Down on an open list moves instead', async () => {
    const { element } = make();
    await put(element);
    const { trigger, list } = parts(element);
    expect((await key(trigger, 'a')).defaultPrevented).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect((await key(trigger, 'ArrowDown')).defaultPrevented).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    await key(trigger, 'ArrowDown');
    expect(list.getAttribute('aria-activedescendant')).toBe(parts(element).options[0]!.id);
  });

  it('moves with the arrows, Home and End, chooses with Enter or Space, and gives the focus back', async () => {
    const { element, index } = make();
    await put(element);
    const { trigger, list } = parts(element);
    await click(trigger);
    await key(list, 'ArrowDown');
    expect(list.getAttribute('aria-activedescendant')).toBe(parts(element).options[1]!.id);
    await key(list, 'End');
    await key(list, 'ArrowUp');
    await key(list, 'Home');
    await key(list, 'ArrowDown');
    await key(list, 'ArrowDown');
    const enter = await key(list, 'Enter');
    expect(enter.defaultPrevented).toBe(true);
    expect(index.value).toBe(2);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
    await click(trigger);
    await key(list, 'Home');
    await key(list, ' ');
    expect(index.value).toBe(0);
    expect(trigger.textContent).toBe('Everywhere');
  });

  it('ignores other keys, closes with Escape and returns the focus, and closes on Tab without taking it', async () => {
    const { element, index } = make();
    await put(element);
    const { trigger, list } = parts(element);
    await click(trigger);
    expect((await key(list, 'x')).defaultPrevented).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    await key(list, 'Escape');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
    expect(index.value).toBe(0);
    await click(trigger);
    trigger.blur();
    await key(list, 'Tab');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).not.toBe(trigger);
  });

  it('chooses a pressed option', async () => {
    const { element, index } = make();
    await put(element);
    const { trigger, options } = parts(element);
    await click(trigger);
    await click(options[2]!);
    expect(index.value).toBe(2);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
  });

  it('closes on a press outside, not on a press inside, and stops watching once closed', async () => {
    const { element } = make();
    await put(element);
    const outside = await put(document.createElement('div'));
    const { trigger, list } = parts(element);
    await click(trigger);
    const inside = new Event('pointerdown', { bubbles: true, composed: true });
    list.dispatchEvent(inside);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    outside.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    outside.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });
});

describe('notice list', () => {
  const make = (start: Notice[] = [{ id: 'a', title: 'Saved', kind: 'Done' }]) => {
    const items = signal<Notice[]>(start);
    const dismiss = vi.fn();
    const element = noticeList({
      name: 'Notifications',
      items,
      dismissName: (notice) => `Dismiss ${notice.title}`,
      ondismiss: dismiss,
    });
    return { items, dismiss, element };
  };

  it('is a polite log that exists before the first notice', async () => {
    const { element } = make([]);
    await put(element);
    expect(element.getAttribute('role')).toBe('log');
    expect(element.getAttribute('aria-live')).toBe('polite');
    expect(element.getAttribute('aria-label')).toBe('Notifications');
    expect(element.querySelectorAll('.c-note')).toHaveLength(0);
  });

  it('shows a button named after what it dismisses, and the kind as a word', async () => {
    const { element, dismiss } = make();
    await put(element);
    const rows = all(element, '.c-note');
    expect(rows).toHaveLength(1);
    expect(rows[0]!.textContent).toContain('Done: ');
    expect(rows[0]!.textContent).toContain('Saved');
    const press = rows[0]!.querySelector('button')!;
    expect(press.getAttribute('aria-label')).toBe('Dismiss Saved');
    await click(press);
    expect(dismiss).toHaveBeenCalledWith('a');
  });

  it('keeps the row of a notice that stays, so that a new one is announced once', async () => {
    const { element, items } = make();
    await put(element);
    const first = element.querySelector('.c-note');
    items.value = [{ id: 'b', title: 'Sent' }, ...items.value];
    await vi.advanceTimersByTimeAsync(0);
    const rows = all(element, '.c-note');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toBe(first);
    expect(rows[0]!.textContent).not.toContain(': ');
  });

  it('sets a title as text, never as markup', async () => {
    const { element } = make([{ id: 'x', title: '<b>x</b>' }]);
    await put(element);
    expect(element.querySelector('b')).toBeNull();
  });
});

describe('previous and next', () => {
  const make = () => {
    const index = signal(0);
    const element = prevNext({
      name: 'Photos',
      prevName: 'Previous photo',
      nextName: 'Next photo',
      count: 3,
      index,
      titleOf: (n) => `Photo ${n + 1} of 3`,
    });
    return { index, element };
  };

  it('is two named buttons and a polite live text', async () => {
    const { element } = make();
    await put(element);
    const [back, on] = all(element, 'button');
    expect(back!.getAttribute('aria-label')).toBe('Previous photo');
    expect(on!.getAttribute('aria-label')).toBe('Next photo');
    expect(element.getAttribute('role')).toBe('group');
    expect(element.querySelector('[role=status]')!.getAttribute('aria-live')).toBe('polite');
  });

  it('wraps around and announces the title of the item that shows now, also the same one twice', async () => {
    const { element, index } = make();
    await put(element);
    const [back, on] = all(element, 'button');
    const status = element.querySelector('[role=status]')!;
    await click(on!);
    expect(index.value).toBe(1);
    expect(status.textContent).toBe('Photo 2 of 3');
    await click(back!);
    await click(back!);
    expect(index.value).toBe(2);
    expect(status.textContent).toBe('Photo 3 of 3');
    await click(on!);
    expect(index.value).toBe(0);
    expect(status.textContent).toBe('Photo 1 of 3');
  });

  it('moves with Left and Right from anywhere in the group, and lets other keys pass', async () => {
    const { element, index } = make();
    await put(element);
    const [back] = all(element, 'button');
    expect((await key(back!, 'ArrowRight')).defaultPrevented).toBe(true);
    expect(index.value).toBe(1);
    await key(back!, 'ArrowLeft');
    expect(index.value).toBe(0);
    expect((await key(back!, 'ArrowUp')).defaultPrevented).toBe(false);
    expect(index.value).toBe(0);
  });

  it.each(['altKey', 'ctrlKey', 'metaKey'])(
    'leaves an arrow with %s to the browser',
    async (held) => {
      const { element, index } = make();
      await put(element);
      const [back] = all(element, 'button');
      expect((await key(back!, 'ArrowRight', { [held]: true })).defaultPrevented).toBe(false);
      expect(index.value).toBe(0);
    },
  );
});

describe('action', () => {
  it('is a button that presses', async () => {
    const press = vi.fn();
    const element = action({ label: 'Join', onpress: press });
    await put(element);
    expect(element.localName).toBe('button');
    expect(element.hasAttribute('aria-disabled')).toBe(false);
    await click(element);
    expect(press).toHaveBeenCalledTimes(1);
  });

  it('is a link with a checked address, and sets the label as text', async () => {
    const element = action({ label: '<b>Docs</b>', href: 'https://example.com/docs' });
    await put(element);
    expect(element.localName).toBe('a');
    expect(element.getAttribute('href')).toBe('https://example.com/docs');
    expect(element.getAttribute('rel')).toBe('noopener noreferrer');
    expect(element.querySelector('b')).toBeNull();
  });

  it('is announced as unavailable and does nothing when it is, or when its address is refused', async () => {
    const press = vi.fn();
    const off = action({ label: 'Join', onpress: press, unavailable: true });
    const bad = action({ label: 'Go', onpress: press, href: 'javascript:alert(1)' });
    const lockedLink = action({ label: 'Go', href: 'https://example.com', unavailable: true });
    await put(off);
    await put(bad);
    await put(lockedLink);
    for (const element of [off, bad, lockedLink]) {
      expect(element.localName).toBe('button');
      expect(element.getAttribute('aria-disabled')).toBe('true');
      await click(element);
    }
    expect(press).not.toHaveBeenCalled();
  });

  it('presses without a callback', async () => {
    const element = action({ label: 'Join' });
    await put(element);
    await click(element);
    expect(element.localName).toBe('button');
  });
});

describe('copy action', () => {
  const make = () =>
    copyAction({
      text: 'npm i ecmact',
      lineName: 'Command',
      label: 'Copy',
      copiedText: 'Copied',
      handText: 'Copy it by hand: press Ctrl C',
    });
  const hint = (element: Element) => element.querySelector('[role=status]')!;

  it('copies the text, says so, and claims the copy on the button', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText }, userAgent: '' });
    const element = make();
    await put(element);
    const press = element.querySelector('button')!;
    expect(press.textContent).toBe('Copy');
    expect(hint(element).textContent).toBe('');
    await click(press);
    expect(writeText).toHaveBeenCalledWith('npm i ecmact');
    expect(press.textContent).toBe('Copied');
    expect(hint(element).textContent).toBe('Copied');
  });

  it('selects the line and says to copy by hand when the clipboard rejects, and the button claims no copy', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    vi.stubGlobal('navigator', { clipboard: { writeText }, userAgent: '' });
    const element = make();
    await put(element);
    const press = element.querySelector('button')!;
    await click(press);
    expect(press.textContent).toBe('Copy');
    expect(hint(element).textContent).toBe('Copy it by hand: press Ctrl C');
    const line = element.querySelector('input')!;
    expect(line.readOnly).toBe(true);
    expect(line.getAttribute('aria-label')).toBe('Command');
    expect(document.activeElement).toBe(line);
    expect(line.value.slice(line.selectionStart!, line.selectionEnd!)).toBe('npm i ecmact');
  });

  it('does the same when there is no clipboard', async () => {
    vi.stubGlobal('navigator', { clipboard: undefined, userAgent: '' });
    const element = make();
    await put(element);
    await click(element.querySelector('button')!);
    expect(element.querySelector('button')!.textContent).toBe('Copy');
    expect(hint(element).textContent).toBe('Copy it by hand: press Ctrl C');
  });
});

describe('what the review found', () => {
  it('reports a complete code once, until it is broken and filled again, and takes a paste whole', async () => {
    const done = vi.fn();
    const value = signal('');
    const element = codeCells({ name: 'Code', length: 6, value, oncomplete: done });
    await put(element);
    const field = element.querySelector('input')!;
    await type(field, '123456');
    await type(field, '1234567');
    expect(done).toHaveBeenCalledTimes(1);
    await type(field, '12345');
    await type(field, '123456');
    expect(done).toHaveBeenCalledTimes(2);
    await type(field, '12');
    const paste = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(paste, 'clipboardData', { value: { getData: () => '987 654' } });
    field.dispatchEvent(paste);
    expect(paste.defaultPrevented).toBe(true);
    expect(value.value).toBe('987654');
    expect(done).toHaveBeenLastCalledWith('987654');
    const bare = new Event('paste', { bubbles: true, cancelable: true });
    field.dispatchEvent(bare);
    expect(bare.defaultPrevented).toBe(false);
  });

  it('closes the list of the search field on blur, drops a stale active result, scrolls to the active one and ignores Enter of a composition', async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    const results = signal(['A', 'B', 'C']);
    const chosen = vi.fn();
    let field!: HTMLInputElement;
    const element = searchField({
      label: 'Search',
      resultsName: 'Results',
      value: signal('s'),
      results,
      countText: (n) => `${n} found`,
      onchoose: chosen,
      ref: (f) => {
        field = f;
      },
    });
    await put(element);
    await key(field, 'ArrowDown');
    await key(field, 'ArrowDown');
    await key(field, 'ArrowDown');
    await vi.advanceTimersByTimeAsync(1);
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
    results.value = ['A'];
    await vi.advanceTimersByTimeAsync(0);
    expect(field.hasAttribute('aria-activedescendant')).toBe(false);
    await key(field, 'Enter');
    expect(chosen).not.toHaveBeenCalled();
    await key(field, 'ArrowDown');
    await key(field, 'Enter', { isComposing: true });
    expect(chosen).not.toHaveBeenCalled();
    field.dispatchEvent(new Event('blur'));
    await vi.advanceTimersByTimeAsync(0);
    expect(field.getAttribute('aria-expanded')).toBe('false');
    scroll.mockRestore();
  });

  it('does not submit the text field while a composition is going on', async () => {
    const submit = vi.fn();
    const element = textField({
      label: 'Name',
      value: signal(''),
      error: signal(''),
      onsubmit: submit,
    });
    await put(element);
    const field = element.querySelector('input')!;
    await key(field, 'Enter', { isComposing: true });
    expect(submit).not.toHaveBeenCalled();
  });

  it('moves the focus to a neighbour, or to the region, before a notice goes', async () => {
    const items = signal<Notice[]>([
      { id: 'a', title: 'A' },
      { id: 'b', title: 'B' },
    ]);
    const element = noticeList({
      name: 'Notes',
      items,
      dismissName: (n) => `Dismiss ${n.title}`,
      ondismiss: (id) => {
        items.value = items.value.filter((n) => n.id !== id);
      },
    });
    await put(element);
    const buttons = all(element, 'button');
    await click(buttons[0]!);
    expect(document.activeElement).toBe(buttons[1]);
    await click(all(element, 'button')[0]!);
    expect(document.activeElement).toBe(element);
  });

  it('goes back from copied after a while', async () => {
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
      userAgent: '',
    });
    const element = copyAction({
      text: 't',
      lineName: 'L',
      label: 'Copy',
      copiedText: 'Copied',
      handText: 'Hand',
    });
    await put(element);
    const press = element.querySelector('button')!;
    await click(press);
    await click(press);
    expect(press.textContent).toBe('Copied');
    await vi.advanceTimersByTimeAsync(3000);
    expect(press.textContent).toBe('Copy');
  });
});

describe('scrub', () => {
  /**
   * Makes a surface of 200 pixels from 100 that carries the handlers, with a range inside.
   *
   * @returns The surface, the range, the places that were followed and the restore of the value held.
   */
  const surface = () => {
    const seen: number[] = [];
    const restore = vi.fn();
    const range = document.createElement('input');
    const element = document.createElement('div');
    element.append(range);
    const handlers = scrub({
      range: () => range,
      follow: (share) => seen.push(share),
      hold: () => restore,
    });
    Object.entries(handlers).forEach(([name, value]) => {
      if (typeof value === 'function')
        (element as unknown as Record<string, unknown>)[name] = value;
      else element.setAttribute(name, String(value));
    });
    document.body.append(element);
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      width: 200,
    } as DOMRect);
    return { element, range, seen, restore };
  };

  /**
   * Sends a pointer event.
   *
   * @param target - The surface.
   * @param type - The type.
   * @param clientX - Where the pointer is.
   * @param init - More of the event.
   * @returns The event.
   */
  const pointer = (target: Element, type: string, clientX: number, init: PointerEventInit = {}) => {
    const event = new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      button: 0,
      pointerId: 1,
      isPrimary: true,
      clientX,
      ...init,
    });
    target.dispatchEvent(event);
    return event;
  };

  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it('leaves the drag to the first finger', () => {
    const { element, restore, seen } = surface();
    pointer(element, 'pointerdown', 150);
    pointer(element, 'pointerdown', 250, { pointerId: 2, isPrimary: false });
    pointer(element, 'pointercancel', 150);
    expect(seen).toEqual([0.25]);
    expect(restore).toHaveBeenCalledTimes(1);
  });

  it('follows a drag as a share of the surface, takes the pointer and focuses the range', () => {
    const { element, range, seen } = surface();
    const captured = vi.fn();
    element.setPointerCapture = captured;
    expect(element.getAttribute('tabindex')).toBe('-1');
    const down = pointer(element, 'pointerdown', 150);
    expect(down.defaultPrevented).toBe(true);
    expect(captured).toHaveBeenCalledWith(1);
    expect(document.activeElement).toBe(range);
    pointer(element, 'pointermove', 0);
    pointer(element, 'pointermove', 999);
    pointer(element, 'pointerup', 999);
    pointer(element, 'pointermove', 200);
    expect(seen).toEqual([0.25, 0, 1]);
  });

  it('takes nothing from another button or pointer, or from a surface with no width', () => {
    const { element, seen } = surface();
    pointer(element, 'pointerdown', 150, { button: 2 });
    pointer(element, 'pointermove', 150);
    expect(seen).toEqual([]);
    pointer(element, 'pointerdown', 150);
    pointer(element, 'pointermove', 250, { pointerId: 2 });
    pointer(element, 'pointerup', 250, { pointerId: 2 });
    pointer(element, 'lostpointercapture', 250, { pointerId: 2 });
    expect(seen).toEqual([0.25]);
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 0 } as DOMRect);
    pointer(element, 'pointermove', 150);
    expect(seen).toEqual([0.25]);
  });

  it('gives the value back when the browser takes the touch to scroll, and not after a release', () => {
    const { element, restore, seen } = surface();
    pointer(element, 'pointerdown', 150);
    pointer(element, 'pointercancel', 150);
    expect(restore).toHaveBeenCalledTimes(1);
    pointer(element, 'pointermove', 250);
    expect(seen).toEqual([0.25]);
    pointer(element, 'pointerdown', 150);
    pointer(element, 'lostpointercapture', 150);
    pointer(element, 'pointercancel', 150);
    expect(restore).toHaveBeenCalledTimes(1);
  });

  it('keeps what lies on the surface from being dragged out by the browser', () => {
    const { element } = surface();
    const event = new Event('dragstart', { bubbles: true, cancelable: true });
    element.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });
});
