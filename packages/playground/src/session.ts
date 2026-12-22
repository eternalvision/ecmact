import { dropSource, readAddress, shareLink, showLink } from '@play/address';
import { createDraft, draftPause } from '@play/draft';
import type { EditorHandle } from '@play/editor';
import {
  exampleCode,
  findExample,
  setupExamples,
  type ExamplesData,
  type ExamplesMenu,
} from '@play/examples';
import { messages, type PlayMessages } from '@play/messages';
import type { Runner } from '@play/run';
import { decode, encode, maxLinkLength } from '@play/share';
import type { Shell } from '@play/shell';
import type { Playable } from '@site/demos/playable';

/** The example that opens when the address names nothing and there is no draft (S02). */
export const defaultExampleId = 'estimate';

/** A bar of the strip and the way to remove it. */
interface Handle {
  /** The bar. */
  bar: HTMLElement;
  /** Takes the bar out of the page. */
  remove: () => void;
}

/** What `setupSession` needs. */
export interface SessionOptions {
  /** The document of the shell. */
  doc: Document;
  /** The shell: the toolbar slots, the strip of bars, the preview, the key hooks and the language. */
  shell: Pick<
    Shell,
    'slots' | 'bars' | 'previewHost' | 'hooks' | 'onLocale' | 'locale' | 'showResult'
  >;
  /** The editor. */
  editor: Pick<EditorHandle, 'getCode' | 'setCode' | 'onChange' | 'focus'>;
  /** The run of US1.3. */
  runner: Pick<Runner, 'run' | 'onRun' | 'onReset'>;
  /** The examples. */
  data: ExamplesData;
}

/**
 * Makes the session of US2.2: what opens (S02), the examples menu and its confirmation, Share (S01, S03), the draft
 * (S06) and the confirmation of Reset (S04, PG11). One module owns them because they all decide what the code in
 * the editor is and whether it may be replaced.
 *
 * - Code that the session put in from a source that can be had again (an example, an unedited link) is
 *   `recoverable`; anything else is the person's, and replacing it asks (D215).
 * - Code from a link or a draft is shown and never run on its own (Q10, PG13); examples run at once.
 * - The draft is written 500 ms after the last key, and before a run of code that is not recoverable.
 *
 * @param options - The document, the shell, the editor, the run and the examples.
 * @returns Resolves when the address has been read and what it names is open.
 */
