import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineCopyCommand, readManagers, readPackage } from '@site/widgets/copyCommand';
import { mountWidget } from '@tests/widgets/helpers';

defineCopyCommand();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('copy-command must not use the network');
});

/** The clipboard of the test. */
const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal('fetch', noFetch);
  vi.stubGlobal('navigator', { clipboard: { writeText }, userAgent: '' });
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/**
 * Reads the line that holds the command.
 *
 * @param root - The shadow root.
 * @returns The input.
 */
const line = (root: ShadowRoot) => root.querySelector('input') as HTMLInputElement;

/**
 * Reads the tabs.
 *
 * @param root - The shadow root.
 * @returns The buttons of the list.
 */
const tabsOf = (root: ShadowRoot) => [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];

/**
 * Reads the button that copies.
 *
 * @param root - The shadow root.
 * @returns The button.
 */
const copy = (root: ShadowRoot) => root.querySelector('.c-btn') as HTMLButtonElement;

/**
 * Reads the status line.
 *
 * @param root - The shadow root.
 * @returns The element.
 */
const hint = (root: ShadowRoot) => root.querySelector('[role="status"]') as HTMLElement;

/**
 * Presses the button and lets the clipboard answer.
 *
 * @param root - The shadow root.
 */
const press = async (root: ShadowRoot) => {
  copy(root).click();
  await vi.advanceTimersByTimeAsync(0);
};

describe('the readers', () => {
  it('reads an npm name with a scope, a version or a tag, and nothing else', () => {
    ['ecmact', ' @scope/a-b.c ', 'ecmact@3.1.2', 'vite@latest', 'a'.repeat(214)].forEach((name) =>
      expect(readPackage(name), name).toBe(name.trim()),
    );
    [
      '',
      '-g',
      '.a',
      '~',
      '~root',
      'pkg.tgz',
      'a.tar.gz',
      'x@a.tar',
      'a@..',
      'a@.',
      'a b',
      'a;rm -rf /',
      'a\nb',
      '<b>x</b>',
      '$(x)',
      'a'.repeat(215),
    ].forEach((name) => expect(readPackage(name), name).toBeUndefined());
  });

  it('reads the known managers once each, and the three of the board when there is none', () => {
    expect(readManagers('yarn, BUN,yarn,deno,')).toEqual(['yarn', 'bun']);
    expect(readManagers('toString')).toEqual(['npm', 'pnpm', 'bun']);
    expect(readManagers('')).toEqual(['npm', 'pnpm', 'bun']);
  });
});

