import { tags } from 'ecmact';
import { api } from '@site/content/api';
import { text } from '@site/content/messages';
import { icon, siteIcons } from '@site/lib/dom';
import { highlight, type Language, type Token } from '@site/lib/highlight';
import { withBase } from '@site/lib/paths';
import { copyButton } from '@site/ui/copyButton';

const { a, code: codeTag, figcaption, figure, pre, span } = tags;

/** The sections that explain a name in more detail than its guide overview. */
const sections: Readonly<Partial<Record<string, string>>> = {
  mount: 'mounting',
  each: 'lists',
  em: 'components',
  configure: 'global-configuration',
  createContext: 'creating-and-providing',
  css: 'what-a-template-can-contain',
  keyframes: 'animations',
  ThemeProvider: 'themes',
  themeContext: 'themes',
  useTheme: 'themes',
  createStore: 'the-store',
  createJSONStorage: 'persistence-and-devtools',
  resource: 'from-any-async-function',
  HttpError: 'errors',
  CanceledError: 'errors',
  isHttpError: 'errors',
  isCancel: 'errors',
  defineWidget: 'the-contract',
};

/** API functions and types link to guides in the current site language. */
const references = new Map([
  ...Object.values(api)
    .flat()
    .map(({ name, page }) => {
      const section = sections[name];
      return [name, `/docs/${page}${section ? `#${section}` : ''}`] as const;
    }),
  ['Signal', '/docs/signals#the-api'],
  ['ReadonlySignal', '/docs/signals#the-api'],
  ['Props', '/docs/typescript#what-is-typed'],
  ['Child', '/docs/components#children'],
  ['Component', '/docs/components#components'],
  ['ComponentProps', '/docs/components#components'],
  ['Theme', '/docs/styled#themes'],
  ['Router', '/docs/routing'],
  ['Route', '/docs/routing#routes'],
  ['RouteContext', '/docs/routing#routes'],
  ['HttpInstance', '/docs/http'],
  ['HttpRequestConfig', '/docs/http#config'],
  ['Resource', '/docs/data#the-resource'],
  ['WidgetOptions', '/docs/widgets#the-contract'],
  ['WidgetContext', '/docs/widgets#the-contract'],
]);

/** Common member calls where the snippet names a conventional ECMact receiver. */
const members = new Map([
  ['router.link', '/docs/routing#the-outlet-links-and-navigation'],
  ['router.outlet', '/docs/routing#the-outlet-links-and-navigation'],
  ['router.navigate', '/docs/routing#the-outlet-links-and-navigation'],
  ['api.resource', '/docs/data#from-the-http-client'],
]);
/**
 * Locates documentation for a name when the token is code, where the snippet has a matching ECMact concept.
 *
 * @param name - The text matched in the token.
 * @param token - The highlighted token containing it.
 * @param language - The language of the snippet.
 * @param before - The source immediately before this name.
 * @returns A site path, when there is a relevant guide.
 */
const referenceFor = (name: string, token: Token, language: Language, before: string) => {
  switch (language) {
    case 'ts': {
      if (!before.endsWith('.')) return references.get(name);
      const receiver = /[\w$]+\.$/.exec(before)?.[0];
      return members.get(`${receiver}${name}`);
    }
    case 'html':
      return token.kind === 'tag' && /^(?:em-[\w-]+|price-widget)$/.test(name)
        ? '/docs/widgets#the-contract'
        : undefined;
    case 'css':
      if (name === '@keyframes') return '/docs/styled#animations';
      return name.startsWith('--')
        ? '/docs/styling#custom-properties-cross-the-boundary'
        : undefined;
    case 'bash':
      if (name === 'create-ecmact' || name === 'ecmact@latest')
        return '/docs/tooling#create-ecmact';
      return name === 'ecmact' ? '/docs/getting-started#add-it-to-an-existing-project' : undefined;
    default:
      return undefined;
  }
};

/**
 * Turns a highlighted token into text and reference links without changing the source that is displayed.
 *
 * @param token - The highlighted token.
 * @param language - The language of the snippet.
 * @param source - The full snippet.
 * @param start - The offset of this token in the source.
 * @returns The token's contents, with links where applicable.
 */
const linkToken = (token: Token, language: Language, source: string, start: number) => {
  if (token.kind === 'comment' || token.kind === 'string') return token.text;
  const pattern = language === 'ts' ? /[\w$]+/g : /[@\w-]+/g;
  const children: (string | HTMLAnchorElement)[] = [];
  let end = 0;
  for (const match of token.text.matchAll(pattern)) {
    const name = match[0];
    const index = match.index;
    const target = referenceFor(
      name,
      token,
      language,
      source.slice(Math.max(0, start + index - 24), start + index),
    );
    if (!target) continue;
    children.push(
      token.text.slice(end, index),
      a(
        {
          class: 'code-reference',
          href: withBase(target),
          'data-internal': target,
          title: `${text().code.reference}: ${name}`,
        },
        name,
      ),
    );
    end = index + name.length;
  }
  return end === 0 ? token.text : [...children, token.text.slice(end)];
};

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
 * Highlights source text and links named API concepts in block and inline code.
 *
 * @param code - The source text.
 * @param language - The language of the text.
 * @returns The text and highlighted nodes.
 */
export const linkedSource = (code: string, language: Language) => {
  let offset = 0;
  return highlight(code, language).map((token) => {
    const content = linkToken(token, language, code, offset);
    offset += token.text.length;
    return token.kind === 'plain' ? content : span({ class: `tok-${token.kind}` }, content);
  });
};

/**
 * Builds the highlighted `pre` for a piece of code.
 *
 * @param code - The source text.
 * @param language - The language of the text.
 * @returns The `pre` element.
 */
export const highlighted = (code: string, language: Language) =>
  pre({ tabindex: 0 }, codeTag({ class: `language-${language}` }, linkedSource(code, language)));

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
      span({ class: 'code-title' }, icon(siteIcons.code), span(title ?? language)),
      copyButton(code, 'code-copy', title ?? language),
    ),
    highlighted(code, language),
  );
