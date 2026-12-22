import { messages, pickLocale, type Locale, type PlayMessages } from '@play/messages';

/** What the shell needs to know about its page and build. */
export interface ShellEnvironment {
  /** The document of the shell. */
  doc: Document;
  /** The version of `ecmact` of the build (Q4). */
  version: string;
  /** The short commit of the build (Q4). */
  commit: string;
  /** The address of the documentation. */
  docsUrl: string;
}

/** The places of the toolbar that the stories fill (PG11); each is an empty element until its story. */
export interface Slots {
  /** The examples menu (US2.1). */
  examples: HTMLElement;
  /** Run and the "Run as I type" switch (US1.3). */
  run: HTMLElement;
  /** Reset (US1.3, US2.2). */
  reset: HTMLElement;
  /** Share (US2.2). */
  share: HTMLElement;
  /** Open in StackBlitz and Copy code (US2.3). */
  export: HTMLElement;
}

/** What a later story plugs into the keys (E05). */
export interface Hooks {
  /** `Ctrl/⌘ + Enter`; `run.ts` runs the code here. */
  run: () => void;
  /** `Ctrl/⌘ + S`; US2.2 writes the share link here. */
  share: () => void;
}

/** The kinds of message bar (AC-10, E06). */
export type BarKind = 'types' | 'worker' | 'runtime';

/** The shell that `mountShell` builds. */
export interface Shell {
  /** The slots of the toolbar. */
  slots: Slots;
  /** The element that holds the editor. */
  editorHost: HTMLElement;
  /** The element that holds the preview frame (US1.3 puts it in, and sends `run` only on its first `ready`, D199). */
  previewHost: HTMLElement;
  /** The element that holds the console (US1.3). */
  consoleHost: HTMLElement;
  /** The keys' hooks; assign a member to take a key. */
  hooks: Hooks;
  /** Shows the number of errors of the editor in the status bar (E03). */
  setErrors: (count: number) => void;
  /** Calls a function with the language now and after each switch, for labels that a story writes itself. */
  onLocale: (listener: (locale: Locale) => void) => void;
  /** The always-visible strip of messages under the toolbar; a story may add its own message to it. */
  bars: HTMLElement;
  /** Shows the Result tab of the narrow layout, where a run shows (it changes nothing on a wide screen). */
  showResult: () => void;
  /** Shows a message bar. */
  showBar: (kind: BarKind) => void;
  /** Takes a message bar away when its cause is gone; returns whether it was there. */
  hideBar: (kind: BarKind) => boolean;
  /** Gives the focus to the Result tab when it fell to the page because the editor sits in a hidden pane. */
  keepFocus: () => void;
  /** The language in use. */
  locale: () => Locale;
}

/**
 * Makes an element.
 *
 * @param doc - The document.
 * @param tag - The tag.
 * @param attributes - The attributes to set.
 * @param children - The children.
 * @returns The element.
 */
const make = <K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  attributes: Record<string, string> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const element = doc.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  element.append(...children);
  return element;
};

/**
 * Builds the layout of W1 and W2 into the body (US1.2): the toolbar with its slots, the editor on the left, the
 * preview and the console on the right, the tabs of the narrow layout, the message bars and the keys of E05.
 *
 * @param env - The document and the facts of the build.
 * @returns The shell.
 */
