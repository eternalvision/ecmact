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
}

/**
 * Builds the highlighted `pre` for a piece of code. In TypeScript the names of documented exports are links to their
 * guides; the text of the links is the source, so copying the code needs nothing from them.
 *
 * @param code - The source text.
 * @param language - The language.
 * @returns The `pre` element.
 */
export const highlighted = (code: string, language: Language) =>
  pre(
    { tabindex: 0 },
    codeTag(
      { class: `language-${language}` },
      (language === 'ts'
        ? linkNames(highlight(code, language), apiTargets())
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
 * @param props - The code, the language and the title.
 * @returns The `figure` element.
 */
export const CodeBlock = ({ code, language, title }: CodeBlockProps) =>
  figure(
    { class: 'code' },
    figcaption(
      { class: 'code-bar' },
      span({ class: 'code-title' }, title ?? language),
      copyButton(code, 'code-copy', title ?? language),
    ),
    highlighted(code, language),
  );
