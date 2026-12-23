import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountShell } from '@play/shell';

const env = { doc: document, version: '3.1.2', commit: 'abc1234', docsUrl: 'https://docs.test/' };

const press = (key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  document.body.dispatchEvent(event);
  return event;
};

beforeEach(() => {
  window.history.replaceState(null, '', '/?lang=en#code=v1.abc');
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('layout', () => {
  it('builds the toolbar, the panes and the empty slots', () => {
    const shell = mountShell(env);

    expect(document.title).toBe('ECMact playground');
    expect(document.documentElement.lang).toBe('en');
    expect(document.querySelector('[role="toolbar"]')?.getAttribute('aria-label')).toBe('Toolbar');
    expect(Object.keys(shell.slots)).toEqual(['examples', 'run', 'reset', 'share', 'export']);
    expect(shell.editorHost.getAttribute('aria-label')).toContain('Code editor');
    expect(shell.previewHost.textContent).toBe('Nothing has run yet.');
    expect(shell.consoleHost.getAttribute('aria-label')).toBe('Console');
    expect(document.querySelector('.build')?.textContent).toBe('ecmact 3.1.2 · abc1234');
    expect(document.querySelector('a')?.getAttribute('href')).toBe('https://docs.test/');
    expect(shell.locale()).toBe('en');
  });

  it('shows the number of errors', () => {
    const shell = mountShell(env);
    const status = document.querySelector('.status');

    expect(status?.textContent).toBe('Checking the code…');
    shell.setErrors(0);
    expect(status?.textContent).toBe('0 errors');
    shell.setErrors(1);
    expect(status?.textContent).toBe('1 error');
  });
});

describe('the language', () => {
  it('follows ?lang and writes it back to the address without losing the fragment', () => {
    const shell = mountShell(env);
    const select = document.querySelector('select') as HTMLSelectElement;
    shell.setErrors(2);

    select.value = 'ru';
    select.dispatchEvent(new Event('change'));

    expect(shell.locale()).toBe('ru');
    expect(window.location.search).toBe('?lang=ru');
    expect(window.location.hash).toBe('#code=v1.abc');
    expect(document.documentElement.lang).toBe('ru');
    expect(document.title).toBe('Песочница ECMact');
    expect(document.querySelector('.status')?.textContent).toBe('2 ошибки');
    expect(document.querySelector('a')?.textContent).toBe('Документация');
  });

  it('starts in Russian when the address says so', () => {
    window.history.replaceState(null, '', '/?lang=ru');

    expect(mountShell(env).locale()).toBe('ru');
  });
});

describe('the split (W1, N03)', () => {
  it('moves with the arrow, Home and End keys within 20 and 80 percent', () => {
    mountShell(env);
    const split = document.querySelector('.split') as HTMLElement;
    const main = document.querySelector('main') as HTMLElement;
    const press = (key: string): boolean =>
      split.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

    expect(split.getAttribute('aria-valuenow')).toBe('50');
    expect(press('ArrowLeft')).toBe(false);
    expect(split.getAttribute('aria-valuenow')).toBe('45');
    press('ArrowRight');
    press('ArrowRight');
    expect(main.style.getPropertyValue('--split')).toBe('55%');
    press('End');
    press('ArrowRight');
    expect(split.getAttribute('aria-valuenow')).toBe('80');
    press('Home');
    press('ArrowLeft');
    expect(split.getAttribute('aria-valuenow')).toBe('20');
    expect(press('a')).toBe(true);
    expect(split.getAttribute('aria-valuenow')).toBe('20');
  });

  it('follows the pointer while it is down and stops when it is up', () => {
    mountShell(env);
    const split = document.querySelector('.split') as HTMLElement;
    const main = document.querySelector('main') as HTMLElement;
    vi.spyOn(main, 'getBoundingClientRect').mockReturnValue({ left: 100, width: 1000 } as DOMRect);
    const capture = vi.fn();
    Object.assign(split, { setPointerCapture: capture });
    const fire = (type: string, clientX = 0): void => {
      split.dispatchEvent(Object.assign(new Event(type), { clientX }));
    };

    split.dispatchEvent(
      Object.assign(new Event('pointerdown', { cancelable: true }), { pointerId: 7 }),
    );
    expect(capture).toHaveBeenCalledWith(7);
    expect(main.dataset.dragging).toBe('true');
    fire('pointermove', 400);
    expect(split.getAttribute('aria-valuenow')).toBe('30');
    fire('pointerup');
    expect(main.dataset.dragging).toBeUndefined();
    fire('pointermove', 800);
    expect(split.getAttribute('aria-valuenow')).toBe('30');
  });

  it('stops following when the browser cancels the pointer', () => {
    mountShell(env);
    const split = document.querySelector('.split') as HTMLElement;
    const main = document.querySelector('main') as HTMLElement;
    vi.spyOn(main, 'getBoundingClientRect').mockReturnValue({ left: 100, width: 1000 } as DOMRect);
    Object.assign(split, { setPointerCapture: vi.fn() });

    split.dispatchEvent(new Event('pointerdown', { cancelable: true }));
    split.dispatchEvent(Object.assign(new Event('pointercancel'), { clientX: 0 }));
    split.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 400 }));

    expect(split.getAttribute('aria-valuenow')).toBe('50');
  });

  it('ignores a pointer move of a box with no width', () => {
    mountShell(env);
    const split = document.querySelector('.split') as HTMLElement;

    Object.assign(split, { setPointerCapture: vi.fn() });

    split.dispatchEvent(new Event('pointerdown', { cancelable: true }));
    split.dispatchEvent(Object.assign(new Event('pointermove'), { clientX: 400 }));

    expect(split.getAttribute('aria-valuenow')).toBe('50');
  });
});

