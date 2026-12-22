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
import { copyCode, exportCode, defaultTitle } from '@play/exportProject';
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
    'slots' | 'bars' | 'previewHost' | 'hooks' | 'onLocale' | 'locale' | 'showResult' | 'keepFocus'
  >;
  /** The editor. */
  editor: Pick<EditorHandle, 'getCode' | 'setCode' | 'onChange' | 'focus'>;
  /** The run of US1.3. */
  runner: Pick<Runner, 'run' | 'reset' | 'hold' | 'onRun' | 'onReset'>;
  /** The examples. */
  data: ExamplesData;
  /** The version of `ecmact` of the build, which the exported project asks for (X05). */
  version: string;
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
  const { doc, shell, editor, runner, data, version } = options;
  const win = doc.defaultView as Window;
  const draft = createDraft(win);
  /** Puts the focus in the editor; on a narrow screen its pane may be hidden, and then the shell keeps the focus. */
  const focusEditor = (): void => {
    editor.focus();
    shell.keepFocus();
  };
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
  let declineConfirm: (() => void) | undefined;
  let shareBar: Handle | undefined;
  let unreadableBar: Handle | undefined;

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
    // the run hides this button, and a focus on a hidden button falls to the page
    promptButton.blur();
    focusEditor();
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
    // typing must not run code that has not been run by a click (Q10, PG13)
    runner.hold(kind !== undefined);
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
    // the editor may write the text a little differently (a byte order mark, line endings): compare with what it holds
    recoverable = again === undefined ? undefined : editor.getCode();
  };

  /**
   * Opens an example: its code goes in, the menu shows it, and it runs unless the caller says not (X02).
   *
   * @param example - The example.
   * @param run - Whether to run it now.
   */
  const open = (example: Playable, run: boolean): void => {
    current = example;
    unreadableBar?.remove();
    menu.show(example.id);
    setPrompt(undefined);
    const code = exampleCode(example);
    put(code, code);
    if (run) void runner.run();
  };

  /**
   * Removes the question that is open, if any.
   *
   * @param decline - Whether the question counts as answered no, as when another question takes its place.
   */
  const closeConfirm = (decline = false): void => {
    const no = declineConfirm;
    declineConfirm = undefined;
    confirmBar?.remove();
    confirmBar = undefined;
    if (decline) no?.();
  };

  /**
   * Asks whether the code of the editor may be replaced, in a bar that stays until it is answered. The focus goes to
   * the button that keeps the code, so a stray Enter loses nothing.
   *
   * @param kind - `reset` for the Reset button, `replace` for the menu and for a link opened in the open page.
   * @param question - Reads the question.
   * @param yes - What to do on yes.
   * @param no - What to do on no.
   */
  const ask = (
    kind: 'reset' | 'replace',
    question: (m: PlayMessages) => string,
    yes: () => void,
    no: () => void,
  ): void => {
    closeConfirm(true);
    const keep = button(
      (m) => m.keep,
      () => {
        closeConfirm();
        no();
        focusEditor();
      },
    );
    const accept = button(
      (m) => (kind === 'reset' ? m.resetYes : m.replaceYes),
      () => {
        closeConfirm();
        yes();
        focusEditor();
      },
    );
    const handle = addBar(kind, 'alert', question, [accept, keep]);
    handle.bar.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      closeConfirm();
      no();
      focusEditor();
    });
    confirmBar = handle;
    declineConfirm = no;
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
    ask(
      'replace',
      (m) => m.replaceAsk(example.title[shell.locale()]),
      replace,
      () => menu.show(current?.id),
    );
  };

  /** The prompt that was shown when a Reset question was asked, until it is answered. */
  let resetFrom: 'link' | 'draft' | undefined;
  runner.onReset(() => {
    // the frame is already gone (P09); the question is about the code and the draft (PG11)
    // a second Reset counts the first question as a no, and by then the prompt is hidden: keep what the first saw
    const before = resetFrom ?? promptKind;
    resetFrom = before;
    setPrompt(undefined);
    ask(
      'reset',
      (m) => m.resetAsk((current ?? fallback).title[shell.locale()]),
      () => {
        // a run that started while the question was open must not outlive the answer (PG11)
        resetFrom = undefined;
        runner.reset();
        draft.clear();
        dropSource(win);
        menu.missing(undefined);
        open(current ?? fallback, false);
      },
      () => {
        // code that was shown and had not run still waits for a click (Q10, PG13)
        resetFrom = undefined;
        setPrompt(before);
        menu.show(current?.id);
      },
    );
  });

  runner.onRun((code) => {
    clearTimeout(pause);
    setPrompt(undefined);
    // code that an example or a link gives again is not a draft: opening it must not wipe the person's own
    if (code !== recoverable) draft.write(code);
  });

  editor.onChange(() => {
    // the first edit makes the address untrue (S06), and a link that is gone from it cannot be had again
    if (dropSource(win)) recoverable = undefined;
    // what the last Share or export said was about the code that has just changed
    shareBar?.remove();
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

  /** Opens the code as a project on StackBlitz in a new tab (X05); a failure says so and leaves Copy code to the person. */
  const exportNow = (): void => {
    // the project is in English, `lang` of its page included, so its title is too
    const title = current?.title.en ?? defaultTitle;
    if (!exportCode(editor.getCode(), title, version)) say('export', (m) => m.exportFailed);
  };

  /** @returns A new "Open in StackBlitz" button. */
  const exportButton = (): HTMLButtonElement =>
    button(
      (m) => m.exportProject,
      () => exportNow(),
    );

  /** Copies the code of the editor, and says whether the clipboard took it (X06). */
  const copy = async (): Promise<void> => {
    const done = await copyCode(win.navigator.clipboard as Clipboard | undefined, editor.getCode());
    say('copy', (m) => (done ? m.codeCopied : m.codeCopyFailed));
  };

  /** Makes the link of the code, puts it in the address and on the clipboard, or says why not. */
  const share = async (): Promise<void> => {
    let link: string;
    try {
      let code = editor.getCode();
      let value = await encode(code);
      // typing while the code is compressed would leave a link of the older text in the address
      while (editor.getCode() !== code) {
        code = editor.getCode();
        value = await encode(code);
      }
      link = shareLink(win, value);
    } catch {
      say('share-long', (m) => m.shareTooLong, [exportButton()]);
      return;
    }
    if (link.length > maxLinkLength) {
      say('share-long', (m) => m.shareTooLong, [exportButton()]);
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
  shell.slots.export.append(
    exportButton(),
    button(
      (m) => m.copyCode,
      () => void copy(),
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

  /**
   * Shows the bar for an address that cannot be read (S05), in place of the one before.
   *
   * @param opened - Whether the page was already open: its code stays, and the default example is not opened.
   */
  const showUnreadable = (opened: boolean): void => {
    unreadableBar?.remove();
    const unreadable = addBar(
      'unreadable',
      'alert',
      opened ? (m) => m.linkUnreadableOpen : (m) => m.linkUnreadable,
      [
        button(
          (m) => m.dismiss,
          () => unreadable.remove(),
        ),
      ],
    );
    unreadableBar = unreadable;
  };

  /**
   * Shows the code of a link and waits for the click; whatever ran before is stopped, so that no run that was under
   * way compiles the link's code on its own (Q10).
   *
   * @param code - The decoded code.
   */
  const openLink = (code: string): void => {
    runner.reset();
    current = undefined;
    unreadableBar?.remove();
    menu.show(undefined);
    put(code, code);
    setPrompt('link');
  };

  // a link pasted into the address bar of the open page changes only the fragment, and the page does not reload (S02)
  win.addEventListener('hashchange', () => {
    const { code } = readAddress(win);
    if (code === undefined) return;
    void decode(code).then((result) => {
      if (!result.ok) {
        showUnreadable(true);
        return;
      }
      if (editor.getCode() === recoverable) {
        closeConfirm();
        openLink(result.code);
      } else {
        ask(
          'replace',
          (m) => m.replaceLinkAsk,
          () => openLink(result.code),
          // the refused link must not stay in the address, or a reload opens it instead of the draft
          () => {
            if (readAddress(win).code === code) dropSource(win);
          },
        );
      }
    });
  });

  // what opens (S02): #code, then ?example, then the draft, then the default example
  const address = readAddress(win);
  if (address.code !== undefined) {
    const result = await decode(address.code);
    if (result.ok) {
      openLink(result.code);
      return;
    }
    open(fallback, true);
    showUnreadable(false);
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
