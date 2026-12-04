// The typed attributes of the invoker commands and the `command` event, compiled as a consumer compiles them.
// It must compile on TypeScript 5.4.5, whose DOM typings know neither `CommandEvent` nor `closedBy`.
import { signal, styled, tags, type Props } from 'ecmact';

const { button, dialog, div } = tags;

const command = signal<'show-modal' | 'close' | '--custom'>('show-modal');
const target = signal('dialog');

export const dialogElement = dialog({ id: 'dialog', closedby: 'closerequest' });

export const opener = button({ command: 'show-modal', commandfor: 'dialog' }, 'Open');
export const closer = button({ command: 'request-close', commandfor: () => 'dialog' }, 'Close');
export const popover = button({ command: 'toggle-popover', commandfor: 'menu' }, 'Menu');
export const custom = button({ command: '--refresh', commandfor: 'panel' }, 'Refresh');
export const reactive = button({ command, commandfor: target, disabled: null });

export const Opener = styled.button`
  color: red;
`;
export const styledOpener = Opener({ command: 'show-modal', commandfor: 'dialog' }, 'Open');

export const props: Props<'button'> = { command: 'hide-popover', commandfor: 'menu' };

export const panel = div({
  id: 'panel',
  oncommand: (event) => console.log(event.command, event.source?.id),
});
export const once = div({
  oncommand: { handler: (event) => event.source?.localName, once: true },
});
export const legacy = div({ oncommand: (event: Event) => event.type });
