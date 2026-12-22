import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { draftKey, draftPause } from '@play/draft';
import { exampleCode, type ExamplesData } from '@play/examples';
import type { Locale } from '@play/messages';
import { setupSession } from '@play/session';
import sdk from '@stackblitz/sdk';
import { shareLink } from '@play/address';
import { encode, maxLinkLength } from '@play/share';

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

const estimate = exampleCode(data.examples[0]!);
const exposure = exampleCode(data.examples[1]!);
const gels = exampleCode(data.examples[2]!);

/**
 * Opens a session on fakes of the shell, the editor and the run.
 *
 * @param path - The address to open at.
 * @param draft - A draft to start with.
 * @returns The fakes and what a test reads.
 */
const open = async (path = '/', draft?: string) => {
  window.history.replaceState({ n: 1 }, '', path);
  window.localStorage.clear();
  if (draft !== undefined) window.localStorage.setItem(draftKey, draft);
  document.body.innerHTML =
    '<span id="examples"></span><span id="share"></span><span id="export"></span><div id="bars"></div><div id="preview"><p class="empty">none</p></div>';
  const listeners: ((locale: Locale) => void)[] = [];
  let locale: Locale = 'en';
  const shell = {
    slots: {
      examples: document.getElementById('examples') as HTMLElement,
      share: document.getElementById('share') as HTMLElement,
      export: document.getElementById('export') as HTMLElement,
    },
    bars: document.getElementById('bars') as HTMLElement,
    previewHost: document.getElementById('preview') as HTMLElement,
    hooks: { run: () => undefined, share: () => undefined },
    showResult: vi.fn(),
    keepFocus: vi.fn(),
    locale: () => locale,
    onLocale: (listener: (locale: Locale) => void) => {
      listeners.push(listener);
      listener(locale);
    },
  };
  let code = '';
  let changed: () => void = () => undefined;
  const editor = {
    getCode: () => code,
    // Monaco keeps no byte order mark and writes every line ending as one of the two it knows
    setCode: vi.fn((next: string) => {
      code = next.replace(/^\ufeff/, '').replaceAll('\r\n', '\n');
    }),
    focus: vi.fn(),
    onChange: (listener: () => void) => {
      changed = listener;
    },
  };
  const runs: ((code: string) => void)[] = [];
  const resets: (() => void)[] = [];
  const runner = {
    run: vi.fn(() => Promise.resolve()),
    reset: vi.fn(),
    hold: vi.fn(),
    onRun: (listener: (code: string) => void) => {
      runs.push(listener);
    },
    onReset: (listener: () => void) => {
      resets.push(listener);
    },
  };
  await setupSession({
    doc: document,
    shell: shell as never,
    editor,
    runner,
    data,
    version: '3.1.2',
  });
  const select = shell.slots.examples.querySelector('select') as HTMLSelectElement;
  return {
    shell,
    editor,
    runner,
    select,
    /** Types: the editor's code changes and its listener is called. */
    type: (next: string) => {
      code = next;
      changed();
    },
    /** Starts a run the way `run.ts` does: the listeners hear the code of the editor. */
    started: () => {
      for (const listener of runs) listener(code);
    },
    /** Presses the Reset button the way `run.ts` does. */
    pressReset: () => {
      for (const listener of resets) listener();
    },
    code: () => code,
    switchTo: (next: Locale) => {
      locale = next;
      for (const listener of listeners) listener(next);
    },
    bar: (kind: string) => document.querySelector<HTMLElement>(`#bars [data-kind="${kind}"]`),
    prompt: () => document.querySelector<HTMLElement>('.link-prompt') as HTMLElement,
    draft: () => window.localStorage.getItem(draftKey),
  };
};

const pick = (select: HTMLSelectElement, id: string): void => {
  select.value = id;
  select.dispatchEvent(new Event('change'));
};

const click = (root: ParentNode, label: string): void => {
  const found = [...root.querySelectorAll('button')].find((b) => b.textContent === label);
  if (!found) throw new Error(`no button ${label}`);
  found.click();
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(window.navigator, 'clipboard');
});

