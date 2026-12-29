import { signal, tags } from 'ecmact';
import { text } from '@site/content/messages';
import { announce } from '@site/lib/announce';
import { copyText } from '@site/lib/clipboard';
import { svg } from '@site/ui/logo';

/** What a copy button shows: ready, done or failed. */
export type CopyState = 'copy' | 'copied' | 'failed';

/** The strokes of the icon of each state. */
const icons: Record<CopyState, string> = {
  copy: 'M11 9h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM5 15V6a2 2 0 0 1 2-2h8',
  copied: 'M5 12.5l4.5 4.5L19 7.5',
  failed: 'M6 6l12 12M18 6L6 18',
};

/**
 * Draws the icon of a state.
 *
 * @param state - The state.
 * @returns The svg element, hidden from assistive technology.
 */
const icon = (state: CopyState) => {
  const root = svg('svg', {
    class: 'copy-icon',
    viewBox: '0 0 24 24',
    width: '16',
    height: '16',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
    focusable: 'false',
  });
  root.append(svg('path', { d: icons[state] }));
  return root;
};

/**
 * A button with an icon that copies a text. For a moment it shows a check, or a cross where copying failed, and says so
 * to assistive technology.
 *
 * @param content - The text to copy.
 * @param className - The class of the button.
 * @param name - What the text is, so that the buttons of a page have different accessible names.
 * @returns The button.
 */
export const copyButton = (content: string, className: string, name?: string) => {
  const m = text().code;
  const state = signal<CopyState>('copy');
  let timer: ReturnType<typeof setTimeout> | undefined;
  return tags.button(
    {
      class: className,
      type: 'button',
      'aria-label': name ? `${m.copyLabel}: ${name}` : m.copyLabel,
      /**
       * Tells the stylesheet and the tests what the button shows.
       *
       * @returns The state.
       */
      'data-state': () => state.value,
      /**
       * Copies the text, shows the result on the button for a moment and announces it.
       */
      onclick: async () => {
        const done = await copyText(content);
        state.value = done ? 'copied' : 'failed';
        announce(done ? m.copied : m.failed);
        clearTimeout(timer);
        timer = setTimeout(() => (state.value = 'copy'), 1500);
      },
    },
    () => icon(state.value),
  );
};
