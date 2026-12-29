import { tags } from 'ecmact';
import { apiTargets } from '@site/content/api';
import { text } from '@site/content/messages';
import { codeLink, playLinks } from '@site/content/play';
import { highlight, linkNames, type Language } from '@site/lib/highlight';
import { currentLocale } from '@site/lib/i18n';
import { withBase } from '@site/lib/paths';
import { copyButton } from '@site/ui/copyButton';

const { a, code: codeTag, figcaption, figure, pre, span } = tags;

/** What `CodeBlock` shows. */
export interface CodeBlockProps {
  /** The source text. */
  code: string;
  /** The language, for highlighting. */
  language: Language;
  /** A file name or caption above the code. */
  title?: string;
  /** Keeps the title for the name of the copy button and does not show it. */
  hideTitle?: boolean;
  /** The path of the guide that shows the block: its own names stay text, since a link to the page it is on only scrolls to the top. */
  here?: string;
  /** Adds the link "Open in playground" with the code (D178). The block must be a complete module that imports only from `ecmact`. */
  play?: boolean;
}

/**
 * Builds the highlighted `pre` for a piece of code. In TypeScript the names of documented exports are links to their
 * guides; the text of the links is the source, so copying the code needs nothing from them.
 *
 * @param code - The source text.
 * @param language - The language.
 * @param here - The path of the guide that shows the code, whose own names are left as text.
 * @returns The `pre` element.
 */
export const highlighted = (code: string, language: Language, here?: string) =>
  pre(
    { tabindex: 0 },
    codeTag(
      { class: `language-${language}` },
      (language === 'ts'
        ? linkNames(highlight(code, language), apiTargets(here))
        : highlight(code, language)
      ).map((token) => {
        const style = token.kind === 'plain' ? '' : ` tok-${token.kind}`;
        if (token.href !== undefined)
          return a(
            { class: `code-link${style}`, href: withBase(token.href), 'data-internal': token.href },
            token.text,
          );
        return token.kind === 'plain'
          ? token.text
          : span({ class: `tok-${token.kind}` }, token.text);
      }),
    ),
  );

/**
 * Makes the link that opens the code in the playground. It has no address until the code is compressed, and is
 * removed when there is none (PG16).
 *
 * @param code - The code.
 * @param name - What the code is, so that the links of a page have different accessible names.
 * @returns The link.
 */
const playLink = (code: string, name: string) => {
  const link = a(
    {
      class: 'code-play',
      target: '_blank',
      rel: 'noopener',
      hidden: true,
      'aria-label': `${text().code.play}: ${name}`,
    },
    text().code.play,
  );
  void codeLink(code, currentLocale()).then((href) => {
    if (href === undefined) link.remove();
    else {
      link.href = href;
      link.hidden = false;
    }
  });
  return link;
};

/**
 * A block of code with a title and a copy button.
 *
 * @param props - The code, the language, the title and whether it is shown, the guide that shows the code and whether it
 *   opens in the playground.
 * @returns The `figure` element.
 */
export const CodeBlock = ({ code, language, title, hideTitle, here, play }: CodeBlockProps) =>
  figure(
    { class: 'code' },
    figcaption(
      { class: 'code-bar' },
      hideTitle === true ? undefined : span({ class: 'code-title' }, title ?? language),
      play === true && playLinks.enabled ? playLink(code, title ?? language) : undefined,
      copyButton(code, 'code-copy', title ?? language),
    ),
    highlighted(code, language, here),
  );