describe('what opens, in the order of S02 (AC-20, AC-21, AC-23)', () => {
  it('opens the default example, estimate, and runs it, when the address names nothing and there is no draft', async () => {
    const { editor, runner, select, prompt, code } = await open('/?lang=en');

    expect(code()).toBe(estimate);
    expect(editor.setCode).toHaveBeenCalledWith(estimate);
    expect(runner.run).toHaveBeenCalledOnce();
    expect(select.value).toBe('estimate');
    expect(prompt().hidden).toBe(true);
  });

  it('opens ?example= and runs it, and an old id opens the demo that answers for it', async () => {
    const first = await open('/?example=gels');
    expect(first.code()).toBe(gels);
    expect(first.runner.run).toHaveBeenCalledOnce();
    expect(first.select.value).toBe('gels');
    const second = await open('/?example=counter');
    expect(second.code()).toBe(exposure);
  });

  it('opens a draft in place of the default, shows it and does not run it (Q10, PG13)', async () => {
    const { code, runner, select, prompt, shell } = await open('/', 'let mine = 1;');

    expect(code()).toBe('let mine = 1;');
    expect(runner.run).not.toHaveBeenCalled();
    expect(select.value).toBe('');
    expect(prompt().hidden).toBe(false);
    expect(prompt().querySelector('p')?.textContent).toBe(
      'Your draft is open and has not run yet.',
    );
    click(prompt(), 'Run');
    expect(shell.showResult).toHaveBeenCalledOnce();
    expect(runner.run).toHaveBeenCalledOnce();
  });

  it('opens an empty draft as an empty editor, which is what the person left', async () => {
    const { code, runner } = await open('/', '');

    expect(code()).toBe('');
    expect(runner.run).not.toHaveBeenCalled();
  });

  it('prefers ?example= to the draft, and tells an unknown one before it falls to the draft or the default', async () => {
    const named = await open('/?example=gels', 'let mine = 1;');
    expect(named.code()).toBe(gels);

    const unknown = await open('/?example=nope', 'let mine = 1;');
    expect(unknown.code()).toBe('let mine = 1;');
    expect(document.querySelector('.notice')?.textContent).toBe('There is no example nope');
    expect(unknown.runner.run).not.toHaveBeenCalled();

    const none = await open('/?example=nope');
    expect(none.code()).toBe(estimate);
    expect(none.runner.run).toHaveBeenCalledOnce();
    // the notice stays while the default example opens in its place
    expect(document.querySelector('.notice')?.textContent).toBe('There is no example nope');
  });

  it('opens the code of a link, shows it and waits for the click (Q10, AC-20)', async () => {
    const value = await encode('console.log("from a link");');
    const { code, runner, select, prompt, shell, started } = await open(
      `/?example=gels#code=${value}`,
      'let mine = 1;',
    );

    expect(code()).toBe('console.log("from a link");');
    expect(runner.run).not.toHaveBeenCalled();
    expect(select.value).toBe('');
    expect(prompt().hidden).toBe(false);
    expect(prompt().querySelector('p')?.textContent).toBe(
      'This code came from a link and has not run. Read it, then run it.',
    );
    expect(shell.showResult).not.toHaveBeenCalled();
    click(prompt(), 'Run the code of this link');
    expect(shell.showResult).toHaveBeenCalledOnce();
    expect(runner.run).toHaveBeenCalledOnce();
    // a run, however it started, takes the prompt away
    started();
    expect(prompt().hidden).toBe(true);
  });

  it('shows the prompt in the language in use', async () => {
    const value = await encode('x');
    const { prompt, switchTo } = await open(`/#code=${value}`);

    switchTo('ru');

    expect(prompt().querySelector('button')?.textContent).toBe('Запустить код этой ссылки');
  });

  it.each([
    ['an unknown version', '#code=v2.abc'],
    ['characters outside base64url', '#code=v1.@@@'],
    ['an empty value', '#code='],
  ])(
    'opens the default example with a bar for %s, and leaves the address as it was (S05, AC-21)',
    async (_name, hash) => {
      const { code, runner, bar, switchTo } = await open(`/${hash}`, 'let mine = 1;');

      expect(code()).toBe(estimate);
      expect(runner.run).toHaveBeenCalledOnce();
      expect(window.location.hash).toBe(hash);
      expect(bar('unreadable')?.getAttribute('role')).toBe('alert');
      expect(bar('unreadable')?.textContent).toContain('This link could not be read.');
      switchTo('ru');
      expect(bar('unreadable')?.textContent).toContain('Эту ссылку не удалось прочитать.');
      click(bar('unreadable') as HTMLElement, 'Закрыть');
      expect(bar('unreadable')).toBeNull();
    },
  );

  it('opens the default example for a link that is cut in half', async () => {
    const whole = await encode('const item = { name: "ECMact" };\n'.repeat(60));
    const { code, bar } = await open(`/#code=${whole.slice(0, whole.length / 2)}`);

    expect(code()).toBe(estimate);
    expect(bar('unreadable')).not.toBeNull();
  });
});

describe('the language switch', () => {
  it('writes the bars that are still there and forgets the ones that were removed', async () => {
    const { bar, switchTo, select, type } = await open('/#code=v2.abc');
    type('my own code');
    select.value = 'exposure';
    select.dispatchEvent(new Event('change'));
    expect(bar('replace')).not.toBeNull();
    click(bar('unreadable') as HTMLElement, 'Close');

    switchTo('ru');

    expect(bar('unreadable')).toBeNull();
    expect(bar('replace')?.textContent).toContain('Заменить ваш код');
  });
});

