import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineCodeSheet, parseFiles, tokens } from '@site/widgets/codeSheet';
import { mountWidget } from '@tests/widgets/helpers';

defineCodeSheet();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const tabs = (root: ShadowRoot) => [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
const code = (root: ShadowRoot) => root.querySelector('pre')!;
const lines = (root: ShadowRoot) => code(root).querySelectorAll('.line').length;
const foot = (root: ShadowRoot) => root.querySelector('.foot span')?.textContent;
const copyButton = (root: ShadowRoot) => root.querySelector<HTMLButtonElement>('.copy')!;
const arrow = (tab: HTMLElement, key: string) =>
  tab.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

const two = JSON.stringify([
  { name: 'a.js', code: 'const a = 1;\nconsole.log(a);' },
  { name: 'b.css', code: 'a { color: red }' },
]);

describe('code-sheet', () => {
  it('shows three sample files as tabs, the first open, with a panel for it', async () => {
    const { root } = await mountWidget('code-sheet');
    expect(tabs(root).map((tab) => tab.textContent)).toEqual(['main.ts', 'app.ts', 'index.html']);
    expect(tabs(root).map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'true',
      'false',
      'false',
    ]);
    expect(tabs(root).map((tab) => tab.tabIndex)).toEqual([0, -1, -1]);
    const panel = root.querySelector('[role="tabpanel"]')!;
    expect(panel.getAttribute('aria-labelledby')).toBe(tabs(root)[0]?.id);
    expect(code(root).textContent).toContain('import { mount, signal, tags }');
    expect(foot(root)).toBe('TypeScript, 9 lines');
    expect(root.querySelector('[role="tablist"]')?.getAttribute('aria-label')).toBe('Files');
  });

  it('opens another file by click and says which', async () => {
    const changes: unknown[] = [];
    const { root } = await mountWidget(
      'code-sheet',
      {},
      { change: (event) => changes.push(event.detail) },
    );
    tabs(root)[2]?.click();
    expect(tabs(root).map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'false',
      'false',
      'true',
    ]);
    expect(code(root).textContent).toContain('<!doctype html>');
    expect(foot(root)).toBe('HTML, 8 lines');
    expect(changes).toEqual([{ file: 'index.html' }]);
    tabs(root)[2]?.click();
    expect(changes).toHaveLength(1);
  });

  it('moves between the tabs by the arrow keys, Home and End, and wraps around', async () => {
    const { root } = await mountWidget('code-sheet');
    arrow(tabs(root)[0]!, 'ArrowRight');
    expect(tabs(root)[1]?.getAttribute('aria-selected')).toBe('true');
    expect(root.activeElement).toBe(tabs(root)[1]);
    arrow(tabs(root)[1]!, 'End');
    expect(tabs(root)[2]?.getAttribute('aria-selected')).toBe('true');
    arrow(tabs(root)[2]!, 'ArrowRight');
    expect(tabs(root)[0]?.getAttribute('aria-selected')).toBe('true');
    arrow(tabs(root)[0]!, 'ArrowLeft');
    expect(tabs(root)[2]?.getAttribute('aria-selected')).toBe('true');
    arrow(tabs(root)[2]!, 'Home');
    expect(tabs(root)[0]?.getAttribute('aria-selected')).toBe('true');
    const other = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true });
    tabs(root)[0]?.dispatchEvent(other);
    expect(other.defaultPrevented).toBe(false);
    expect(tabs(root)[0]?.getAttribute('aria-selected')).toBe('true');
  });

  it('puts the open file in front and the others behind it', async () => {
    const { root } = await mountWidget('code-sheet');
    const depths = () => tabs(root).map((tab) => tab.style.getPropertyValue('--d'));
    expect(depths()).toEqual(['0', '1', '2']);
    tabs(root)[1]?.click();
    expect(depths()).toEqual(['1', '0', '2']);
    tabs(root)[2]?.click();
    expect(depths()).toEqual(['1', '2', '0']);
  });

  it('shows the files that it is given, as many as three, and sets the number of sheets', async () => {
    const { root } = await mountWidget('code-sheet', { files: two });
    expect(tabs(root).map((tab) => tab.textContent)).toEqual(['a.js', 'b.css']);
    expect(root.querySelector('.stack')?.getAttribute('style')).toContain('--n: 2');
    expect(foot(root)).toBe('JavaScript, 2 lines');
    tabs(root)[1]?.click();
    expect(foot(root)).toBe('CSS, 1 line');
    const many = JSON.stringify(['a', 'b', 'c', 'd'].map((name) => ({ name, code: name })));
    const four = await mountWidget('code-sheet', { files: many });
    expect(tabs(four.root)).toHaveLength(3);
    expect(foot(four.root)).toBe('Text, 1 line');
  });

  it('opens the file that the file attribute names, and a name it does not know opens the first', async () => {
    const named = await mountWidget('code-sheet', { files: two, file: 'b.css' });
    expect(tabs(named.root)[1]?.getAttribute('aria-selected')).toBe('true');
    const unknown = await mountWidget('code-sheet', { files: two, file: 'z.js' });
    expect(tabs(unknown.root)[0]?.getAttribute('aria-selected')).toBe('true');
  });

  it('follows a change of the attributes and drops the choice of the visitor', async () => {
    const { element, root } = await mountWidget('code-sheet', { files: two });
    tabs(root)[1]?.click();
    element.setAttribute('file', 'a.js');
    await vi.advanceTimersByTimeAsync(0);
    expect(tabs(root)[0]?.getAttribute('aria-selected')).toBe('true');
    element.setAttribute('files', '');
    await vi.advanceTimersByTimeAsync(0);
    expect(tabs(root)).toHaveLength(3);
  });

  it('uses the sample when the files are missing, empty or malformed, and throws nothing', async () => {
    for (const files of [
      '',
      '[]',
      'not json',
      '{"a":1}',
      '[1,null,{"name":"x"},{"code":"y"},{"name":" ","code":"y"}]',
    ]) {
      const { root } = await mountWidget('code-sheet', { files });
      expect(
        tabs(root).map((tab) => tab.textContent),
        files,
      ).toEqual(['main.ts', 'app.ts', 'index.html']);
    }
  });

  it('sets the code as text, never as markup', async () => {
    const evil = JSON.stringify([
      { name: '<b>x</b>.html', code: '<img src=x onerror=alert(1)>\n<script>alert(2)</script>' },
    ]);
    const { root } = await mountWidget('code-sheet', { files: evil });
    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('script')).toBeNull();
    expect(root.querySelector('b')).toBeNull();
    expect(code(root).textContent).toContain('<img src=x onerror=alert(1)>');
    expect(code(root).textContent).toContain('<script>alert(2)</script>');
    expect(tabs(root)[0]?.textContent).toBe('<b>x</b>.html');
  });

  it('can be read by keyboard when a line is long: the code scrolls inside the widget', async () => {
    const long = JSON.stringify([{ name: 'a.js', code: `const x = '${'a'.repeat(400)}';` }]);
    const { root } = await mountWidget('code-sheet', { files: long });
    expect(code(root).tabIndex).toBe(0);
    expect(code(root).getAttribute('aria-label')).toBe('a.js code');
    expect(lines(root)).toBe(1);
  });

  it('numbers every line, empty ones too, and keeps the numbers out of the copied text', async () => {
    const { root } = await mountWidget('code-sheet', { files: two });
    expect([...code(root).querySelectorAll('.ln')].map((n) => n.textContent)).toEqual(['1', '2']);
    expect(code(root).querySelectorAll('.ln[aria-hidden="true"]')).toHaveLength(2);
  });

  it('types the last line on once, and not again after the visitor changes the file', async () => {
    const { root } = await mountWidget('code-sheet');
    expect(code(root).querySelectorAll('.type')).toHaveLength(1);
    tabs(root)[1]?.click();
    expect(code(root).querySelectorAll('.type')).toHaveLength(0);
  });

  it('copies the code of the open file and says so, then goes back to Copy', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const copied: unknown[] = [];
    const { root } = await mountWidget(
      'code-sheet',
      { files: two },
      { copy: (event) => copied.push(event.detail) },
    );
    copyButton(root).click();
    await vi.advanceTimersByTimeAsync(0);
    expect(writeText).toHaveBeenCalledWith('const a = 1;\nconsole.log(a);');
    expect(copyButton(root).textContent).toBe('Copied');
    expect(root.querySelector('[role="status"]')?.textContent).toBe('Copied');
    expect(copied).toEqual([{ file: 'a.js' }]);
    await vi.advanceTimersByTimeAsync(1600);
    expect(copyButton(root).textContent).toBe('Copy');
    expect(root.querySelector('[role="status"]')?.textContent).toBe('');
  });

  it('says that it could not copy when the browser refuses, or has no clipboard, and fires nothing', async () => {
    const copied: unknown[] = [];
    vi.stubGlobal('navigator', {
      clipboard: {
        writeText: vi.fn(async () => {
          throw new Error('denied');
        }),
      },
    });
    const { root } = await mountWidget(
      'code-sheet',
      {},
      { copy: (event) => copied.push(event.detail) },
    );
    copyButton(root).click();
    await vi.advanceTimersByTimeAsync(0);
    expect(copyButton(root).textContent).toBe('Not copied');
    vi.stubGlobal('navigator', {});
    await vi.advanceTimersByTimeAsync(1600);
    copyButton(root).click();
    await vi.advanceTimersByTimeAsync(0);
    expect(copyButton(root).textContent).toBe('Not copied');
    expect(copied).toEqual([]);
  });

  it('throws nothing when the files shrink under a choice that no longer exists', async () => {
    const three = JSON.stringify(
      ['a', 'b', 'c'].map((name) => ({ name: `${name}.js`, code: name })),
    );
    const { element, root } = await mountWidget('code-sheet', { files: three });
    element.setAttribute('file', 'b.js');
    tabs(root)[2]?.click();
    expect(() =>
      element.setAttribute('files', JSON.stringify([{ name: 'only.js', code: 'x' }])),
    ).not.toThrow();
    await vi.advanceTimersByTimeAsync(0);
    expect(tabs(root).map((tab) => tab.textContent)).toEqual(['only.js']);
    expect(tabs(root)[0]?.getAttribute('aria-selected')).toBe('true');
  });

  it('types on the last line that holds code, after its indent, not a closing bracket', async () => {
    const { root } = await mountWidget('code-sheet');
    const typed = code(root).querySelector('.type')!;
    expect(typed.parentElement?.querySelector('.ln')?.textContent).toBe('8');
    expect(typed.textContent).toBe('() => `Clicked ${count.value}`,');
    const empty = await mountWidget('code-sheet', {
      files: JSON.stringify([{ name: 'a.txt', code: ');\n' }]),
    });
    expect(code(empty.root).querySelectorAll('.type')).toHaveLength(0);
  });

  it('names the code region, so that the label is allowed', async () => {
    const { root } = await mountWidget('code-sheet');
    expect(code(root).getAttribute('role')).toBe('region');
  });

  it('says a repeated copy again, and names the file that was copied even if the tab changed meanwhile', async () => {
    let finish!: () => void;
    const writeText = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const copied: unknown[] = [];
    const { root } = await mountWidget(
      'code-sheet',
      { files: two },
      { copy: (event) => copied.push(event.detail) },
    );
    copyButton(root).click();
    tabs(root)[1]?.click();
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(copied).toEqual([{ file: 'a.js' }]);
    const status = root.querySelector('[role="status"]')!;
    copyButton(root).click();
    finish();
    await vi.advanceTimersByTimeAsync(100);
    expect(status.textContent).toBe('Copied');
  });

  it('clears its timer when the widget is removed', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn(async () => undefined) } });
    const { element, root } = await mountWidget('code-sheet');
    copyButton(root).click();
    await vi.advanceTimersByTimeAsync(0);
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('parseFiles', () => {
  it('keeps the valid entries in order, trims the names and stops at three', () => {
    expect(
      parseFiles(
        JSON.stringify([
          { name: ' a ', code: '1' },
          { name: 'b', code: '' },
          { name: 'c', code: '3' },
          { name: 'd', code: '4' },
        ]),
      ),
    ).toEqual([
      { name: 'a', code: '1' },
      { name: 'b', code: '' },
      { name: 'c', code: '3' },
    ]);
  });
});

