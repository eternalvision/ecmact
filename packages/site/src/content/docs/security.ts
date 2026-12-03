import { callout, code, h2, p, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** What the library does and does not protect you from. */
export const page: DocPage = {
  slug: 'security',
  title: 'Security model',
  summary:
    'What is safe by default, the one raw-HTML entry point, and where checking the input is your job.',
  group: 'Reference',
  blocks: [
    p(
      'Open this page when part of your interface is built from input you do not control (user text, a URL, markup from a server) and you need to know what the library already protects and what you must check yourself. ECMact writes text, attributes and styles through DOM APIs, never through string concatenation into HTML. That makes the default path safe from markup injection. The places where it is not are few and explicit.',
    ),
    h2('Safe by default'),
    ul(
      'Text children are inserted as text nodes; markup in them is inert. That holds for strings, numbers and what reactive children return.',
      'Attribute values are set through `setAttribute` and `style` values through `style.setProperty` of the CSSOM, so they cannot break out of an attribute or a declaration.',
      '`on*` props accept only functions (or `{ handler, ... }` objects). A string such as `onclick="..."` is never evaluated: it is ignored with a warning.',
    ),
    h2('Yours to handle'),
    ul(
      '`html` is the one raw-HTML entry point. It uses `innerHTML` and does not sanitize. It also applies to the shadow root of a component and follows a signal or a function. Pass only markup you control, or sanitize it first, for example with DOMPurify.',
      'The tag decides which element is created. `tags[name]` and the `as` prop of a styled component cannot inject markup, but the name should not come from untrusted input (`script`, `iframe`).',
      'Attributes that carry URLs (`href`, `src`, `action`) are set as given and `javascript:` URLs are not filtered. Validate user-supplied URLs.',
      '`router.navigate(to)` hands a URL on another origin to the browser with `location.assign`, and `router.link({ to })` writes `to` into `href`. Neither checks the scheme, so check a target that comes from the user before you pass it.',
      'A client from `createHttp` sends a URL with a scheme or `//` as it is, ignoring `baseURL`, unless you set `allowAbsoluteUrls: false`. Do not pass a user-supplied `url` to a client that carries credentials or an `Authorization` header. Cookies for other origins need `withCredentials: true`; the XSRF token is sent to the same origin only, unless `withXSRFToken` allows more.',
      '`persist` writes the state to `localStorage` as JSON by default. Any script on the same origin can read it, and nothing is encrypted, so keep tokens and secrets out of a persisted store.',
      'Stylesheet text is used as written: the `css` prop, the `css` option of a widget and the templates of `styled`. Do not build it from untrusted input.',
      'Client-side [route guards](/docs/routing) do not enforce authorization. Enforce permissions on the server.',
      "A third-party [widget](/docs/widgets) script runs with the host page's privileges. Shadow DOM isolates markup and styling; it is not a sandbox for untrusted scripts. Its shadow root is open, so a script on the page can reach it through `host.shadowRoot`.",
    ),
    p(
      'Put helpers like these next to the components that take outside input. `DOMPurify` is your own dependency, the library has none.',
    ),
    code(
      'ts',
      `
import DOMPurify from 'dompurify';
import { tags } from 'ecmact';

const { a, div } = tags;

// Raw HTML from outside: sanitize it before it reaches \`html\`.
export const Article = (markup: string) => div({ html: DOMPurify.sanitize(markup) });

// A URL from outside: allow only the schemes you expect. \`undefined\` removes the attribute.
const safeHref = (value: string) => {
  try {
    const url = new URL(value, location.href);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
};

export const UserLink = (value: string, label: string) => a({ href: safeHref(value) }, label);
`,
    ),
    callout(
      'tip',
      'Found something that violates these boundaries? Report it privately through the [security policy](https://github.com/eternalvision/ecmact/security/policy).',
    ),
    h2('Next step'),
    p(
      'Check the features you use against the matching pages: [Elements and components](/docs/components) for `html`, [Routing](/docs/routing) for guards and navigation, [Widgets](/docs/widgets) and [State management](/docs/state) for persistence.',
    ),
  ],
};
