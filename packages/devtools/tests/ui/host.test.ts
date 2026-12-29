// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AgentMessage, ErrorEntry } from '@dev/shared/messages';
import { startOverlay } from '@dev/ui/host';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  document.head.innerHTML = '';
  delete (window as { __ECMACT_DEVTOOLS__?: unknown }).__ECMACT_DEVTOOLS__;
});
const running: (() => void)[] = [];
afterEach(() => {
  for (const stop of running.splice(0)) stop();
  for (const host of document.querySelectorAll('ecmact-devtools-overlay')) host.remove();
});

/** The tag of the script, as the plugin writes it. */
const tag = (attributes: Record<string, string> = {}): void => {
  const script = document.createElement('script');
  script.setAttribute('data-ecmact-devtools', '');
  script.setAttribute('data-start', 'first');
  for (const [name, value] of Object.entries(attributes)) script.setAttribute(name, value);
  document.head.append(script);
};

/** A stand-in for the agent. */
const agent = () => {
  let receive: ((message: AgentMessage) => void) | undefined;
  Object.assign(window, {
    __ECMACT_DEVTOOLS__: {
      ecmactOverlay: {
        connect: (next: (message: AgentMessage) => void) => {
          receive = next;
          return { send: vi.fn(), close: vi.fn() };
        },
      },
    },
  });
  return (message: AgentMessage) => receive?.(message);
};

/** A stand-in for the client of Vite. */
const client = () => {
  const listeners = new Map<string, (payload: unknown) => void>();
  return {
    tell: (event: string, payload: unknown = {}) => listeners.get(event)?.(payload),
    load: async () => ({
      createHotContext: () => ({
        on: (event: string, listener: (payload: unknown) => void) =>
          void listeners.set(event, listener),
      }),
    }),
  };
};

const address = 'http://localhost:5173/__ecmact-devtools/ui.js';

const start = async (load = client().load) => {
  const stop = startOverlay(window, address, load);
  running.push(stop);
  await Promise.resolve();
  const host = document.querySelector('ecmact-devtools-overlay');
  const root = host?.shadowRoot as ShadowRoot;
  const button = () => root.querySelector<HTMLButtonElement>('button.fab');
  const menu = () => root.querySelector<HTMLElement>('.menu');
  return { stop, host, root, button, menu };
};

const entry = (id: number): ErrorEntry => ({
  id,
  name: 'Error',
  message: 'x',
  stack: '',
  count: 1,
  time: 1,
});

