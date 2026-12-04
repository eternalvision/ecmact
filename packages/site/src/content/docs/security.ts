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
    h2('Trusted Types'),
    p(
      "A page can tell the browser to refuse strings where markup is parsed, with the header `Content-Security-Policy: require-trusted-types-for 'script'`. On such a page `innerHTML` takes only a `TrustedHTML` object, which a policy of the page makes. In 3.1 `html` accepts that object and hands it to `innerHTML` as it is, on an element and on the shadow root of a component, once or inside a signal or a function. ECMact creates no policy and still does not sanitize: the policy, and the sanitizing in it, are yours.",
    ),
    code(
      'ts',
      `
import DOMPurify from 'dompurify';
import { tags } from 'ecmact';

const { div } = tags;

// A policy of the page. Its createHTML is where untrusted markup is sanitized.
// The policy is undefined in a browser without Trusted Types.
const policy = window.trustedTypes?.createPolicy('app-html', {
  createHTML: (markup) => DOMPurify.sanitize(markup),
});

export const Article = (markup: string) =>
  div({ html: policy ? policy.createHTML(markup) : DOMPurify.sanitize(markup) });

// DOMPurify can also return the TrustedHTML itself.
export const Note = (markup: string) =>
  div({ html: DOMPurify.sanitize(markup, { RETURN_TRUSTED_TYPE: true }) });
`,
    ),
    p(
      'In TypeScript the example needs the global of `@types/trusted-types`: add `"types": ["trusted-types"]` to `compilerOptions`, or `/// <reference types="trusted-types" />` to one file. Without it `html` takes only strings. The string fallback is reached only where the browser has no Trusted Types: on a page that enforces them a string throws. The details are in [TypeScript](/docs/typescript#trusted-types-and-html).',
    ),
    ul(
      '**A non-empty string.** It is assigned to `innerHTML` as before. On an enforcing page the browser throws a `TypeError`, and ECMact does not catch, convert or hide it.',
      "**An empty value.** `null`, `undefined`, `''` and a function or a signal that returns one of them clear the element. So does a value that is neither a string nor a `TrustedHTML`, such as a number. Where the browser has Trusted Types the element is cleared with `trustedTypes.emptyHTML`, so this no longer throws on an enforcing page; in 3.0.2 `html: null` threw there (measured in Chromium, Firefox and WebKit). On a page that does not enforce, the result is the same empty element as in 3.0.",
      '**No Trusted Types in the browser.** A value that is not a string renders nothing, as in 3.0. An object `trustedTypes` that has no `isHTML` function, such as a polyfill that provides only `createPolicy`, or an element that clobbers the name, is treated the same way.',
      '**A default policy of the host page.** A non-empty string goes through it as before. Clearing no longer calls it, because the element is cleared with `trustedTypes.emptyHTML`, not with a string.',
      "**`srcdoc` of an `iframe`.** `srcdoc` is a Trusted Types sink as well. `tags.iframe({ srcdoc })` takes a `TrustedHTML` value the same way `html` does, plain, in a signal or in a function, and passes it to the attribute as it is. `''` is written as `trustedTypes.emptyHTML` where the browser has Trusted Types, so it does not throw on an enforcing page and, as with `html`, no longer reaches a default policy of the host page or a report-only CSP; `null`, `undefined` and `false` remove the attribute, as before. A non-empty string still throws there. In 3.1.0 and earlier every string, `''` included, threw a `TypeError` on an enforcing page (measured with 3.0.2 in Chromium, Firefox and WebKit), `null`, `undefined` and `false` removed the attribute without an error, and a `TrustedHTML` value was dropped with a warning; the `TrustedHTML` support and the `''` change are on main for 3.1.1, which is not released yet (#108). No other sink is covered: `html` and the `srcdoc` of an `iframe` only.",
    ),
    h2('Next step'),
    p(
      'Check the features you use against the matching pages: [Elements and components](/docs/components) for `html`, [Routing](/docs/routing) for guards and navigation, [Widgets](/docs/widgets) and [State management](/docs/state) for persistence.',
    ),
  ],
};