describe('the narrow layout', () => {
  it('switches the tabs with the mouse and with the arrow keys', () => {
    mountShell(env);
    const [code, result] = [...document.querySelectorAll<HTMLElement>('[role="tab"]')] as [
      HTMLElement,
      HTMLElement,
    ];
    const panes = [...document.querySelectorAll<HTMLElement>('[role="tabpanel"]')];

    expect(panes.map((pane) => pane.dataset.active)).toEqual(['true', 'false']);
    result.click();
    expect(panes.map((pane) => pane.dataset.active)).toEqual(['false', 'true']);
    expect(result.getAttribute('aria-selected')).toBe('true');
    expect(code.tabIndex).toBe(-1);

    code.click();
    code.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(result.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(result);
    result.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(code.getAttribute('aria-selected')).toBe('true');
    code.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(code.getAttribute('aria-selected')).toBe('true');
  });

  it('opens and closes the folded toolbar', () => {
    mountShell(env);
    const menu = document.querySelector('.menu') as HTMLElement;
    const tools = document.querySelector('#tools') as HTMLElement;

    menu.click();
    expect(menu.getAttribute('aria-expanded')).toBe('true');
    expect(tools.dataset.open).toBe('true');
    menu.click();
    expect(tools.dataset.open).toBe('false');
  });
});

describe('onLocale', () => {
  it('calls a listener at once and after each switch', () => {
    const shell = mountShell(env);
    const listener = vi.fn();
    shell.onLocale(listener);
    const select = document.querySelector('select') as HTMLSelectElement;

    select.value = 'ru';
    select.dispatchEvent(new Event('change'));

    expect(listener.mock.calls).toEqual([['en'], ['ru']]);
  });
});

describe('the tabs and the panes', () => {
  it('name each panel after its tab', () => {
    mountShell(env);

    expect(document.querySelector('#code')?.getAttribute('aria-labelledby')).toBe('code-tab');
    expect(document.querySelector('#code-tab')?.textContent).toBe('Code');
    expect(document.querySelector('#result')?.getAttribute('aria-labelledby')).toBe('result-tab');
  });
});

describe('showResult', () => {
  it('selects the Result tab and its panel, and the Code tab brings the editor back', () => {
    const shell = mountShell(env);
    const tab = (id: string) => document.querySelector<HTMLElement>(`#${id}-tab`) as HTMLElement;

    expect(document.querySelector<HTMLElement>('#code')?.dataset.active).toBe('true');
    shell.showResult();

    expect(tab('result').getAttribute('aria-selected')).toBe('true');
    expect(document.querySelector<HTMLElement>('#result')?.dataset.active).toBe('true');
    expect(document.querySelector<HTMLElement>('#code')?.dataset.active).toBe('false');
    tab('code').click();
    expect(document.querySelector<HTMLElement>('#code')?.dataset.active).toBe('true');
  });
});

describe('showResult and the focus', () => {
  it('moves the focus to the Result tab when the code pane that held it is hidden, and only then', () => {
    const shell = mountShell(env);
    const resultTab = document.querySelector<HTMLElement>('#result-tab') as HTMLElement;
    const field = document.createElement('input');
    shell.editorHost.append(field);
    const code = document.querySelector('#code') as HTMLElement;
    /** Says whether the code pane is drawn: happy-dom has no layout. */
    const shown = (value: boolean): void => {
      Object.defineProperty(code, 'offsetParent', {
        configurable: true,
        get: () => (value ? document.body : null),
      });
    };
    shown(false);

    shell.showResult();
    expect(document.activeElement).not.toBe(resultTab);

    field.focus();
    shell.showResult();
    expect(document.activeElement).toBe(resultTab);

    // a pane that is still shown (a wide screen) keeps the focus
    field.focus();
    shown(true);
    shell.showResult();
    expect(document.activeElement).toBe(field);
  });

  it('offers the strip of messages that stays when the toolbar folds', () => {
    expect(mountShell(env).bars.className).toBe('bars');
  });
});

describe('the keys', () => {
  it('takes Ctrl or ⌘ + S for the share hook and stops the save dialog', () => {
    const shell = mountShell(env);
    const share = vi.fn();
    shell.hooks.share = share;

    const ctrl = press('s', { ctrlKey: true });
    const meta = press('S', { metaKey: true });

    expect(ctrl.defaultPrevented).toBe(true);
    expect(meta.defaultPrevented).toBe(true);
    expect(share).toHaveBeenCalledTimes(2);
  });

  it('takes Ctrl or ⌘ + Enter for the run hook', () => {
    const shell = mountShell(env);
    const run = vi.fn();
    shell.hooks.run = run;

    expect(press('Enter', { ctrlKey: true }).defaultPrevented).toBe(true);
    expect(run).toHaveBeenCalledOnce();
  });

  it('takes the key S of a layout without Latin letters, by its code', () => {
    const shell = mountShell(env);
    shell.hooks.share = vi.fn();

    expect(press('ы', { ctrlKey: true, code: 'KeyS' }).defaultPrevented).toBe(true);
    expect(shell.hooks.share).toHaveBeenCalledOnce();
  });

  it('leaves Ctrl + Shift + S and a Latin key on another position alone', () => {
    const shell = mountShell(env);
    shell.hooks.share = vi.fn();

    expect(press('S', { ctrlKey: true, shiftKey: true }).defaultPrevented).toBe(false);
    // Dvorak: the key on the position KeyS says "o"
    expect(press('o', { ctrlKey: true, code: 'KeyS' }).defaultPrevented).toBe(false);
    expect(shell.hooks.share).not.toHaveBeenCalled();
  });

  it('keeps a hook that does nothing until its story fills it', () => {
    mountShell(env);

    expect(press('s', { ctrlKey: true }).defaultPrevented).toBe(true);
    expect(press('Enter', { metaKey: true }).defaultPrevented).toBe(true);
  });

  it.each([
    ['s', {}],
    ['Enter', {}],
    ['a', { ctrlKey: true }],
    ['s', { ctrlKey: true, altKey: true }],
  ])('leaves %s with %j alone', (key, init) => {
    const shell = mountShell(env);
    shell.hooks.share = vi.fn();
    shell.hooks.run = vi.fn();

    expect(press(key, init).defaultPrevented).toBe(false);
    expect(shell.hooks.share).not.toHaveBeenCalled();
    expect(shell.hooks.run).not.toHaveBeenCalled();
  });
});

describe('the message bars', () => {
  it('shows the bar of a missing types.json once, as a status, and closes it', () => {
    const shell = mountShell(env);

    shell.showBar('types');
    shell.showBar('types');

    const bars = document.querySelectorAll('.message');
    expect(bars).toHaveLength(1);
    expect(bars[0]?.getAttribute('role')).toBe('status');
    expect(bars[0]?.textContent).toContain('completion is off');
    (bars[0]?.querySelector('button') as HTMLElement).click();
    expect(document.querySelectorAll('.message')).toHaveLength(0);
  });

  it('shows the bar of a dead worker as an alert with a reload button', () => {
    const shell = mountShell(env);
    const reload = vi.fn();
    vi.spyOn(window, 'location', 'get').mockReturnValue({
      ...window.location,
      reload,
    } as unknown as Location);

    shell.showBar('worker');

    const bar = document.querySelector('.message') as HTMLElement;
    expect(bar.getAttribute('role')).toBe('alert');
    expect(bar.textContent).toContain('run and completion are off');
    (bar.querySelector('button') as HTMLElement).click();
    expect(reload).toHaveBeenCalledOnce();
  });

  it('shows the bar of a missing runtime as an alert with a reload button (P11)', () => {
    const shell = mountShell(env);

    shell.showBar('runtime');
    shell.showBar('runtime');

    const bars = document.querySelectorAll('.message');
    expect(bars).toHaveLength(1);
    expect(bars[0]?.getAttribute('role')).toBe('alert');
    expect(bars[0]?.textContent).toContain(
      'The playground was updated or is offline. Reload to run.',
    );
    expect(bars[0]?.querySelector('button')?.textContent).toBe('Reload');
    expect(document.querySelector('.status')?.textContent).not.toBe('Errors are not checked');
  });

  it('says that errors are not checked once the worker is down', () => {
    const shell = mountShell(env);
    shell.setErrors(0);

    shell.showBar('worker');

    expect(document.querySelector('.status')?.textContent).toBe('Errors are not checked');
  });

  it('writes an open bar again when the language changes', () => {
    const shell = mountShell(env);
    shell.showBar('types');
    const select = document.querySelector('select') as HTMLSelectElement;

    select.value = 'ru';
    select.dispatchEvent(new Event('change'));

    expect(document.querySelector('.message .text')?.textContent).toContain('Типы ECMact');
  });
});

describe('hideBar (the bars of a cause that is gone)', () => {
  it('takes a bar out, and does nothing when it is not there', () => {
    const shell = mountShell(env);
    shell.showBar('runtime');
    shell.showBar('types');

    expect(shell.hideBar('runtime')).toBe(true);
    expect(shell.hideBar('runtime')).toBe(false);

    expect(document.querySelector('.message[data-kind="runtime"]')).toBeNull();
    expect(document.querySelector('.message[data-kind="types"]')).not.toBeNull();
    shell.showBar('runtime');
    expect(document.querySelector('.message[data-kind="runtime"]')).not.toBeNull();
  });

  it('gives the status bar back its wait once the worker bar is gone, and leaves a real count alone', () => {
    const shell = mountShell(env);
    shell.showBar('worker');
    expect(document.querySelector('.status')?.textContent).toBe('Errors are not checked');

    shell.hideBar('worker');
    expect(document.querySelector('.status')?.textContent).not.toBe('Errors are not checked');

    shell.setErrors(2);
    shell.hideBar('worker');
    expect(document.querySelector('.status')?.textContent).toBe('2 errors');
  });
});

describe('hideBar and the focus', () => {
  it('moves a focus that sat in the bar to a tab, and leaves another focus alone', () => {
    const shell = mountShell(env);
    const other = document.createElement('button');
    document.body.append(other);
    shell.showBar('runtime');
    (document.querySelector('.message button') as HTMLElement).focus();

    shell.hideBar('runtime');
    expect(document.activeElement).toBe(document.querySelector('#code-tab'));

    shell.showBar('runtime');
    other.focus();
    shell.hideBar('runtime');
    expect(document.activeElement).toBe(other);

    // with the code pane hidden the tab to take is the Result one
    shell.showResult();
    Object.defineProperty(document.querySelector('#code'), 'offsetParent', {
      configurable: true,
      get: () => null,
    });
    shell.showBar('runtime');
    (document.querySelector('.message button') as HTMLElement).focus();
    shell.hideBar('runtime');
    expect(document.activeElement).toBe(document.querySelector('#result-tab'));
  });
});

describe('keepFocus on a narrow screen', () => {
  /**
   * Says whether the code pane is drawn: happy-dom has no layout.
   *
   * @param value - Whether it is.
   */
  const shown = (value: boolean): void => {
    Object.defineProperty(document.querySelector('#code'), 'offsetParent', {
      configurable: true,
      get: () => (value ? document.body : null),
    });
  };

  it('moves a focus that fell to the body to the selected tab while the code pane is hidden', () => {
    const shell = mountShell(env);
    shell.showResult();
    shown(false);
    (document.activeElement as HTMLElement | null)?.blur();

    shell.keepFocus();

    expect(document.activeElement).toBe(document.querySelector('#result-tab'));
  });

  it('leaves a focus that is somewhere, and a code pane that is drawn, alone', () => {
    const shell = mountShell(env);
    const button = document.createElement('button');
    document.body.append(button);
    shell.showResult();
    shown(false);
    button.focus();
    shell.keepFocus();
    expect(document.activeElement).toBe(button);

    button.blur();
    shown(true);
    shell.keepFocus();
    expect(document.activeElement).not.toBe(document.querySelector('#result-tab'));
  });
});

describe('the label of the preview (R8)', () => {
  it('stands above the frame, in the language in use', () => {
    mountShell(env);
    const label = document.querySelector('#result .label') as HTMLElement;

    expect(label.textContent).toBe('Preview');
    expect(label.nextElementSibling?.classList.contains('preview')).toBe(true);
    const select = document.querySelector('select') as HTMLSelectElement;
    select.value = 'ru';
    select.dispatchEvent(new Event('change'));
    expect(label.textContent).toBe('Предпросмотр');
  });
});