export const setupSession = async (options: SessionOptions): Promise<void> => {
  const { doc, shell, editor, runner, data } = options;
  const win = doc.defaultView as Window;
  const draft = createDraft(win);
  /** @returns The labels of the language in use. */
  const text = (): PlayMessages => messages[shell.locale()];
  // the registry always has the default example (PG9); `playable.test.ts` of the site holds it there
  const fallback = findExample(data, defaultExampleId) as Playable;

  /** What to write again when the language changes, by the element that shows it; a removed element is forgotten. */
  const relabels = new Map<HTMLElement, () => void>();
  let current: Playable | undefined;
  let recoverable: string | undefined;
  let pause: ReturnType<typeof setTimeout> | undefined;
  let confirmBar: Handle | undefined;
  let shareBar: Handle | undefined;

  /**
   * Writes a label now and again after each change of language, for as long as its element is in the page.
   *
   * @param element - The element.
   * @param write - Writes the label into it.
   */
  const track = (element: HTMLElement, write: () => void): void => {
    relabels.set(element, write);
    write();
  };

  /**
   * Makes a button whose label follows the language.
   *
   * @param label - Reads the label.
   * @param onClick - What a click does.
   * @returns The button.
   */
  const button = (label: (m: PlayMessages) => string, onClick: () => void): HTMLButtonElement => {
    const element = doc.createElement('button');
    element.type = 'button';
    element.addEventListener('click', onClick);
    track(element, () => {
      element.textContent = label(text());
    });
    return element;
  };

  /**
   * Makes a bar of the strip under the toolbar: a text that follows the language, then what it holds.
   *
   * @param kind - What the bar is, for tests and for styling.
   * @param role - `alert` for what needs an answer, `status` for what only tells.
   * @param label - Reads the text.
   * @param parts - The elements after the text.
   * @returns The bar and a function that removes it.
   */
  const addBar = (
    kind: string,
    role: 'alert' | 'status',
    label: (m: PlayMessages) => string,
    parts: HTMLElement[] = [],
  ): Handle => {
    const span = doc.createElement('span');
    span.className = 'text';
    const bar = doc.createElement('div');
    bar.className = 'message';
    bar.dataset.kind = kind;
    bar.setAttribute('role', role);
    bar.append(span, ...parts);
    shell.bars.append(bar);
    // the bars that were taken out are forgotten here; their buttons were made before they sat in the page
    for (const [known] of relabels) if (!known.isConnected) relabels.delete(known);
    track(span, () => {
      span.textContent = label(text());
    });
    return {
      bar,
      /** Takes the bar out of the page. */
      remove: () => {
        bar.remove();
      },
    };
  };

  const menu: ExamplesMenu = setupExamples({
    doc,
    shell,
    data,
    /** @param example - The example chosen. */
    onPick: (example) => {
      pick(example);
    },
  });

  // the prompt of Q10 and PG13: code that is shown and has not run
  const prompt = doc.createElement('div');
  prompt.className = 'link-prompt';
  prompt.hidden = true;
  const promptText = doc.createElement('p');
  const promptButton = doc.createElement('button');
  promptButton.type = 'button';
  prompt.append(promptText, promptButton);
  shell.previewHost.append(prompt);
  let promptKind: 'link' | 'draft' | undefined;
  track(prompt, () => {
    promptText.textContent = promptKind === 'draft' ? text().draftPending : text().linkPending;
    promptButton.textContent = promptKind === 'draft' ? text().run : text().linkRun;
  });
  promptButton.addEventListener('click', () => {
    shell.showResult();
    void runner.run();
  });
  /**
   * Shows or hides the prompt.
   *
   * @param kind - What the code came from, or `undefined` to hide it.
   */
  const setPrompt = (kind: 'link' | 'draft' | undefined): void => {
    promptKind = kind;
    prompt.hidden = kind === undefined;
    relabels.get(prompt)?.();
  };

  /**
   * Puts code in the editor.
   *
   * @param code - The code.
   * @param again - The code if it can be had again from where it came, else `undefined`.
   */
  const put = (code: string, again: string | undefined): void => {
    clearTimeout(pause);
    editor.setCode(code);
    recoverable = again;
  };

  /**
   * Opens an example: its code goes in, the menu shows it, and it runs unless the caller says not (X02).
   *
   * @param example - The example.
   * @param run - Whether to run it now.
   */
  const open = (example: Playable, run: boolean): void => {
    current = example;
    menu.show(example.id);
    setPrompt(undefined);
    const code = exampleCode(example);
    put(code, code);
    if (run) void runner.run();
  };

  /** Removes the question that is open, if any. */
  const closeConfirm = (): void => {
    confirmBar?.remove();
    confirmBar = undefined;
  };

  /**
   * Asks whether the code of the editor may be replaced, in a bar that stays until it is answered. The focus goes to
   * the button that keeps the code, so a stray Enter loses nothing.
   *
   * @param kind - `reset` for the Reset button, `replace` for the menu.
   * @param example - The example that would come in.
   * @param yes - What to do on yes.
   * @param no - What to do on no.
   */
  const ask = (
    kind: 'reset' | 'replace',
    example: Playable,
    yes: () => void,
    no: () => void,
  ): void => {
    closeConfirm();
    const keep = button(
      (m) => m.keep,
      () => {
        closeConfirm();
        no();
      },
    );
    const accept = button(
      (m) => (kind === 'reset' ? m.resetYes : m.replaceYes),
      () => {
        closeConfirm();
        yes();
      },
    );
    const handle = addBar(
      kind,
      'alert',
      (m) => {
        const title = example.title[shell.locale()];
        return kind === 'reset' ? m.resetAsk(title) : m.replaceAsk(title);
      },
      [accept, keep],
    );
    handle.bar.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      closeConfirm();
      no();
    });
    confirmBar = handle;
    keep.focus();
  };

  /**
   * Handles a choice in the menu: the code is replaced at once when it can be had again, and after a question when it
   * is the person's (D213).
   *
   * @param example - The example chosen.
   */
  const pick = (example: Playable): void => {
    /** Replaces the code and runs the example. */
    const replace = (): void => {
      dropSource(win);
      menu.missing(undefined);
      shell.showResult();
      open(example, true);
    };
    if (editor.getCode() === recoverable) {
      closeConfirm();
      replace();
      return;
    }
    ask('replace', example, replace, () => menu.show(current?.id));
  };

  runner.onReset(() => {
    // the frame is already gone (P09); the question is about the code and the draft (PG11)
    setPrompt(undefined);
    ask(
      'reset',
      current ?? fallback,
      () => {
        draft.clear();
        dropSource(win);
        menu.missing(undefined);
        open(current ?? fallback, false);
        editor.focus();
      },
      () => editor.focus(),
    );
  });

  runner.onRun((code) => {
    clearTimeout(pause);
    setPrompt(undefined);
    // code that an example or a link gives again is not a draft: opening it must not wipe the person's own
    if (code !== recoverable) draft.write(code);
  });

  editor.onChange(() => {
    // the first edit makes the address untrue (S06)
    dropSource(win);
    clearTimeout(pause);
    pause = setTimeout(() => draft.write(editor.getCode()), draftPause);
  });

  // Share (S01, S03)
  /**
   * Shows the message of the last Share in place of the one before.
   *
   * @param kind - What it says.
   * @param label - Reads its text.
   * @param parts - The elements after the text.
   */
  const say = (
    kind: string,
    label: (m: PlayMessages) => string,
    parts: HTMLElement[] = [],
  ): void => {
    shareBar?.remove();
    const close = button(
      (m) => m.dismiss,
      () => handle.remove(),
    );
    const handle = addBar(kind, 'status', label, [...parts, close]);
    shareBar = handle;
  };

  /** Makes the link of the code, puts it in the address and on the clipboard, or says why not. */
  const share = async (): Promise<void> => {
    let link: string;
    try {
      link = shareLink(win, await encode(editor.getCode()));
    } catch {
      say('share-long', (m) => m.shareTooLong);
      return;
    }
    if (link.length > maxLinkLength) {
      say('share-long', (m) => m.shareTooLong);
      return;
    }
    showLink(win, link);
    try {
      await win.navigator.clipboard.writeText(link);
      say('share', (m) => m.shareCopied);
    } catch {
      const field = doc.createElement('input');
      field.type = 'text';
      field.readOnly = true;
      field.value = link;
      track(field, () => field.setAttribute('aria-label', text().shareField));
      say('share-field', (m) => m.shareField, [field]);
      field.select();
    }
  };
  shell.slots.share.append(
    button(
      (m) => m.share,
      () => void share(),
    ),
  );
  /** @returns Nothing; the link is made by itself. */
  shell.hooks.share = () => void share();

  shell.onLocale(() => {
    for (const [element, write] of relabels) {
      if (element.isConnected) write();
      else relabels.delete(element);
    }
  });

  // what opens (S02): #code, then ?example, then the draft, then the default example
  const address = readAddress(win);
  if (address.code !== undefined) {
    const result = await decode(address.code);
    if (result.ok) {
      current = undefined;
      menu.show(undefined);
      put(result.code, result.code);
      setPrompt('link');
      return;
    }
    const unreadable = addBar('unreadable', 'alert', (m) => m.linkUnreadable, [
      button(
        (m) => m.dismiss,
        () => unreadable.remove(),
      ),
    ]);
    open(fallback, true);
    return;
  }
  if (address.example !== undefined) {
    const example = findExample(data, address.example);
    if (example) {
      open(example, true);
      return;
    }
    menu.missing(address.example);
  }
  const saved = draft.read();
  if (saved !== undefined) {
    current = undefined;
    menu.show(undefined);
    put(saved, undefined);
    setPrompt('draft');
    return;
  }
  open(fallback, true);
};
