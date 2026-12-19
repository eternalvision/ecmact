import { tags } from 'ecmact';
import { apiTargets } from '@site/content/api';
import { highlight, linkNames, type Language } from '@site/lib/highlight';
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
  /** A short note beside the title, such as where the code runs. */
  note?: string;
  /** The path of the guide that shows the block: its own names stay text, since a link to the page it is on only scrolls to the top. */
  here?: string;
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
 * A block of code with a title and a copy button.
 *
 * @param props - The code, the language, the title, the note and the guide that shows it.
 * @returns The `figure` element.
 */
export const CodeBlock = ({ code, language, title, note, here }: CodeBlockProps) =>
  figure(
    { class: 'code' },
    figcaption(
      { class: 'code-bar' },
      span({ class: 'code-title' }, title ?? language),
      note === undefined ? undefined : span({ class: 'code-note' }, note),
      copyButton(code, 'code-copy', title ?? language),
    ),
    highlighted(code, language, here),
  );
