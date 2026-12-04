import { callout, code, h2, p, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** The types: elements and props typed by tag, events, styles, stores and widgets. */
export const page: DocPage = {
  slug: 'typescript',
  title: 'TypeScript',
  summary: 'Elements, attributes and events typed per tag, so most mistakes are compile errors.',
  group: 'Reference',
  blocks: [
    p(
      'Open this page when you want the compiler to catch mistakes in elements, props and stores, or when you need to type your own reusable pieces. The package ships its own declarations: each factory of `tags` returns the element type of its tag and takes the props of that tag, so there is nothing to annotate in everyday code. Put the snippet below in any `.ts` file of a project with `strict` on; the three `@ts-expect-error` lines show what the compiler rejects.',
    ),
    code(
      'ts',
      `
import { tags } from 'ecmact';

const { a, div, input } = tags;

const link = a({ href: '/docs', target: '_blank' }, 'Docs');
const field = input({ type: 'email', oninput: (event) => console.log(event.target) });

console.log(link.href, field.value);

// @ts-expect-error: src is not an attribute of a link
a({ src: 'x.png' });

// @ts-expect-error: "bogus" is not an input type
input({ type: 'bogus' });

// @ts-expect-error: onclik is not an event
div({ onclik: () => {} });
`,
    ),
    p(
      '`link` is an `HTMLAnchorElement` and `field` an `HTMLInputElement`. The last three calls are compile errors.',
    ),
    h2('What is typed'),
    ul(
      '**Attributes by tag.** Global attributes plus `data-*` and `aria-*` apply to every tag. Tag-specific attributes are defined for forms, media, tables, links, dialogs and more. Value types follow HTML: booleans for boolean attributes, numbers for numeric ones, string unions for enumerated ones.',
      '**Reactive values.** Where a prop takes a value it also takes a signal or a function that returns it. That is `Reactive<T>`.',
      '**Events.** `on<event>` props are typed from `HTMLElementEventMap`; the handler receives the right event. A prop also takes `{ handler, capture, passive, once }`, and `false`, `null` or `undefined` switch it off. The exception is `oncommand`: ECMact types its event itself, with `command: string` and `source: Element | null`, the same on every supported TypeScript. The DOM typings of TypeScript 5.4.5 and 5.9.3 have no `command` event and those of 6.0.3 and 7.0.2 type it as a plain `Event` (checked on 2026-12-03). A handler annotated `(event: Event)` still compiles.',
      '**Invoker attributes and `closedby`.** `command` and `commandfor` on `button`, and `closedby` on `dialog`, are typed as the HTML Standard defines them. `command` is one of `show-modal`, `close`, `request-close`, `toggle-popover`, `show-popover`, `hide-popover`, or a custom command that starts with `--`. `commandfor` is the id of the target, a string. `closedby` is `any`, `closerequest` or `none`. A misspelled keyword is a compile error, and so is `command` on any tag but `button`. Like every attribute they take a value, a signal or a function. `interestfor` and `focusgroup` are not typed. Where the attributes work is on [Limitations](/docs/limitations#invoker-attributes-and-closedby), how to use them on [Elements and components](/docs/components#invoker-commands).',
      '**`html`.** A string, or a `TrustedHTML` value when the project has typings for it, plain, in a signal or in a function. See [Trusted Types and `html`](/docs/typescript#trusted-types-and-html) below.',
      '**Styles.** `style` accepts the string-valued properties of `CSSStyleDeclaration` and custom properties such as `--gap`, with `string | number` values.',
      '**`ref`.** It receives the element type of the tag: `HTMLInputElement` for `input`, the component for `em`.',
      '**`bind`.** Only `input`, `select` and `textarea` take it.',
      '**Custom tags.** A name with a hyphen, such as `tags["x-widget"]`, accepts any attribute and returns an `HTMLElement`.',
      '**Components.** Every `em.Name` takes `ComponentProps` and returns a `Component`, which is an `HTMLElement`.',
    ),
    h2('Your own functions'),
    p(
      'A reusable piece of interface is a function that returns an element. Type its arguments with the exported types: `Props<"a">` for the props of a tag and `Child` for children.',
    ),
    code(
      'ts',
      `
import { tags, type Child, type Props } from 'ecmact';

const { a } = tags;

export const ExternalLink = (props: Props<'a'>, ...children: Child[]) =>
  a({ target: '_blank', rel: 'noreferrer', ...props }, ...children);

const link = ExternalLink({ href: 'https://example.com' }, 'Example');
`,
    ),
    h2('Inferred types'),
    ul(
      '**Stores.** `createStore(initial, actions)` infers the fields from the first argument and the actions from the second. When an initial value says too little, annotate it: `{ items: [] as string[] }`. The type of a store is `Store<S, A>`. A field or an action cannot be named after what the store keeps for itself (`state`, `persist`, `getState`, `getInitialState`, `setState`, `subscribe`, `watch`, `select`, `onReady`): that is a compile error.',
      '**Widgets.** The props of a widget are typed from the defaults in `attributes`: a number default gives a `number` prop.',
      '**Context.** `createContext<T>(name)` gives `use()` the type `T | undefined`. With a fallback, `createContext(name, fallback)`, it is `T`.',
      '**Styled components.** Transient props come from the generic: `styled.button<{ $primary?: boolean }>`.',
      '**HTTP.** `api.get<User[]>(url)` types the body of the response, and `api.resource<User[]>(url)` types `data`.',
    ),
    code(
      'ts',
      `
import { createContext, createStore, defineWidget, tags, type Signal, type Store } from 'ecmact';

const cart = createStore({ items: [] as string[] }, (set) => ({
  add: (item: string) => set((state) => ({ items: [...state.items, item] })),
}));

const sameCart: Store<{ items: string[] }, { add: (item: string) => void }> = cart;

const Accent = createContext<Signal<string>>('accent');
const Locale = createContext('locale', 'en');

const readAccent = (node: Node): string | undefined => Accent.use(node)?.value;
const readLocale = (node: Node): string => Locale.use(node);

defineWidget(
  'price-tag',
  ({ props }) => {
    const amount: number = props.amount;
    const compact: boolean = props.compact;
    return tags.span(compact ? amount : \`\${amount} \${props.currency}\`);
  },
  { attributes: { amount: 0, currency: 'USD', compact: false } },
);
`,
    ),
    callout('tip', 'Every exported type is listed in the [API reference](/docs/api).'),
    h2('Supported TypeScript versions'),
    p(
      'ECMact 3.x needs TypeScript 5.4 or newer. The declarations use `NoInfer`, which TypeScript 5.4 added: TypeScript 5.0.4 fails on it.',
    ),
    ul(
      '**How it is checked.** `npm run test:consumer` packs the library, installs the archive into a temporary project and compiles fixtures there with `strict` on, `skipLibCheck: false` and `target` ES2022, on TypeScript 5.4.5, 6.0.3 and 7.0.2. Each fixture is compiled with the default `lib` and with `["ES2015", "DOM"]`.',
      '**Target and `skipLibCheck`.** With `skipLibCheck: false` the declarations need a compile `target` of ES2015 or newer. With the default target of TypeScript 5.x, ES5, the compiler reports `#private` and `Set` errors in the declarations (measured on 5.4.5). With `skipLibCheck: true` it reports nothing.',
      "**What follows your TypeScript.** The DOM typings come from your compiler, not from ECMact: the events of the `on<event>` props, the element type that each tag returns and the properties of `style`. A compiler that knows more of them gives you more. The typed attributes of this page and the event of `oncommand` are ECMact's own, so they do not depend on your version.",
      '**The `lib` of the library.** The repository pins `lib` to `["ES2022", "DOM"]` for its own type check, so the source of ECMact cannot use a language built-in newer than ES2022. The pin covers the language, not the DOM, and it is a rule for the source: the declarations compile with the default `lib` and with `["ES2015", "DOM"]`.',
    ),
    h2('Trusted Types and `html`'),
    p(
      '`html` takes a string or a `TrustedHTML` value, plain, in a signal or in a function, on elements and on components. So does the `srcdoc` of an `iframe` (on main for 3.1.1, which is not released yet; in 3.1.0 it takes only strings). No `lib.dom.d.ts` has a type `TrustedHTML` (checked on TypeScript 5.0.4, 5.4.5, 5.9.3, 6.0.3, 7.0.2 and 7.1.0-beta). The only typings that exist are the package `@types/trusted-types`, so the declarations of ECMact add an empty global `interface TrustedHTML {}`, and `html` accepts that type only when your project gives it members. The package does.',
    ),
    p(
      'To pass a `TrustedHTML` value, load the global of `@types/trusted-types`: add `"types": ["trusted-types"]` to `compilerOptions`, or put `/// <reference types="trusted-types" />` in one file of the project. TypeScript 5.x loads every installed `@types` package by itself (checked on 5.4.5 and 5.9.3), TypeScript 6 does not (checked on 6.0.3), so there the line is needed. On any version a `types` list that does not name the package leaves the global out.',
    ),
    code(
      'json',
      `
{
  "compilerOptions": {
    "types": ["trusted-types"]
  }
}
`,
    ),
    code(
      'ts',
      `
import DOMPurify from 'dompurify';
import { tags } from 'ecmact';

const { div } = tags;

// DOMPurify returns a TrustedHTML here, so html takes it without a cast.
export const Note = (markup: string) =>
  div({ html: DOMPurify.sanitize(markup, { RETURN_TRUSTED_TYPE: true }) });
`,
    ),
    p(
      'Without the global, `html` takes only strings. When the package is installed but its global is not loaded, a value typed with the class of `trusted-types/lib` (what DOMPurify returns for `RETURN_TRUSTED_TYPE: true`) is a compile error on `html`; the line above fixes it. A number, a plain object and an array are compile errors in every setup.',
    ),
    ul(
      '**The global name stays.** The empty `TrustedHTML` interface is part of the declarations for all of 3.x, so the name resolves in every project that imports ECMact. In a project with no Trusted Types typings `const x: TrustedHTML = 5` compiles.',
      '**A clash.** A project that declares its own global `type TrustedHTML = ...` (a type alias, not an interface) gets "Duplicate identifier" (TS2300) in a `.ts` file whatever `skipLibCheck` is, and in a `.d.ts` file only with `skipLibCheck: false`.',
    ),
    p(
      'What `html` does at run time on a page that enforces Trusted Types is on the page [Security model](/docs/security#trusted-types).',
    ),
    h2('Next step'),
    p(
      'Look up a type in the [API reference](/docs/api), or see how widgets read their attributes in [Widgets](/docs/widgets).',
    ),
  ],
};