describe('the draft and the address (S06, AC-23)', () => {
  it('drops #code and ?example at the first edit and writes the draft 500 ms after the last key', async () => {
    const { type, draft } = await open('/?lang=en&example=gels');

    type('let a;');
    expect(window.location.search).toBe('?lang=en');
    vi.advanceTimersByTime(draftPause - 1);
    type('let a; let b;');
    vi.advanceTimersByTime(draftPause - 1);
    expect(draft()).toBeNull();
    vi.advanceTimersByTime(1);
    expect(draft()).toBe('let a; let b;');
  });

  it('writes the draft before a run of code the person made, and not before a run of an example', async () => {
    const { type, started, draft } = await open('/?example=gels', 'let mine = 1;');

    // the run of the example itself must not wipe the draft the person had
    started();
    expect(draft()).toBe('let mine = 1;');
    type('loop();');
    started();
    expect(draft()).toBe('loop();');
    // a pending pause does not write a second time, over a newer value
    vi.advanceTimersByTime(draftPause * 2);
    expect(draft()).toBe('loop();');
  });

  it('does not run code on typing: the shell has no run hook for a draft or a link', async () => {
    const { type, runner } = await open('/', 'let mine = 1;');

    type('let mine = 2;');
    vi.advanceTimersByTime(draftPause * 3);

    expect(runner.run).not.toHaveBeenCalled();
  });
});

describe('choosing an example (D213)', () => {
  it('replaces the code of an untouched example at once, shows Result, drops the address and runs it', async () => {
    const { select, code, runner, shell } = await open('/?lang=en&example=gels');
    runner.run.mockClear();

    pick(select, 'exposure');

    expect(code()).toBe(exposure);
    expect(window.location.search).toBe('?lang=en');
    expect(shell.showResult).toHaveBeenCalledOnce();
    expect(runner.run).toHaveBeenCalledOnce();
    expect(select.value).toBe('exposure');
    expect(document.querySelector('#bars [data-kind="replace"]')).toBeNull();
  });

  it('clears the notice of an unknown ?example= once an example is chosen', async () => {
    const { select } = await open('/?example=nope');
    expect((document.querySelector('.notice') as HTMLElement).hidden).toBe(false);

    pick(select, 'gels');

    expect((document.querySelector('.notice') as HTMLElement).hidden).toBe(true);
  });

  it('asks before it replaces code the person changed, and replaces on yes', async () => {
    const { select, code, type, runner, bar, shell } = await open('/?example=gels');
    runner.run.mockClear();
    type('my own code');

    pick(select, 'exposure');

    expect(code()).toBe('my own code');
    expect(runner.run).not.toHaveBeenCalled();
    expect(bar('replace')?.getAttribute('role')).toBe('alert');
    expect(bar('replace')?.textContent).toContain('Replace your code with the example "Exposure"?');
    expect(document.activeElement).toBe(
      [...(bar('replace') as HTMLElement).querySelectorAll('button')].find(
        (b) => b.textContent === 'Keep my code',
      ),
    );
    click(bar('replace') as HTMLElement, 'Replace');

    expect(code()).toBe(exposure);
    expect(runner.run).toHaveBeenCalledOnce();
    expect(shell.showResult).toHaveBeenCalledOnce();
    expect(bar('replace')).toBeNull();
  });

  it('keeps the code on no, and shows the example that is still open in the menu', async () => {
    const { select, code, type, runner, bar } = await open('/?example=gels');
    runner.run.mockClear();
    type('my own code');

    pick(select, 'exposure');
    expect(select.value).toBe('exposure');
    click(bar('replace') as HTMLElement, 'Keep my code');

    expect(code()).toBe('my own code');
    expect(runner.run).not.toHaveBeenCalled();
    expect(select.value).toBe('gels');
    expect(bar('replace')).toBeNull();
  });

  it('takes Escape as no, and ignores the other keys', async () => {
    const { select, code, type, bar } = await open('/?example=gels');
    type('my own code');
    pick(select, 'exposure');

    (bar('replace') as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'a', bubbles: true }),
    );
    expect(bar('replace')).not.toBeNull();
    (bar('replace') as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );

    expect(bar('replace')).toBeNull();
    expect(code()).toBe('my own code');
    expect(select.value).toBe('gels');
  });

  it('asks again for the next choice instead of stacking two questions, and answers in the language in use', async () => {
    const { select, type, switchTo } = await open('/?example=gels');
    type('my own code');

    pick(select, 'exposure');
    pick(select, 'estimate');

    const bars = document.querySelectorAll('#bars [data-kind="replace"]');
    expect(bars).toHaveLength(1);
    expect(bars[0]?.textContent).toContain('"Estimate"');
    switchTo('ru');
    expect(bars[0]?.textContent).toContain('Заменить ваш код примером «Оценка»?');
    expect(bars[0]?.textContent).toContain('Оставить мой код');
  });

  it('treats a link that was not edited as code it can have again, and a draft as the person own', async () => {
    const value = await encode('from a link');
    const link = await open(`/#code=${value}`);
    pick(link.select, 'gels');
    expect(link.code()).toBe(gels);

    const draft = await open('/', 'let mine = 1;');
    pick(draft.select, 'gels');
    expect(draft.code()).toBe('let mine = 1;');
    expect(draft.bar('replace')).not.toBeNull();
  });

  it('drops a question that is open when an untouched example is chosen', async () => {
    const { select, type, bar, code } = await open('/?lang=en');
    pick(select, 'gels');
    type('my own code');
    pick(select, 'exposure');
    expect(bar('replace')).not.toBeNull();
    // the person undoes back to the example, and an example that no address dropped can be had again
    type(gels);

    pick(select, 'estimate');

    expect(bar('replace')).toBeNull();
    expect(code()).toBe(estimate);
  });

  it('asks even after an undo when the address that named the example is gone', async () => {
    const { select, type, bar } = await open('/?example=gels');
    type('x');
    type(gels);

    pick(select, 'exposure');

    expect(bar('replace')).not.toBeNull();
  });

  it('puts the menu back on the open example when a second question takes the first one’s place', async () => {
    const { select, type, pressReset } = await open('/');
    pick(select, 'gels');
    type('my own code');
    pick(select, 'exposure');
    expect(select.value).toBe('exposure');

    pressReset();

    expect(select.value).toBe('gels');
  });
});

