import { afterEach, describe, expect, it } from 'vitest';
import { signal, tags } from '@em';
import { mount } from '@em/utils/mount';

/** The `command` event as the tests read it. */
interface CommandEvent extends Event {
  readonly command: string;
  readonly source: Element | null;
}

afterEach(() => {
  document.body.replaceChildren();
});

/** The cancel and close events a dialog has fired, in order. */
const watch = (dialog: HTMLDialogElement) => {
  const events: string[] = [];
  dialog.addEventListener('cancel', () => events.push('cancel'));
  dialog.addEventListener('close', () => events.push('close'));
  return events;
};

describe('command and commandfor on a button', () => {
  it('opens a dialog with show-modal and closes it with close', () => {
    const dialog = tags.dialog({ id: 'd' }, 'Hello');
    const open = tags.button({ command: 'show-modal', commandfor: 'd' }, 'Open');
    const close = tags.button({ command: 'close', commandfor: 'd' }, 'Close');
    mount(document.body, open, close, dialog);
    open.click();
    expect(dialog.open).toBe(true);
    expect(dialog.matches(':modal')).toBe(true);
    close.click();
    expect(dialog.open).toBe(false);
  });

  it('closes a dialog with request-close after a cancel event', () => {
    const dialog = tags.dialog({ id: 'd' });
    const events = watch(dialog);
    const ask = tags.button({ command: 'request-close', commandfor: 'd' });
    mount(document.body, ask, dialog);
    dialog.showModal();
    ask.click();
    expect(dialog.open).toBe(false);
    expect(events[0]).toBe('cancel');
  });

  it('keeps a dialog open when the page cancels the request-close', () => {
    const dialog = tags.dialog({ id: 'd', oncancel: (event) => event.preventDefault() });
    const ask = tags.button({ command: 'request-close', commandfor: 'd' });
    mount(document.body, ask, dialog);
    dialog.showModal();
    ask.click();
    expect(dialog.open).toBe(true);
  });

  it('shows, hides and toggles a popover', () => {
    const popover = tags.div({ id: 'p', popover: 'manual' }, 'Tip');
    const show = tags.button({ command: 'show-popover', commandfor: 'p' });
    const hide = tags.button({ command: 'hide-popover', commandfor: 'p' });
    const toggle = tags.button({ command: 'toggle-popover', commandfor: 'p' });
    mount(document.body, show, hide, toggle, popover);
    show.click();
    expect(popover.matches(':popover-open')).toBe(true);
    hide.click();
    expect(popover.matches(':popover-open')).toBe(false);
    toggle.click();
    expect(popover.matches(':popover-open')).toBe(true);
    toggle.click();
    expect(popover.matches(':popover-open')).toBe(false);
  });
});

describe('oncommand', () => {
  it('receives a custom command with the command and the source button', () => {
    const seen: { command: string; source: Element | null }[] = [];
    const target = tags.div({
      id: 't',
      oncommand: (event) => seen.push({ command: event.command, source: event.source }),
    });
    const button = tags.button({ command: '--refresh', commandfor: 't' });
    mount(document.body, button, target);
    button.click();
    expect(seen).toEqual([{ command: '--refresh', source: button }]);
  });

  it('takes the handler with listener options and runs it once', () => {
    let count = 0;
    const target = tags.div({ id: 't', oncommand: { handler: () => count++, once: true } });
    const button = tags.button({ command: '--ping', commandfor: 't' });
    mount(document.body, button, target);
    button.click();
    button.click();
    expect(count).toBe(1);
  });

  it('keeps the dialog closed when the handler calls preventDefault on show-modal', () => {
    const dialog = tags.dialog({
      id: 'd',
      oncommand: (event) => {
        if (event.command === 'show-modal') event.preventDefault();
      },
    });
    const open = tags.button({ command: 'show-modal', commandfor: 'd' });
    mount(document.body, open, dialog);
    open.click();
    expect(dialog.open).toBe(false);
  });
});

describe('closedby on a dialog', () => {
  it.each(['any', 'closerequest', 'none'] as const)('reads back %s as closedBy', (value) => {
    const dialog = tags.dialog({ closedby: value });
    mount(document.body, dialog);
    expect(dialog.getAttribute('closedby')).toBe(value);
    expect(dialog.closedBy).toBe(value);
  });
});

describe('reactive command attributes', () => {
  it('follows signals: the next click runs the new command on the new target', () => {
    const command = signal<'show-popover' | 'show-modal'>('show-popover');
    const target = signal('p');
    const popover = tags.div({ id: 'p', popover: 'manual' });
    const dialog = tags.dialog({ id: 'd' });
    const button = tags.button({ command, commandfor: target });
    mount(document.body, button, popover, dialog);
    button.click();
    expect(popover.matches(':popover-open')).toBe(true);
    expect(dialog.open).toBe(false);
    command.value = 'show-modal';
    target.value = 'd';
    expect(button.getAttribute('command')).toBe('show-modal');
    expect(button.getAttribute('commandfor')).toBe('d');
    button.click();
    expect(dialog.open).toBe(true);
  });

  it('removes the attributes on null, and the click does nothing', () => {
    const command = signal<'show-modal' | null>('show-modal');
    const target = signal<string | null>('d');
    const dialog = tags.dialog({ id: 'd' });
    const button = tags.button({ command, commandfor: target });
    mount(document.body, button, dialog);
    command.value = null;
    target.value = null;
    expect(button.hasAttribute('command')).toBe(false);
    expect(button.hasAttribute('commandfor')).toBe(false);
    button.click();
    expect(dialog.open).toBe(false);
  });
});

describe('the two traps', () => {
  it('does not submit and does not run the command of a button in a form without a type, and runs it with type button', () => {
    let submitted = 0;
    const dialog = tags.dialog({ id: 'd' });
    const plain = tags.button({ command: 'show-modal', commandfor: 'd' });
    const typed = tags.button({ type: 'button', command: 'show-modal', commandfor: 'd' });
    const form = tags.form(
      { onsubmit: (event) => (event.preventDefault(), submitted++) },
      plain,
      typed,
    );
    mount(document.body, form, dialog);
    plain.click();
    expect(submitted).toBe(0);
    expect(dialog.open).toBe(false);
    typed.click();
    expect(submitted).toBe(0);
    expect(dialog.open).toBe(true);
  });

  it('does nothing when the button is in a shadow root and the target in the document', () => {
    const dialog = tags.dialog({ id: 'd' });
    const host = tags.div();
    const button = tags.button({ command: 'show-modal', commandfor: 'd' });
    mount(document.body, host, dialog);
    host.attachShadow({ mode: 'open' }).append(button);
    button.click();
    expect(dialog.open).toBe(false);
  });

  it('retargets the source to the shadow host when the target is in the document, and gives null for a script event', () => {
    const target = tags.div();
    const host = tags.div();
    mount(document.body, host, target);
    const button = tags.button({ command: '--probe' });
    host.attachShadow({ mode: 'open' }).append(button);
    (button as unknown as { commandForElement: Element }).commandForElement = target;
    const seen: (Element | null)[] = [];
    target.addEventListener('command', (event) => seen.push((event as CommandEvent).source));
    button.click();
    expect(seen).toEqual([host]);
    const Own = (
      globalThis as unknown as { CommandEvent: new (type: string, init: object) => CommandEvent }
    ).CommandEvent;
    expect(new Own('command', { command: '--own' }).source).toBeNull();
  });
});