export const mountShell = (env: ShellEnvironment): Shell => {
  const { doc } = env;
  const win = doc.defaultView as Window;
  let locale = pickLocale(win.location.search, win.navigator.languages);
  let errors: number | 'pending' | 'off' = 'pending';
  const listeners: ((locale: Locale) => void)[] = [];
  /** Writes a label again when the language changes. */
  const labels: (() => void)[] = [];
  /**
   * Binds the text of an element to a label.
   *
   * @param element - The element.
   * @param text - Reads the text from the messages of the language.
   * @param attribute - The attribute to write instead of the text.
   * @returns The element.
   */
  const bind = <T extends HTMLElement>(
    element: T,
    text: (m: PlayMessages) => string,
    attribute?: string,
  ): T => {
    /** Writes the label into the element. */
    const write = (): void => {
      const value = text(messages[locale]);
      if (attribute) element.setAttribute(attribute, value);
      else element.textContent = value;
    };
    labels.push(write);
    write();
    return element;
  };

  const slots: Slots = {
    examples: make(doc, 'span', { 'data-slot': 'examples' }),
    run: make(doc, 'span', { 'data-slot': 'run' }),
    reset: make(doc, 'span', { 'data-slot': 'reset' }),
    share: make(doc, 'span', { 'data-slot': 'share' }),
    export: make(doc, 'span', { 'data-slot': 'export' }),
  };

  const language = make(
    doc,
    'select',
    {},
    make(doc, 'option', { value: 'en' }, 'English'),
    make(doc, 'option', { value: 'ru' }, 'Русский'),
  );
  const buildLabel = make(doc, 'span', { class: 'build' });
  labels.push(() => {
    buildLabel.textContent = messages[locale].build(env.version, env.commit);
  });
  const docs = bind(make(doc, 'a', { href: env.docsUrl, rel: 'noopener' }), (m) => m.docs);
  const tools = make(
    doc,
    'div',
    { id: 'tools', class: 'tools', role: 'toolbar' },
    ...Object.values(slots),
    buildLabel,
    docs,
    bind(language, (m) => m.language, 'aria-label'),
  );
  bind(tools, (m) => m.toolbar, 'aria-label');
  const menu = bind(
    make(doc, 'button', {
      type: 'button',
      class: 'menu',
      'aria-controls': 'tools',
      'aria-expanded': 'false',
    }),
    (m) => m.menu,
  );
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    tools.dataset.open = String(open);
  });
  const heading = bind(make(doc, 'h1'), (m) => m.title);
  const header = make(doc, 'header', { class: 'bar' }, heading, menu, tools);

  const bars = make(doc, 'div', { class: 'bars' });

  const editorHost = bind(
    make(doc, 'div', { class: 'editor', role: 'group' }),
    (m) => m.editor,
    'aria-label',
  );
  const status = make(doc, 'div', { class: 'status', role: 'status' });
  const codePane = make(
    doc,
    'section',
    { id: 'code', class: 'pane', role: 'tabpanel', 'aria-labelledby': 'code-tab' },
    editorHost,
    status,
  );
  const previewHost = make(doc, 'div', { class: 'preview' });
  const empty = bind(make(doc, 'p', { class: 'empty' }), (m) => m.emptyPreview);
  previewHost.append(empty);
  const consoleHost = bind(
    make(doc, 'div', { class: 'console', role: 'region' }),
    (m) => m.console,
    'aria-label',
  );
  const previewLabel = bind(make(doc, 'h2', { class: 'label' }), (m) => m.previewLabel);
  const resultPane = make(
    doc,
    'section',
    { id: 'result', class: 'pane', role: 'tabpanel', 'aria-labelledby': 'result-tab' },
    previewLabel,
    previewHost,
    consoleHost,
  );

  const codeTab = bind(
    make(doc, 'button', { id: 'code-tab', type: 'button', role: 'tab', 'aria-controls': 'code' }),
    (m) => m.codeTab,
  );
  const resultTab = bind(
    make(doc, 'button', {
      id: 'result-tab',
      type: 'button',
      role: 'tab',
      'aria-controls': 'result',
    }),
    (m) => m.resultTab,
  );
  const tabs = make(doc, 'div', { class: 'tabs', role: 'tablist' }, codeTab, resultTab);
  /**
   * Shows one pane on a narrow screen.
   *
   * @param name - The pane.
   */
  const select = (name: 'code' | 'result'): void => {
    codePane.dataset.active = String(name === 'code');
    resultPane.dataset.active = String(name === 'result');
    for (const [tab, mine] of [
      [codeTab, 'code'],
      [resultTab, 'result'],
    ] as const) {
      tab.setAttribute('aria-selected', String(name === mine));
      tab.tabIndex = name === mine ? 0 : -1;
    }
  };
  codeTab.addEventListener('click', () => select('code'));
  resultTab.addEventListener('click', () => select('result'));
  tabs.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const next = event.target === codeTab ? 'result' : 'code';
    select(next);
    (next === 'code' ? codeTab : resultTab).focus();
  });
  select('code');

  const separator = bind(
    make(doc, 'div', {
      class: 'split',
      role: 'separator',
      tabindex: '0',
      'aria-orientation': 'vertical',
      'aria-valuemin': '20',
      'aria-valuemax': '80',
    }),
    (m) => m.split,
    'aria-label',
  );
  const main = make(doc, 'main', { class: 'panes' }, codePane, separator, resultPane);
  /**
   * Gives the editor a share of the width, in percent (W1).
   *
   * @param percent - The share; kept between 20 and 80.
   */
  const resize = (percent: number): void => {
    const share = Math.min(80, Math.max(20, Math.round(percent)));
    main.style.setProperty('--split', `${share}%`);
    separator.setAttribute('aria-valuenow', String(share));
  };
  resize(50);
  separator.addEventListener('keydown', (event) => {
    const now = Number(separator.getAttribute('aria-valuenow'));
    const next = { ArrowLeft: now - 5, ArrowRight: now + 5, Home: 20, End: 80 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    resize(next);
  });
  separator.addEventListener('pointerdown', (down) => {
    down.preventDefault();
    // the capture keeps the moves and the release coming here when the pointer crosses the preview frame, which
    // takes the events of its own document otherwise (US4.1)
    separator.setPointerCapture(down.pointerId);
    // a frame in another process takes the moves over it whatever the capture says, so it is let through for the drag
    main.dataset.dragging = 'true';
    /**
     * Follows the pointer.
     *
     * @param move - The move.
     */
    const follow = (move: PointerEvent): void => {
      const box = main.getBoundingClientRect();
      if (box.width > 0) resize(((move.clientX - box.left) / box.width) * 100);
    };
    /** Stops following the pointer. */
    const stop = (): void => {
      delete main.dataset.dragging;
      separator.removeEventListener('pointermove', follow);
      separator.removeEventListener('pointerup', stop);
      separator.removeEventListener('pointercancel', stop);
    };
    separator.addEventListener('pointermove', follow);
    separator.addEventListener('pointerup', stop);
    separator.addEventListener('pointercancel', stop);
  });
  // a landmark of its own, or axe finds the tabs outside every region
  doc.body.replaceChildren(header, bars, make(doc, 'nav', {}, tabs), main);
  doc.body.dataset.ready = 'true';

  /** Writes the status bar: the count, or why there is none. */
  const renderStatus = (): void => {
    const m = messages[locale];
    status.textContent =
      errors === 'pending' ? m.errorsPending : errors === 'off' ? m.errorsOff : m.errors(errors);
  };

  /**
   * Writes everything that depends on the language.
   */
  const apply = (): void => {
    doc.documentElement.lang = locale;
    doc.title = messages[locale].title;
    language.value = locale;
    for (const write of labels) write();
    renderStatus();
    for (const listener of listeners) listener(locale);
  };
  language.addEventListener('change', () => {
    locale = language.value as Locale;
    const url = new URL(win.location.href);
    url.searchParams.set('lang', locale);
    win.history.replaceState(win.history.state, '', url);
    apply();
  });

  const hooks: Hooks = {
    /** @returns Nothing; US1.3 takes the key. */
    run: () => undefined,
    /** @returns Nothing; US2.2 takes the key. */
    share: () => undefined,
  };
  doc.addEventListener(
    'keydown',
    (event) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      // On a layout without Latin letters (Russian) the key is "ы" and the code says which key it is.
      const latin = /^[a-z]$/i.test(event.key);
      const key = event.code === 'KeyS' && !latin ? 's' : event.key.toLowerCase();
      if (key !== 's' && key !== 'enter') return;
      // The page takes the key before Monaco and before the browser's save dialog.
      event.preventDefault();
      event.stopPropagation();
      if (key === 's') hooks.share();
      else hooks.run();
    },
    true,
  );

  /**
   * Shows a message bar unless it is already there.
   *
   * @param kind - The bar.
   */
  const showBar = (kind: BarKind): void => {
    if (bars.querySelector(`[data-kind="${kind}"]`)) return;
    const text = bind(make(doc, 'span', { class: 'text' }), (m) =>
      kind === 'types' ? m.typesMissing : kind === 'worker' ? m.workerFailed : m.runtimeMissing,
    );
    const actions: HTMLElement[] = [];
    if (kind !== 'types') {
      const reload = bind(make(doc, 'button', { type: 'button' }), (m) => m.reload);
      reload.addEventListener('click', () => win.location.reload());
      actions.push(reload);
    }
    const bar = make(
      doc,
      'div',
      { class: 'message', role: kind === 'types' ? 'status' : 'alert', 'data-kind': kind },
      text,
      ...actions,
    );
    const close = bind(make(doc, 'button', { type: 'button' }), (m) => m.dismiss);
    close.addEventListener('click', () => bar.remove());
    bar.append(close);
    bars.append(bar);
    if (kind === 'worker') {
      errors = 'off';
      renderStatus();
    }
  };

  /**
   * Takes a message bar away; the status bar waits for the editor again when the bar was the worker's.
   *
   * @param kind - The bar.
   * @returns Whether a bar was there.
   */
  const hideBar = (kind: BarKind): boolean => {
    const bar = bars.querySelector(`[data-kind="${kind}"]`);
    if (!bar) return false;
    const held = bar.contains(doc.activeElement);
    bar.remove();
    // a focus inside the bar would fall to the page
    if (held) (codePane.offsetParent === null ? resultTab : codeTab).focus();
    if (kind === 'worker' && errors === 'off') {
      errors = 'pending';
      renderStatus();
    }
    return true;
  };

  apply();
  return {
    slots,
    editorHost,
    previewHost,
    consoleHost,
    hooks,
    bars,

    /**
     * Writes the number of errors into the status bar.
     *
     * @param count - The number.
     */
    setErrors: (count) => {
      errors = count;
      renderStatus();
    },
    /**
     * Calls a function with the language now and after each switch.
     *
     * @param listener - The function.
     */
    onLocale: (listener) => {
      listeners.push(listener);
      listener(locale);
    },
    showBar,
    hideBar,

    /**
     * Keeps the focus on a page that shows it.
     */
    keepFocus: () => {
      const lost = !doc.activeElement || doc.activeElement === doc.body;
      // the code pane is hidden only while the Result tab is selected
      if (lost && codePane.offsetParent === null) resultTab.focus();
    },

    /**
     * Shows the Result tab, and keeps the focus where a person can see it.
     */
    showResult: () => {
      const focused = codePane.contains(doc.activeElement);
      select('result');
      // the pane that held the focus may now be hidden, and the focus would fall to the body (N03)
      if (focused && codePane.offsetParent === null) resultTab.focus();
    },

    /** @returns The language in use. */
    locale: () => locale,
  };
};