describe('Reset asks (S04, PG11, AC-23)', () => {
  it('asks, and on yes puts the current example back, clears the draft and the address, and does not run', async () => {
    const { pressReset, bar, code, runner, editor, type, draft, select, prompt } =
      await open('/?lang=en&example=gels');
    type('my own code');
    vi.advanceTimersByTime(draftPause);
    expect(draft()).toBe('my own code');
    runner.run.mockClear();

    pressReset();

    expect(bar('reset')?.textContent).toContain(
      'Reset the code to the example "Gels" and clear the draft?',
    );
    expect(draft()).toBe('my own code');
    expect(code()).toBe('my own code');
    click(bar('reset') as HTMLElement, 'Reset');

    expect(code()).toBe(gels);
    expect(draft()).toBeNull();
    expect(window.location.search).toBe('?lang=en');
    expect(runner.run).not.toHaveBeenCalled();
    expect(select.value).toBe('gels');
    expect(prompt().hidden).toBe(true);
    expect(editor.focus).toHaveBeenCalled();
    expect(bar('reset')).toBeNull();
    // a pause that was pending when Reset came must not write the old text back
    vi.advanceTimersByTime(draftPause * 2);
    expect(draft()).toBeNull();
  });

  it('keeps the code and the draft on no', async () => {
    const { pressReset, bar, code, type, draft, editor } = await open('/?example=gels');
    type('my own code');
    vi.advanceTimersByTime(draftPause);

    pressReset();
    click(bar('reset') as HTMLElement, 'Keep my code');

    expect(code()).toBe('my own code');
    expect(draft()).toBe('my own code');
    expect(editor.focus).toHaveBeenCalled();
    expect(bar('reset')).toBeNull();
  });

  it('goes back to the default example when the code came from a link or a draft', async () => {
    const value = await encode('from a link');
    const link = await open(`/#code=${value}`);
    link.pressReset();
    expect(link.prompt().hidden).toBe(true);
    expect(link.bar('reset')?.textContent).toContain('"Estimate"');
    click(link.bar('reset') as HTMLElement, 'Reset');
    expect(link.code()).toBe(estimate);
    expect(link.select.value).toBe('estimate');

    const draft = await open('/', 'let mine = 1;');
    draft.pressReset();
    click(draft.bar('reset') as HTMLElement, 'Reset');
    expect(draft.code()).toBe(estimate);
    expect(draft.draft()).toBeNull();
  });

  it('asks in Russian after a switch, and puts back the example that was chosen from the menu', async () => {
    const { select, pressReset, bar, switchTo, code } = await open('/');
    pick(select, 'exposure');

    pressReset();
    switchTo('ru');

    expect(bar('reset')?.textContent).toContain(
      'Вернуть код к примеру «Экспозиция» и стереть черновик?',
    );
    click(bar('reset') as HTMLElement, 'Сбросить');
    expect(code()).toBe(exposure);
  });

  it('replaces one question with the next', async () => {
    const { pressReset } = await open('/');

    pressReset();
    pressReset();

    expect(document.querySelectorAll('#bars [data-kind="reset"]')).toHaveLength(1);
  });
});