describe('the host of the overlay', () => {
  it('appends one element after body, fixed and without a box of the page', async () => {
    tag();
    localStorage.setItem('ecmact:devtools:theme', 'dark');
    const { host, root, button } = await start();
    expect(host?.parentElement).toBe(document.documentElement);
    expect(document.documentElement.lastElementChild).toBe(host);
    expect(root.querySelector('[role="status"]')).not.toBeNull();
    expect(button()?.getAttribute('data-corner')).toBe('bottom-left');
    expect(button()?.hasAttribute('aria-keyshortcuts')).toBe(false);
    expect(host?.getAttribute('data-theme')).toBe('dark');
    expect(root.adoptedStyleSheets.length).toBeGreaterThan(0);
  });

  it('takes the corner and the shortcut from the tag, and the kept corner over them', async () => {
    tag({ 'data-corner': 'top-right', 'data-shortcut': 'Alt+Shift+E' });
    const first = await start();
    expect(first.button()?.getAttribute('data-corner')).toBe('top-right');
    expect(first.button()?.getAttribute('aria-keyshortcuts')).toBe('Alt+Shift+E');
    first.stop();
    first.host?.remove();
    localStorage.setItem('ecmact:devtools:corner', 'top-left');
    const second = await start();
    expect(second.button()?.getAttribute('data-corner')).toBe('top-left');
    localStorage.setItem('ecmact:devtools:corner', 'somewhere');
    second.host?.remove();
    const third = await start();
    expect(third.button()?.getAttribute('data-corner')).toBe('top-right');
  });

  it('works with the tag of the script missing', async () => {
    const { button } = await start();
    expect(button()?.getAttribute('data-corner')).toBe('bottom-left');
  });

  it('counts the entries of the list of errors of the agent', async () => {
    tag();
    const tell = agent();
    const { button } = await start();
    tell({ type: 'copies', versions: ['3.3.0'] });
    tell({ type: 'errors', entries: [entry(1), entry(2)] });
    expect(button()?.getAttribute('aria-label')).toBe('ECMact dev tools, 2 errors');
    tell({ type: 'errors', entries: [] });
    expect(button()?.getAttribute('aria-label')).toBe('ECMact dev tools');
  });

  it('follows the client of Vite and says "Updated" politely', async () => {
    tag();
    const hot = client();
    const { button, root } = await start(hot.load);
    await vi.waitFor(() => {
      hot.tell('vite:beforeUpdate');
      expect(button()?.getAttribute('data-state')).toBe('updating');
    });
    const live = root.querySelector('[role="status"]');
    hot.tell('vite:afterUpdate', { updates: [1] });
    await vi.waitFor(() => expect(live?.textContent).toBe('Updated'));
    expect(button()?.getAttribute('aria-label')).toBe('ECMact dev tools, updated 1 module');
  });

  it('reloads for the page it is on only', async () => {
    tag();
    const hot = client();
    const { button } = await start(hot.load);
    await vi.waitFor(() => {
      hot.tell('vite:beforeFullReload', { path: '/other.html' });
      expect(button()?.getAttribute('data-state')).toBe('rest');
      hot.tell('vite:beforeFullReload', { path: '/index.html' });
      expect(button()?.getAttribute('data-state')).toBe('updating');
    });
  });

  it('opens the menu, moves the button to a chosen corner and keeps it', async () => {
    tag();
    const { button, menu } = await start();
    expect(menu()).toBeNull();
    button()?.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }));
    expect(menu()).not.toBeNull();
    menu()?.querySelectorAll('button')[1]?.click();
    expect(menu()).toBeNull();
    expect(button()?.getAttribute('data-corner')).toBe('top-right');
    expect(localStorage.getItem('ecmact:devtools:corner')).toBe('top-right');
  });

  it('closes the menu on a press elsewhere and on Escape, not on a press inside', async () => {
    tag();
    const { button, menu, host } = await start();
    const open = () => button()?.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }));
    const press = (target: EventTarget) =>
      target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    open();
    press(menu() as HTMLElement);
    expect(menu()).not.toBeNull();
    press(document.body);
    expect(menu()).toBeNull();
    open();
    menu()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(menu()).toBeNull();
    expect(host?.shadowRoot?.activeElement).toBe(button());
    open();
    menu()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    expect(menu()).toBeNull();
  });

  it('closes the menu on a press on the button, and takes focus back when asked again', async () => {
    tag();
    const { button, menu, root } = await start();
    const open = () => button()?.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }));
    open();
    await Promise.resolve();
    button()?.focus();
    open();
    expect(root.activeElement).toBe(menu()?.querySelector('[aria-checked="true"]'));
    button()?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    expect(menu()).toBeNull();
  });

  it('moves the button to the corner a drag ends in', async () => {
    tag();
    const { button } = await start();
    const target = button() as HTMLButtonElement;
    target.setPointerCapture = vi.fn();
    target.getBoundingClientRect = () => ({ left: 990, top: 0, width: 44, height: 44 }) as DOMRect;
    for (const [type, x, y] of [
      ['pointerdown', 10, 700],
      ['pointermove', 900, 10],
      ['pointerup', 900, 10],
    ] as const) {
      target.dispatchEvent(
        new PointerEvent(type, { clientX: x, clientY: y, button: 0, buttons: 1, pointerId: 1 }),
      );
    }
    expect(target.getAttribute('data-corner')).toBe('top-right');
    expect(localStorage.getItem('ecmact:devtools:corner')).toBe('top-right');
  });

  it('draws nothing once hidden, until the server starts again', async () => {
    tag();
    const first = await start();
    first.button()?.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }));
    first.menu()?.querySelectorAll('button')[4]?.click();
    expect(first.root.querySelector('button, [role="status"]')).toBeNull();
    expect(localStorage.getItem('ecmact:devtools:hidden')).toBe('first');
    first.stop();
    first.host?.remove();
    const second = await start();
    expect(second.button()).toBeNull();
    second.stop();
    second.host?.remove();
    document.head.innerHTML = '';
    tag({ 'data-start': 'second' });
    expect((await start()).button()).not.toBeNull();
  });

  it('shows in the light palette when that was kept', async () => {
    tag();
    localStorage.setItem('ecmact:devtools:theme', 'light');
    expect((await start()).host?.getAttribute('data-theme')).toBe('light');
  });

  it('listens to nothing after stop', async () => {
    tag();
    const tell = agent();
    const { stop, button, menu } = await start();
    stop();
    button()?.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }));
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    expect(menu()).not.toBeNull();
    tell({ type: 'errors', entries: [] });
  });
});

