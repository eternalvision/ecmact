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
  /** `Ctrl/⌘ + Enter`; US1.3 runs the code here. */
  run: () => void;
  /** `Ctrl/⌘ + S`; US2.2 writes the share link here. */
  share: () => void;
}

/** The kinds of message bar (AC-10, E06). */
export type BarKind = 'types' | 'worker';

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
  /** Shows a message bar. */
  showBar: (kind: BarKind) => void;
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
  let errors = 0;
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
    { id: 'code', class: 'pane', role: 'tabpanel' },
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
  const resultPane = make(
    doc,
    'section',
    { id: 'result', class: 'pane', role: 'tabpanel' },
    previewHost,
    consoleHost,
  );

  const codeTab = bind(
    make(doc, 'button', { type: 'button', role: 'tab', 'aria-controls': 'code' }),
    (m) => m.codeTab,
  );
  const resultTab = bind(
    make(doc, 'button', { type: 'button', role: 'tab', 'aria-controls': 'result' }),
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

  const main = make(doc, 'main', { class: 'panes' }, codePane, resultPane);
  doc.body.replaceChildren(header, bars, tabs, main);
  doc.body.dataset.ready = 'true';

  /**
   * Writes everything that depends on the language.
   */
  const apply = (): void => {
    doc.documentElement.lang = locale;
    doc.title = messages[locale].title;
    language.value = locale;
    for (const write of labels) write();
    status.textContent = messages[locale].errors(errors);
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
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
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
      kind === 'types' ? m.typesMissing : m.workerFailed,
    );
    const actions: HTMLElement[] = [];
    if (kind === 'worker') {
      const reload = bind(make(doc, 'button', { type: 'button' }), (m) => m.reload);
      reload.addEventListener('click', () => win.location.reload());
      actions.push(reload);
    }
    const bar = make(
      doc,
      'div',
      { class: 'message', role: kind === 'worker' ? 'alert' : 'status', 'data-kind': kind },
      text,
      ...actions,
    );
    const close = bind(make(doc, 'button', { type: 'button' }), (m) => m.dismiss);
    close.addEventListener('click', () => bar.remove());
    bar.append(close);
    bars.append(bar);
  };

  apply();
  return {
    slots,
    editorHost,
    previewHost,
    consoleHost,
    hooks,

    /**
     * Writes the number of errors into the status bar.
     *
     * @param count - The number.
     */
    setErrors: (count) => {
      errors = count;
      status.textContent = messages[locale].errors(count);
    },
    showBar,

    /** @returns The language in use. */
    locale: () => locale,
  };
};