describe('Share (S01, S03, AC-20, AC-22)', () => {
  /** @returns The clipboard of the test and its calls. */
  const clipboard = (writeText: (text: string) => Promise<void>) => {
    Object.defineProperty(window.navigator, 'clipboard', {
      value: { writeText: vi.fn(writeText) },
      configurable: true,
    });
    return window.navigator.clipboard.writeText as ReturnType<typeof vi.fn>;
  };
  it('puts the link in the address with replaceState, copies it, and says so', async () => {
    const writeText = clipboard(() => Promise.resolve());
    const { type, bar, shell } = await open('/?lang=en&example=gels');
    type('console.log(1);');
    const before = window.history.length;

    shell.hooks.share();
    await vi.waitFor(() => expect(bar('share')).not.toBeNull());

    expect(window.location.search).toBe('?lang=en');
    expect(window.location.hash).toMatch(/^#code=v1\./);
    expect(window.history.length).toBe(before);
    expect(writeText).toHaveBeenCalledExactlyOnceWith(window.location.href);
    expect(bar('share')?.textContent).toContain(
      'The link is in the address bar and on the clipboard.',
    );
    expect(bar('share')?.getAttribute('role')).toBe('status');
  });

  it('is the button of the toolbar too, and says it in Russian after a switch', async () => {
    clipboard(() => Promise.resolve());
    const { bar, shell, switchTo } = await open('/');
    const button = shell.slots.share.querySelector('button') as HTMLButtonElement;

    expect(button.textContent).toBe('Share');
    button.click();
    await vi.waitFor(() => expect(bar('share')).not.toBeNull());
    switchTo('ru');
    expect(button.textContent).toBe('Поделиться');
    expect(bar('share')?.textContent).toContain('Ссылка в адресной строке и в буфере обмена.');
  });

  it('shows the link in a field to copy by hand when the clipboard refuses', async () => {
    clipboard(() => Promise.reject(new DOMException('no', 'NotAllowedError')));
    const { bar, shell, type, switchTo } = await open('/');
    type('console.log(2);');

    shell.hooks.share();
    await vi.waitFor(() => expect(bar('share-field')).not.toBeNull());

    const field = bar('share-field')?.querySelector('input') as HTMLInputElement;
    expect(field.value).toBe(window.location.href);
    expect(field.readOnly).toBe(true);
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, field.value.length]);
    expect(field.getAttribute('aria-label')).toBe(
      'The clipboard refused. Copy the link from here:',
    );
    expect(bar('share')).toBeNull();
    switchTo('ru');
    expect(field.getAttribute('aria-label')).toBe(
      'Буфер обмена отказал. Скопируйте ссылку отсюда:',
    );
  });

  it('shows the field when the browser has no clipboard at all', async () => {
    const { bar, shell } = await open('/');
    Object.defineProperty(window.navigator, 'clipboard', { value: undefined, configurable: true });

    shell.hooks.share();
    await vi.waitFor(() => expect(bar('share-field')).not.toBeNull());
  });

  it('keeps one message: a second share replaces the first, and Close removes it', async () => {
    const writeText = clipboard(() => Promise.resolve());
    const { bar, shell } = await open('/');

    shell.hooks.share();
    await vi.waitFor(() => expect(bar('share')).not.toBeNull());
    shell.hooks.share();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
    await vi.waitFor(() => expect(bar('share')).not.toBeNull());
    expect(document.querySelectorAll('#bars [data-kind="share"]')).toHaveLength(1);
    click(bar('share') as HTMLElement, 'Close');

    expect(bar('share')).toBeNull();
  });

  /**
   * Makes code of noise that does not compress, so that its link is about as long as the code.
   *
   * @param length - The length of the code.
   * @returns The code.
   */
  const noise = (length: number): string => {
    let out = '';
    let seed = 7;
    while (out.length < length) {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      out += seed.toString(36);
    }
    return out.slice(0, length);
  };
  /**
   * Finds the longest noise whose link in this test page is still short enough.
   *
   * @returns The length of that code and the length of its link.
   */
  const longest = async (): Promise<{ size: number; link: number }> => {
    let low = 4000;
    let high = 12_000;
    while (high - low > 1) {
      const middle = Math.floor((low + high) / 2);
      const link = shareLink(window, await encode(noise(middle)));
      if (link.length <= maxLinkLength) low = middle;
      else high = middle;
    }
    return { size: low, link: shareLink(window, await encode(noise(low))).length };
  };

  it('refuses code whose link is longer than maxLinkLength, and says to export it (S03)', async () => {
    const writeText = clipboard(() => Promise.resolve());
    window.history.replaceState(null, '', '/?lang=en');
    const { size } = await longest();
    const { bar, shell, type } = await open('/?lang=en');
    type(noise(size + 1));
    const addressBefore = window.location.href;

    shell.hooks.share();
    await vi.waitFor(() => expect(bar('share-long')).not.toBeNull());

    expect(bar('share-long')?.textContent).toContain('The code is too long for a link.');
    expect(window.location.href).toBe(addressBefore);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('accepts a link of exactly the longest length the cap allows', async () => {
    clipboard(() => Promise.resolve());
    window.history.replaceState(null, '', '/?lang=en');
    const { size, link } = await longest();
    const { bar, shell, type } = await open('/?lang=en');
    type(noise(size));

    shell.hooks.share();
    await vi.waitFor(() => expect(bar('share')).not.toBeNull());

    expect(window.location.href.length).toBe(link);
    expect(link).toBeLessThanOrEqual(maxLinkLength);
    expect(link).toBeGreaterThan(maxLinkLength - 40);
  });

  it('refuses code over 1 MiB, which compresses small and which no reader could open (H09)', async () => {
    const { bar, shell, type } = await open('/');
    type('a'.repeat(1_048_577));

    shell.hooks.share();
    await vi.waitFor(() => expect(bar('share-long')).not.toBeNull());
    expect(window.location.hash).toBe('');
  });
});

describe('what the review found (Q10, PG11, D174)', () => {
  it('holds typing while code that has not been run is shown, and lets go at the first run', async () => {
    const value = await encode('hostile()');
    const { runner, started } = await open(`/#code=${value}`);
    expect(runner.hold).toHaveBeenLastCalledWith(true);

    started();

    expect(runner.hold).toHaveBeenLastCalledWith(false);
    const draft = await open('/', 'let mine = 1;');
    expect(draft.runner.hold).toHaveBeenLastCalledWith(true);
  });

  it('keeps the click-to-run prompt and the hold when Reset is answered with no (Q10, PG13)', async () => {
    const value = await encode('hostile()');
    const link = await open(`/#code=${value}`);
    link.pressReset();
    expect(link.prompt().hidden).toBe(true);
    click(link.bar('reset') as HTMLElement, 'Keep my code');
    expect(link.prompt().hidden).toBe(false);
    expect(link.runner.hold).toHaveBeenLastCalledWith(true);

    const draft = await open('/', 'let mine = 1;');
    draft.pressReset();
    click(draft.bar('reset') as HTMLElement, 'Keep my code');
    expect(draft.prompt().hidden).toBe(false);
    expect(draft.runner.hold).toHaveBeenLastCalledWith(true);
  });

  it('keeps the prompt when Reset is pressed twice and then answered with no', async () => {
    const value = await encode('hostile()');
    const link = await open(`/#code=${value}`);
    link.pressReset();
    link.pressReset();
    click(link.bar('reset') as HTMLElement, 'Keep my code');

    expect(link.prompt().hidden).toBe(false);
    expect(link.runner.hold).toHaveBeenLastCalledWith(true);
  });

  it('stops a run that was under way before it shows the code of a link', async () => {
    const value = await encode('hostile()');
    const { runner } = await open(`/#code=${value}`);

    expect(runner.reset).toHaveBeenCalled();
  });

  it('still knows an unedited link after the editor wrote it differently (a BOM, CRLF), so the draft is not wiped', async () => {
    const value = await encode('\ufeffa\r\nb');
    const { started, draft, code } = await open(`/#code=${value}`, 'MY DRAFT');

    expect(code()).toBe('a\nb');
    started();

    expect(draft()).toBe('MY DRAFT');
  });

  it('opens a link pasted into the open page when the code can be had again, and does not run it', async () => {
    const { code, runner, select, prompt } = await open('/');
    runner.run.mockClear();
    window.history.replaceState(null, '', `/#code=${await encode('from the bar')}`);

    window.dispatchEvent(new HashChangeEvent('hashchange'));

    await vi.waitFor(() => expect(code()).toBe('from the bar'));
    expect(runner.run).not.toHaveBeenCalled();
    expect(select.value).toBe('');
    expect(prompt().hidden).toBe(false);
  });

  it('asks before a pasted link replaces the person’s code, and keeps the code on no', async () => {
    const { code, type, bar } = await open('/');
    type('my own code');
    window.history.replaceState(null, '', `/#code=${await encode('from the bar')}`);

    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await vi.waitFor(() => expect(bar('replace')).not.toBeNull());
    expect(code()).toBe('my own code');
    expect(bar('replace')?.textContent).toContain('Replace your code with the code of this link?');
    click(bar('replace') as HTMLElement, 'Keep my code');
    expect(code()).toBe('my own code');
    // the refused link leaves the address, so a reload does not open it instead of the draft
    expect(window.location.hash).toBe('');

    window.history.replaceState(null, '', `/#code=${await encode('from the bar')}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await vi.waitFor(() => expect(bar('replace')).not.toBeNull());
    click(bar('replace') as HTMLElement, 'Replace');
    expect(code()).toBe('from the bar');
  });

  it('leaves an address alone that is no longer the refused link', async () => {
    const { type, bar } = await open('/');
    type('my own code');
    window.history.replaceState(null, '', `/#code=${await encode('from the bar')}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await vi.waitFor(() => expect(bar('replace')).not.toBeNull());

    window.history.replaceState(null, '', '/#code=other');
    click(bar('replace') as HTMLElement, 'Keep my code');

    expect(window.location.hash).toBe('#code=other');
  });

  it('tells a pasted link that cannot be read, and ignores a change of the fragment that is no link', async () => {
    const { code, bar } = await open('/');
    window.history.replaceState(null, '', '/#other');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    window.history.replaceState(null, '', '/#code=v2.x');
    window.dispatchEvent(new HashChangeEvent('hashchange'));

    await vi.waitFor(() => expect(bar('unreadable')).not.toBeNull());
    expect(code()).toBe(estimate);
  });

  it('says that the code stays when a pasted link cannot be read, and not that the default example opened', async () => {
    const { code, bar, switchTo } = await open('/?example=gels');
    window.history.replaceState(null, '', '/?example=gels#code=v2.x');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await vi.waitFor(() => expect(bar('unreadable')).not.toBeNull());

    expect(bar('unreadable')?.textContent).toContain('The code in the editor is unchanged.');
    expect(bar('unreadable')?.textContent).not.toContain('default example');
    expect(code()).toBe(gels);
    switchTo('ru');
    expect(bar('unreadable')?.textContent).toContain('Код в редакторе не изменился.');

    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await vi.waitFor(() =>
      expect(document.querySelectorAll('[data-kind="unreadable"]')).toHaveLength(1),
    );
  });

  it('takes the bar of an unreadable link away when a good link or an example opens', async () => {
    const { bar, select } = await open('/');
    window.history.replaceState(null, '', '/#code=v2.x');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await vi.waitFor(() => expect(bar('unreadable')).not.toBeNull());

    window.history.replaceState(null, '', `/#code=${await encode('good')}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await vi.waitFor(() => expect(bar('unreadable')).toBeNull());

    window.history.replaceState(null, '', '/#code=v2.x');
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await vi.waitFor(() => expect(bar('unreadable')).not.toBeNull());
    pick(select, 'gels');
    expect(bar('unreadable')).toBeNull();
  });

  it('keeps the message of the start for a link that cannot be read when the page opens', async () => {
    const { bar } = await open('/#code=v2.x');

    expect(bar('unreadable')?.textContent).toContain('The default example is open instead.');
  });

  it('ends a run that started while Reset was being asked, when the answer is yes', async () => {
    const { pressReset, bar, runner } = await open('/');
    pressReset();
    runner.reset.mockClear();

    click(bar('reset') as HTMLElement, 'Reset');

    expect(runner.reset).toHaveBeenCalledOnce();
  });

  it('does not write a pending draft over the example Reset put back', async () => {
    const { type, pressReset, bar, draft } = await open('/');
    type('my own code');
    pressReset();
    click(bar('reset') as HTMLElement, 'Reset');
    vi.advanceTimersByTime(draftPause * 2);

    expect(draft()).toBeNull();
  });

  it('drops #code and ?example when Reset puts an example back, even if nothing was typed', async () => {
    const named = await open('/?lang=en&example=gels');
    named.pressReset();
    click(named.bar('reset') as HTMLElement, 'Reset');
    expect(window.location.search).toBe('?lang=en');

    const value = await encode('x');
    const linked = await open(`/#code=${value}`);
    linked.pressReset();
    click(linked.bar('reset') as HTMLElement, 'Reset');
    expect(window.location.hash).toBe('');
  });

  it('writes the draft of a run that follows an undo, because the address that named the link is gone', async () => {
    const value = await encode('link()');
    const { type, started, draft } = await open(`/#code=${value}`, 'older');

    type('link()x');
    type('link()');
    started();

    expect(draft()).toBe('link()');
  });

  it('shares the code that is in the editor when the typing went on while it was compressed', async () => {
    Object.defineProperty(window.navigator, 'clipboard', {
      value: { writeText: vi.fn(() => Promise.resolve()) },
      configurable: true,
    });
    const { shell, type, bar } = await open('/');
    type('one');

    shell.hooks.share();
    type('two');
    await vi.waitFor(() => expect(bar('share')).not.toBeNull());

    const value = window.location.hash.slice('#code='.length);
    const { decode } = await import('@play/share');
    expect(await decode(value)).toEqual({ ok: true, code: 'two' });
  });

  it('takes the message of a share away once the edit makes the address untrue', async () => {
    Object.defineProperty(window.navigator, 'clipboard', {
      value: { writeText: vi.fn(() => Promise.resolve()) },
      configurable: true,
    });
    const { shell, type, bar } = await open('/');
    type('one');
    shell.hooks.share();
    await vi.waitFor(() => expect(bar('share')).not.toBeNull());

    type('two');

    expect(bar('share')).toBeNull();
  });

  it('puts the focus back in the editor after an answer and after the prompt', async () => {
    const { select, type, bar, editor, prompt } = await open('/');
    type('mine');
    pick(select, 'gels');
    click(bar('replace') as HTMLElement, 'Keep my code');
    expect(editor.focus).toHaveBeenCalledTimes(1);
    pick(select, 'gels');
    click(bar('replace') as HTMLElement, 'Replace');
    expect(editor.focus).toHaveBeenCalledTimes(2);

    const draft = await open('/', 'let a;');
    click(draft.prompt(), 'Run');
    expect(draft.editor.focus).toHaveBeenCalledOnce();
    // the editor may be in a pane that is hidden: the shell keeps the focus where it can be seen
    expect(draft.shell.keepFocus).toHaveBeenCalledOnce();
    // the prompt button gives its focus up before the run hides it
    expect(document.activeElement).not.toBe(draft.prompt().querySelector('button'));
    void prompt;
  });
});

describe('Open in StackBlitz and Copy code (X05, X06, AC-22, AC-27, AC-29)', () => {
  const clipboard = (writeText: (text: string) => Promise<void>) => {
    Object.defineProperty(window.navigator, 'clipboard', {
      value: { writeText: vi.fn(writeText) },
      configurable: true,
    });
    return window.navigator.clipboard.writeText as ReturnType<typeof vi.fn>;
  };
  it('opens the project of the open example, in a new window, with the version of the build', async () => {
    const spy = vi.spyOn(sdk, 'openProject').mockImplementation(() => undefined);
    const { shell, type } = await open('/?lang=en&example=gels');
    type('let mine = 1;');

    click(shell.slots.export, 'Open in StackBlitz');

    expect(spy).toHaveBeenCalledTimes(1);
    const [project, options] = spy.mock.calls[0] as [
      { title: string; template: string; files: Record<string, string> },
      unknown,
    ];
    expect(project.title).toBe('Gels');
    expect(project.template).toBe('node');
    expect(project.files['src/main.ts']).toBe('let mine = 1;');
    expect(project.files['package.json']).toContain('"ecmact": "^3.1.2"');
    expect(options).toEqual({ newWindow: true });
  });

  it('names the project "ECMact playground" when code came from a link', async () => {
    const spy = vi.spyOn(sdk, 'openProject').mockImplementation(() => undefined);
    const { shell } = await open(`/#code=${await encode('from()')}`);

    click(shell.slots.export, 'Open in StackBlitz');

    expect((spy.mock.calls[0]?.[0] as { title: string }).title).toBe('ECMact playground');
  });

  it('keeps the title of the project in English on the Russian page', async () => {
    const spy = vi.spyOn(sdk, 'openProject').mockImplementation(() => undefined);
    const { shell, switchTo } = await open('/?example=gels');
    switchTo('ru');

    click(shell.slots.export, 'Открыть в StackBlitz');

    expect((spy.mock.calls[0]?.[0] as { title: string }).title).toBe('Gels');
  });

  it('takes the message of a copy or an export away when the code changes', async () => {
    clipboard(() => Promise.resolve());
    const { shell, bar, type } = await open('/');
    click(shell.slots.export, 'Copy code');
    await vi.waitFor(() => expect(bar('copy')).not.toBeNull());

    type('changed();');

    expect(bar('copy')).toBeNull();
  });

  it('follows the language of the page', async () => {
    const { shell, switchTo } = await open('/');
    switchTo('ru');
    expect([...shell.slots.export.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
      'Открыть в StackBlitz',
      'Копировать код',
    ]);
  });

  it('says so when the SDK throws, and does not throw itself (AC-29)', async () => {
    vi.spyOn(sdk, 'openProject').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { shell, bar } = await open('/');

    click(shell.slots.export, 'Open in StackBlitz');

    expect(bar('export')?.textContent).toContain('The export could not start.');
  });

  it('copies the code, and says so', async () => {
    const writeText = clipboard(() => Promise.resolve());
    const { shell, bar, type } = await open('/');
    type('let copied = 1;');

    click(shell.slots.export, 'Copy code');

    await vi.waitFor(() => expect(bar('copy')).not.toBeNull());
    expect(writeText).toHaveBeenCalledWith('let copied = 1;');
    expect(bar('copy')?.textContent).toContain('The code is on the clipboard.');
  });

  it('says so when the clipboard refuses', async () => {
    clipboard(() => Promise.reject(new Error('no')));
    const { shell, bar } = await open('/');

    click(shell.slots.export, 'Copy code');

    await vi.waitFor(() => expect(bar('copy')).not.toBeNull());
    expect(bar('copy')?.textContent).toContain('The clipboard refused.');
  });

  it('puts Open in StackBlitz into the bar of a link that is too long, and it exports', async () => {
    const spy = vi.spyOn(sdk, 'openProject').mockImplementation(() => undefined);
    const { bar, shell, type } = await open('/');
    type('a'.repeat(1_048_577));

    shell.hooks.share();
    await vi.waitFor(() => expect(bar('share-long')).not.toBeNull());
    click(bar('share-long') as HTMLElement, 'Open in StackBlitz');

    expect(spy).toHaveBeenCalledTimes(1);
  });
});