describe('the panel of the overlay', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  /** Starts an overlay with the shortcut of the option and finds the parts of its panel. */
  const withPanel = async (attributes: Record<string, string> = {}) => {
    tag({ 'data-shortcut': 'Alt+Shift+E', ...attributes });
    const tell = agent();
    const overlay = await start();
    const panel = () => overlay.root.querySelector('ecmact-devtools-panel')?.shadowRoot ?? null;
    const find = <T extends Element = HTMLElement>(selector: string) =>
      panel()?.querySelector<T>(selector) ?? null;
    const selected = () => find<HTMLElement>('[role="tab"][aria-selected="true"]');
    const shown = () => vi.waitFor(() => expect(panel()).not.toBeNull());
    return { ...overlay, tell, panel, find, selected, shown };
  };

  const shortcut = (init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', {
      key: 'E',
      code: 'KeyE',
      altKey: true,
      shiftKey: true,
      bubbles: true,
      composed: true,
      cancelable: true,
      ...init,
    });
    (document.activeElement ?? document.body).dispatchEvent(event);
    return event;
  };

  const field = () => {
    const input = document.body.appendChild(document.createElement('input'));
    input.focus();
    return input;
  };

  const state = () => JSON.parse(sessionStorage.getItem('ecmact:devtools:panel') ?? 'null');

  it('is not on the page until the shortcut, which gives its selected tab focus', async () => {
    const { panel, selected, shown, button, root, host } = await withPanel();
    expect(panel()).toBeNull();
    const input = field();
    expect(shortcut().defaultPrevented).toBe(true);
    await shown();
    await vi.waitFor(() => expect(selected()?.textContent).toBe('Components'));
    await vi.waitFor(() => expect(document.activeElement).toBe(host));
    expect(button()?.getAttribute('aria-expanded')).toBe('true');
    expect(state()).toEqual({ open: true, tab: 'components' });

    selected()?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }),
    );
    expect(root.querySelector('ecmact-devtools-panel')).toBeNull();
    expect(document.activeElement).toBe(input);
    expect(button()?.getAttribute('aria-expanded')).toBe('false');
    expect(state()).toEqual({ open: false, tab: 'components' });
  });

  it('opens and closes by the shortcut, once while it is held, and not with Ctrl', async () => {
    const { panel, shown } = await withPanel();
    expect(shortcut({ ctrlKey: true }).defaultPrevented).toBe(false);
    shortcut();
    await shown();
    expect(shortcut({ repeat: true }).defaultPrevented).toBe(true);
    expect(panel()).not.toBeNull();
    shortcut();
    expect(panel()).toBeNull();
    // the module is there now: it opens at once
    shortcut();
    expect(panel()).not.toBeNull();
  });

  it('has no shortcut when the option turned it off', async () => {
    tag();
    const { button } = await start();
    expect(shortcut().defaultPrevented).toBe(false);
    expect(button()?.getAttribute('aria-expanded')).toBe('false');
  });

  it('opens and closes on a click and by its close button, and gives the button focus back', async () => {
    const { button, root, find, selected, shown, panel } = await withPanel();
    button()?.focus();
    button()?.click();
    await shown();
    await vi.waitFor(() => expect(root.activeElement?.localName).toBe('ecmact-devtools-panel'));
    find<HTMLButtonElement>('button[aria-label="Close dev tools (Esc)"]')?.click();
    expect(panel()).toBeNull();
    expect(root.activeElement).toBe(button());

    button()?.click();
    await shown();
    await vi.waitFor(() => expect(selected()).not.toBeNull());
    button()?.click();
    expect(panel()).toBeNull();
  });

  it('closes on Esc from the indicator and leaves other keys alone', async () => {
    const { button, shown, panel } = await withPanel();
    button()?.click();
    await shown();
    const key = (name: string) =>
      button()?.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: name,
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      );
    expect(key('a')).toBe(true);
    expect(panel()).not.toBeNull();
    expect(key('Escape')).toBe(false);
    expect(panel()).toBeNull();
    expect(key('Escape')).toBe(true);
  });

  it('leaves focus on the page when the person took it there', async () => {
    const { shown } = await withPanel();
    field();
    shortcut();
    await shown();
    const other = field();
    shortcut();
    expect(document.activeElement).toBe(other);
  });

  it('gives the button focus when what had it is gone', async () => {
    const { shown, button, root } = await withPanel();
    const input = field();
    shortcut();
    await shown();
    input.remove();
    shortcut();
    expect(root.activeElement).toBe(button());
  });

  it('opens by the shortcut while the indicator is hidden (I07)', async () => {
    localStorage.setItem('ecmact:devtools:hidden', 'first');
    const { button, shown, panel } = await withPanel();
    expect(button()).toBeNull();
    shortcut();
    await shown();
    expect(panel()).not.toBeNull();
  });

  it('closes with "Hide until restart", which draws nothing (I07)', async () => {
    const { button, menu, shown, panel } = await withPanel();
    button()?.click();
    await shown();
    button()?.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }));
    menu()?.querySelectorAll('button')[4]?.click();
    expect(panel()).toBeNull();
    expect(state()).toMatchObject({ open: false });
  });

  it('closes the menu when the shortcut opens the panel, and gives the button focus back', async () => {
    const { button, menu, shown, root } = await withPanel();
    button()?.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }));
    await Promise.resolve();
    shortcut();
    expect(menu()).toBeNull();
    await shown();
    shortcut();
    expect(root.activeElement).toBe(button());
  });

  it('comes back after a reload as it was, without taking focus (P06)', async () => {
    sessionStorage.setItem('ecmact:devtools:panel', '{"open":true,"tab":"signals"}');
    const { selected, shown } = await withPanel();
    await shown();
    await Promise.resolve();
    expect(selected()?.textContent).toBe('Signals');
    expect(document.activeElement).toBe(document.body);
  });

  it('keeps the chosen tab and follows the agent', async () => {
    const { tell, find, selected, shown, button } = await withPanel();
    button()?.click();
    await shown();
    expect(find('.empty')?.textContent).toBe(
      'This tab needs the development build of ECMact 3.3 or newer.',
    );
    expect(find('.version')).toBeNull();
    tell({ type: 'copies', versions: ['3.3.0', '3.3.0'] });
    expect(find('.version')?.textContent).toBe('ecmact 3.3.0 +1');
    find<HTMLElement>('#tab-errors')?.click();
    expect(selected()?.id).toBe('tab-errors');
    expect(state()).toEqual({ open: true, tab: 'errors' });
    tell({ type: 'errors', entries: [entry(1)] });
    expect(find('#tab-errors .count')?.textContent).toBe('1');
    expect(find('.empty')).toBeNull();
  });

  it('shows the kept theme as chosen, and another one once chosen', async () => {
    localStorage.setItem('ecmact:devtools:theme', 'light');
    const { find, shown, button, host } = await withPanel();
    button()?.click();
    await shown();
    const pressed = () => find('.theme [aria-pressed="true"]')?.textContent;
    expect(pressed()).toBe('Light');
    find<HTMLButtonElement>('.theme button:nth-child(2)')?.click();
    expect(pressed()).toBe('Dark');
    expect(host?.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('ecmact:devtools:theme')).toBe('dark');
    // Auto follows the system again
    find<HTMLButtonElement>('.theme button:nth-child(1)')?.click();
    expect(localStorage.getItem('ecmact:devtools:theme')).toBe('auto');
    expect(host?.getAttribute('data-theme')).toBe(
      window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark',
    );
  });

  it('opens the panel by the corner of the button', async () => {
    localStorage.setItem('ecmact:devtools:corner', 'top-right');
    const { find, shown, button } = await withPanel();
    button()?.click();
    await shown();
    expect(find('section.panel')?.getAttribute('data-corner')).toBe('top-right');
  });

  it('closes again when the panel cannot be loaded', async () => {
    tag();
    const load = vi.fn(() => Promise.reject(new Error('the server stopped')));
    const stop = startOverlay(window, address, client().load, load);
    const root = document.querySelector('ecmact-devtools-overlay')?.shadowRoot;
    const button = root?.querySelector<HTMLButtonElement>('button.fab');
    button?.click();
    await vi.waitFor(() => expect(button?.getAttribute('aria-expanded')).toBe('false'));
    button?.click();
    expect(load).toHaveBeenCalledTimes(2);
    stop();
  });

  it('listens to the shortcut no longer after stop', async () => {
    const { stop, panel } = await withPanel();
    stop();
    expect(shortcut().defaultPrevented).toBe(false);
    expect(panel()).toBeNull();
  });
});
