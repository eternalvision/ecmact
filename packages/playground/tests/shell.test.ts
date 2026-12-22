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
    expect(shell.editorHost.getAttribute('aria-label')).toBe('Code editor');
    expect(shell.previewHost.textContent).toBe('Nothing has run yet.');
    expect(shell.consoleHost.getAttribute('aria-label')).toBe('Console');
    expect(document.querySelector('.build')?.textContent).toBe('ecmact 3.1.2 · abc1234');
    expect(document.querySelector('a')?.getAttribute('href')).toBe('https://docs.test/');
    expect(shell.locale()).toBe('en');
  });

  it('shows the number of errors', () => {
    const shell = mountShell(env);
    const status = document.querySelector('.status');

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

  it('writes an open bar again when the language changes', () => {
    const shell = mountShell(env);
    shell.showBar('types');
    const select = document.querySelector('select') as HTMLSelectElement;

    select.value = 'ru';
    select.dispatchEvent(new Event('change'));

    expect(document.querySelector('.message .text')?.textContent).toContain('Типы ECMact');
  });
});