describe('<copy-command>', () => {
  it('shows the state of the board without attributes', async () => {
    const { root, text } = await mountWidget('copy-command');
    expect(text()).toContain('COPY-COMMAND');
    expect(tabsOf(root).map((tab) => [tab.textContent, tab.getAttribute('aria-selected')])).toEqual(
      [
        ['npm', 'true'],
        ['pnpm', 'false'],
        ['bun', 'false'],
      ],
    );
    expect(root.querySelector('[role="tablist"]')?.getAttribute('aria-label')).toBe(
      'Package manager',
    );
    expect(line(root).value).toBe('npm i ecmact');
    expect(line(root).readOnly).toBe(true);
    expect(line(root).getAttribute('aria-label')).toBe('Install command');
    expect(copy(root).textContent).toBe('COPY');
    expect(copy(root).title).toBe('COPY');
    expect(hint(root).textContent).toBe('');
  });

  it('moves between the tabs with the arrows, Home and End, and the panel names its tab (AC-01)', async () => {
    const { root } = await mountWidget('copy-command');
    const list = root.querySelector('[role="tablist"]')!;
    const panel = root.querySelector('[role="tabpanel"]') as HTMLElement;
    const key = (name: string) =>
      list.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    const expected = (at: number, command: string) => {
      const tab = tabsOf(root)[at]!;
      expect(tab.getAttribute('aria-selected')).toBe('true');
      expect(tab.getAttribute('aria-controls')).toBe(panel.id);
      expect(panel.getAttribute('aria-labelledby')).toBe(tab.id);
      expect(line(root).value).toBe(command);
      expect(panel.contains(line(root))).toBe(true);
    };
    key('ArrowRight');
    expected(1, 'pnpm add ecmact');
    key('End');
    expected(2, 'bun add ecmact');
    key('ArrowRight');
    expected(0, 'npm i ecmact');
    key('ArrowLeft');
    expected(2, 'bun add ecmact');
    key('Home');
    expected(0, 'npm i ecmact');
    tabsOf(root)[1]!.click();
    expected(1, 'pnpm add ecmact');
    expect(panel.tabIndex).toBe(-1);
  });

  it('copies the command of the chosen manager, says so and sends `copy` (AC-01)', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'copy-command',
      {},
      { copy: (event) => seen.push(event.detail) },
    );
    tabsOf(root)[2]!.click();
    await press(root);
    expect(writeText).toHaveBeenCalledExactlyOnceWith('bun add ecmact');
    expect(seen).toEqual([{ manager: 'bun', command: 'bun add ecmact' }]);
    expect(copy(root).textContent).toBe('COPIED ✓');
    expect(hint(root).textContent).toBe('COPIED ✓');
    expect(hint(root).getAttribute('aria-live')).toBe('polite');
    expect(hint(root).dataset.state).toBe('copied');
    await vi.advanceTimersByTimeAsync(3000);
    expect(copy(root).textContent).toBe('COPY');
    expect(hint(root).textContent).toBe('');
  });

  it('forgets a copy when the command changes', async () => {
    const { root } = await mountWidget('copy-command');
    await press(root);
    tabsOf(root)[1]!.click();
    expect(copy(root).textContent).toBe('COPY');
    expect(hint(root).textContent).toBe('');
  });

  it.each([
    ['refuses', () => writeText.mockRejectedValue(new Error('denied'))],
    ['is missing', () => vi.stubGlobal('navigator', { userAgent: '' })],
  ])('selects the line and claims no copy when the clipboard %s (AC-05)', async (_, arrange) => {
    arrange();
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'copy-command',
      {},
      { copy: (event) => seen.push(event.detail) },
    );
    await press(root);
    expect(copy(root).textContent).toBe('COPY');
    expect(hint(root).textContent).toBe('SELECT AND COPY THE LINE');
    expect(hint(root).dataset.state).toBe('hand');
    expect(root.activeElement).toBe(line(root));
    expect([line(root).selectionStart, line(root).selectionEnd]).toEqual([
      0,
      line(root).value.length,
    ]);
    expect(seen).toEqual([]);
  });

  it('leaves a late answer of the clipboard alone, and runs no timer once it is removed', async () => {
    let answer: (() => void) | undefined;
    let refuse: (() => void) | undefined;
    const seen: unknown[] = [];
    const { element, root } = await mountWidget(
      'copy-command',
      {},
      { copy: (event) => seen.push(event.detail) },
    );
    writeText.mockImplementation(
      () =>
        new Promise<void>((resolve, reject) => {
          answer = resolve;
          refuse = () => reject(new Error('late'));
        }),
    );
    copy(root).click();
    tabsOf(root)[1]!.click();
    answer!();
    await vi.advanceTimersByTimeAsync(0);
    expect(copy(root).textContent).toBe('COPY');
    copy(root).click();
    tabsOf(root)[0]!.click();
    refuse!();
    await vi.advanceTimersByTimeAsync(0);
    expect(hint(root).textContent).toBe('');
    copy(root).click();
    element.remove();
    answer!();
    await vi.advanceTimersByTimeAsync(0);
    expect(seen).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps the choice of the visitor when the page changes the list', async () => {
    const { element, root } = await mountWidget('copy-command', { managers: 'pnpm,bun,npm' });
    tabsOf(root)[1]!.click();
    element.setAttribute('managers', 'pnpm,bun,npm,yarn');
    expect(line(root).value).toBe('bun add ecmact');
    element.setAttribute('managers', 'yarn,bun');
    expect(line(root).value).toBe('bun add ecmact');
    element.setAttribute('managers', 'yarn,pnpm');
    expect(line(root).value).toBe('yarn add ecmact');
  });

  it('takes the `manager` of the page once its list has it, whichever attribute comes first', async () => {
    const { element, root } = await mountWidget('copy-command');
    element.setAttribute('manager', 'yarn');
    element.setAttribute('managers', 'npm,yarn');
    expect(line(root).value).toBe('yarn add ecmact');
    element.setAttribute('managers', 'npm,pnpm');
    element.setAttribute('managers', 'npm,pnpm,yarn');
    expect(line(root).value).toBe('yarn add ecmact');
  });

  it('keeps the `copy` of the browser inside, so only its own reaches the page', async () => {
    const seen: Event[] = [];
    const { root } = await mountWidget('copy-command', {}, { copy: (event) => seen.push(event) });
    const native = new Event('copy', { bubbles: true, composed: true, cancelable: true });
    line(root).dispatchEvent(native);
    expect(seen).toEqual([]);
    expect(native.defaultPrevented).toBe(false);
  });

  it('clears the timer of a copy once it is removed', async () => {
    const { element, root } = await mountWidget('copy-command');
    await press(root);
    expect(vi.getTimerCount()).toBe(1);
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('draws no list of tabs for one manager (AC-06)', async () => {
    const { root } = await mountWidget('copy-command', { managers: 'pnpm' });
    expect(root.querySelector('[role="tablist"]')).toBeNull();
    expect(line(root).value).toBe('pnpm add ecmact');
    await press(root);
    expect(writeText).toHaveBeenCalledWith('pnpm add ecmact');
  });

  it('follows its attributes without a reload', async () => {
    const { element, root, text } = await mountWidget('copy-command', {
      package: '@scope/tool',
      managers: 'yarn,bun',
      manager: 'bun',
    });
    expect(line(root).value).toBe('bun add @scope/tool');
    element.setAttribute('manager', 'yarn');
    expect(line(root).value).toBe('yarn add @scope/tool');
    element.setAttribute('manager', 'deno');
    element.setAttribute('package', 'a b');
    expect(line(root).value).toBe('yarn add ecmact');
    element.setAttribute('managers', 'npm');
    expect(tabsOf(root)).toEqual([]);
    expect(line(root).value).toBe('npm i ecmact');
    element.setAttribute('managers', 'npm,pnpm');
    expect(tabsOf(root)).toHaveLength(2);
    Object.entries({
      'top-label': 'INSTALL',
      'copy-label': 'TAKE',
      'managers-name': 'Manager',
      'line-name': 'Line',
    }).forEach(([name, value]) => element.setAttribute(name, value));
    expect(text()).toContain('INSTALL');
    expect(copy(root).textContent).toBe('TAKE');
    expect(line(root).getAttribute('aria-label')).toBe('Line');
    expect(root.querySelector('[role="tablist"]')?.getAttribute('aria-label')).toBe('Manager');
    element.setAttribute('copied-label', 'DONE');
    await press(root);
    expect(copy(root).textContent).toBe('DONE');
    element.setAttribute('manual-text', 'BY HAND');
    writeText.mockRejectedValue(new Error('denied'));
    await press(root);
    expect(hint(root).textContent).toBe('BY HAND');
  });

  it('reads the custom properties that it documents', async () => {
    const { root } = await mountWidget('copy-command');
    const css = [...(root.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('');
    ['bg', 'fg', 'accent', 'on-accent', 'font', 'radius', 'shadow'].forEach((name) =>
      expect(css, name).toContain(`var(--w-${name}`),
    );
  });
});

describe('the code of <copy-command> (PL9)', () => {
  it('holds one pair of marks around its render function, and that function reads alone', async () => {
    const source = (await import('@site/widgets/copyCommand?raw')).default as string;
    expect(source.match(/\/\/ deck:code/g)).toHaveLength(1);
    expect(source.match(/\/\/ deck:end/g)).toHaveLength(1);
    const cut = source.slice(
      source.indexOf('// deck:code') + '// deck:code'.length,
      source.indexOf('// deck:end'),
    );
    expect(cut).toContain('({ props, emit }) =>');
    expect(cut).not.toContain('defineWidget');
    expect(cut.split('\n').length).toBeLessThan(80);
  });
});