describe('tokens', () => {
  const kinds = (source: string) => tokens(source).map((token) => [token.kind, token.text]);

  it('marks keywords, calls, strings, numbers, comments and punctuation, and keeps the text whole', () => {
    expect(kinds("const x = f(1, 'a');")).toEqual([
      ['k', 'const'],
      ['', ' '],
      ['', 'x'],
      ['', ' '],
      ['p', '='],
      ['', ' '],
      ['f', 'f'],
      ['p', '('],
      ['s', '1'],
      ['p', ','],
      ['', ' '],
      ['s', "'a'"],
      ['p', ');'],
    ]);
    const source = '  // note `x` "y" <b>z</b> 12_000 é';
    expect(
      tokens(source)
        .map((token) => token.text)
        .join(''),
    ).toBe(source);
    expect(kinds('// a "b"')).toEqual([['p', '// a "b"']]);
    expect(kinds('<!-- a -->')).toEqual([['p', '<!-- a -->']]);
    expect(kinds('"open')).toEqual([['s', '"open']]);
    expect(kinds('`t ${x}`')).toEqual([['s', '`t ${x}`']]);
    expect(kinds('f();// note')).toEqual([
      ['f', 'f'],
      ['p', '();'],
      ['p', '// note'],
    ]);
    expect(kinds('<div><!-- x -->')).toEqual([
      ['p', '<'],
      ['', 'div'],
      ['p', '>'],
      ['p', '<!-- x -->'],
    ]);
    expect(
      tokens('a😀')
        .map((token) => token.text)
        .join(''),
    ).toBe('a😀');
  });
});
