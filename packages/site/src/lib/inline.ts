import { tags } from 'ecmact';
import { withBase } from '@site/lib/paths';

const { a, code, strong } = tags;

const pattern = /(`[^`]+`|\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/;

/** The longest code, in characters, that a line never breaks: it fits the text column of a screen 320px wide. */
export const inlineCodeWhole = 30;

/**
 * Turns a piece of text with light markup into nodes: `code`, **bold** and [links](/docs/routing). Short code stays
 * on one line; longer code is one box that wraps at its spaces. A link that
 * starts with a slash stays inside the site; it gets the base path and a marker, so that the page can follow it
 * without a reload. Nothing is ever parsed as HTML.
 *
 * @example
 * parseInline('Use `signal()` from [signals](/docs/signals).');
 *
 * @param text - The text.
 * @returns The nodes to put into an element.
 */
export const parseInline = (text: string): (Node | string)[] =>
  text
    .split(pattern)
    .filter((part) => part !== '')
    .map((part) => {
      if (part.startsWith('`')) {
        const source = part.slice(1, -1);
        const fit = source.length > inlineCodeWhole ? 'code-long' : 'code-whole';
        return code({ class: fit }, source);
      }
      if (part.startsWith('**')) return strong(part.slice(2, -2));
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
      if (!link) return part;
      const [, label, href] = link as unknown as [string, string, string];
      const internal = href.startsWith('/');
      return a(
        internal
          ? { href: withBase(href), 'data-internal': href }
          : { href, target: '_blank', rel: 'noreferrer' },
        label,
      );
    });
