import { code, h2, p, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** The types: elements and props typed by tag, events, styles, stores and widgets. */
export const page: DocPage = {
  slug: 'typescript',
  title: 'TypeScript',
  summary: 'Elements, attributes and events typed per tag, so most mistakes are compile errors.',
  group: 'Reference',
  blocks: [
    p(
      'The package ships its own declarations. Each factory of `tags` returns the element type of its tag and takes the props of that tag, so everyday code needs no annotations.',
    ),
    p(
      'A `.ts` file in a project with `strict` on; the three `@ts-expect-error` lines mark what the compiler rejects:',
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
      '`link` is an `HTMLAnchorElement` and `field` an `HTMLInputElement`. The three calls under `@ts-expect-error` are compile errors.',
    ),
    h2('What is typed'),
    ul(
      '**Attributes by tag.** Global attributes plus `data-*` and `aria-*` apply to every tag. Tag-specific attributes are defined for forms, media, tables, links, dialogs and more. Value types match HTML: booleans for boolean attributes, numbers for numeric ones, string unions for enumerated ones.',
      '**Reactive values.** Where a prop takes a value, it also takes a signal or a function that returns it. That is `Reactive<T>`.',
      '**Events.** `on<event>` props are typed from `HTMLElementEventMap`, and the handler receives the matching event. A prop also takes `{ handler, capture, passive, once }`, and `false`, `null` or `undefined` switch it off.',
      '**`oncommand`.** ECMact types its event itself, with `command: string` and `source: Element | null`, the same on every supported TypeScript. TypeScript 5.4.5 and 5.9.3 have no `command` event in their DOM typings. TypeScript 6.0.3 and 7.0.2 type it as a plain `Event`. Both checked on 2026-12-03. A handler annotated `(event: Event)` still compiles.',
      '**Invoker attributes and `closedby`.** `command` and `commandfor` on `button`, and `closedby` on `dialog`, are typed as the HTML Standard defines them. A misspelled keyword is a compile error, and so is `command` on any tag but `button`. Like every attribute, they take a value, a signal or a function.',
      '**Values of the invoker attributes.** `command` is one of `show-modal`, `close`, `request-close`, `toggle-popover`, `show-popover`, `hide-popover`, or a custom command that starts with `--`. `commandfor` is the id of the target, a string. `closedby` is `any`, `closerequest` or `none`.',
      '**Not typed.** `interestfor` and `focusgroup` have no types.',
      '**Browsers and use.** The browsers that run the invoker attributes are on [Limitations](/docs/limitations#invoker-attributes-and-closedby). How to use them is in [Elements and components](/docs/components#invoker-commands).',
      '**`html`.** Takes a string or a `TrustedHTML` value. The setup is in [Trusted Types and `html`](/docs/typescript#trusted-types-and-html).',
      '**Styles.** `style` accepts the string-valued properties of `CSSStyleDeclaration` and custom properties such as `--gap`, with `string | number` values.',
      '**`ref`.** It receives the element type of the tag: `HTMLInputElement` for `input`, the component for `em`.',
      '**`bind`.** Only `input`, `select` and `textarea` take it.',
      '**Custom tags.** A name with a hyphen, such as `tags["x-widget"]`, accepts any attribute and returns an `HTMLElement`.',
      '**Components.** Every `em.Name` takes `ComponentProps` and returns a `Component`, which is an `HTMLElement`.',
    ),
    h2('Your own functions'),
    p(
      'A reusable piece of interface is a function that returns an element. Its arguments take the exported types `Props<"a">` for the props of a tag and `Child` for children:',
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
      '**Stores.** `createStore(initial, actions)` infers the fields from the first argument and the actions from the second. The type of a store is `Store<S, A>`.',
      '**Initial values.** When an initial value says too little, annotate it: `{ items: [] as string[] }`.',
      '**Reserved names.** A field or an action cannot be named after what the store keeps for itself (`state`, `persist`, `getState`, `getInitialState`, `setState`, `subscribe`, `watch`, `select`, `onReady`): that is a compile error.',
      '**Widgets.** The props of a widget are typed from the defaults in `attributes`: a number default gives a `number` prop.',
      '**Context.** `createContext<T>(name)` gives `use()` the type `T | undefined`. With a fallback, `createContext(name, fallback)`, it is `T`.',
      '**Styled components.** Transient props come from the generic: `styled.button<{ $primary?: boolean }>`.',
      '**HTTP.** `api.get<User[]>(url)` types the body of the response, and `api.resource<User[]>(url)` types `data`.',
    ),
    p('Stores, context and widgets in one file:'),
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
    h2('Supported TypeScript versions'),
    p(
      'ECMact 3.x needs TypeScript 5.4 or newer. The declarations use `NoInfer`, which TypeScript 5.4 added: TypeScript 5.0.4 fails on it.',
    ),
    ul(
      '**How it is checked.** `npm run test:consumer` packs the library, installs the archive into a temporary project and compiles fixtures there on TypeScript 5.4.5, 6.0.3 and 7.0.2.',
      '**Options of the check.** The fixtures compile with `strict` on, `skipLibCheck: false` and `target` ES2022. Each fixture is compiled with the default `lib` and with `["ES2015", "DOM"]`.',
      '**Target and `skipLibCheck`.** With `skipLibCheck: false` the declarations need a compile `target` of ES2015 or newer. With the default target of TypeScript 5.x, ES5, the compiler reports `#private` and `Set` errors in the declarations (measured on 5.4.5). With `skipLibCheck: true` it reports nothing.',
      "**What the compiler decides.** The DOM typings come from your compiler, not from ECMact. They cover the events of the `on<event>` props, the element type that each tag returns and the properties of `style`. A compiler that knows more of them types more. The typed attributes of this page and the event of `oncommand` are ECMact's own, so they do not depend on your version.",
      '**The `lib` of the library.** The repository pins `lib` to `["ES2022", "DOM"]` for its own type check, so the source of ECMact cannot use a language built-in newer than ES2022. The pin covers the language, not the DOM, and it is a rule for the source.',
    ),
    h2('Trusted Types and `html`'),
    p(
      '`html` takes a string or a `TrustedHTML` value, plain, in a signal or in a function, on elements and on components. The `srcdoc` of an `iframe` takes the same from 3.1.1; in 3.1.0 it takes only strings.',
    ),
    p(
      'No `lib.dom.d.ts` has a type `TrustedHTML` (checked on TypeScript 5.0.4, 5.4.5, 5.9.3, 6.0.3, 7.0.2 and 7.1.0-beta). The only typings that exist are the package `@types/trusted-types`. So the declarations of ECMact add an empty global `interface TrustedHTML {}`, and `html` accepts that type only when your project gives it members. The package does.',
    ),
    p(
      'To pass a `TrustedHTML` value, load the global of `@types/trusted-types` in `tsconfig.json`:',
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
      'tsconfig.json, excerpt',
    ),
    p(
      'Or put `/// <reference types="trusted-types" />` in one file of the project. TypeScript 5.x loads every installed `@types` package by itself (checked on 5.4.5 and 5.9.3). TypeScript 6 does not (checked on 6.0.3), so there one of the two is needed. On any version, a `types` list that does not name the package leaves the global out.',
    ),
    p('A function that passes sanitized markup to `html`:'),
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
      'Without the global, `html` takes only strings. When the package is installed but its global is not loaded, a value typed with the class of `trusted-types/lib` is a compile error on `html`. DOMPurify returns that type for `RETURN_TRUSTED_TYPE: true`, and loading the global fixes it. A number, a plain object and an array are compile errors in every setup.',
    ),
    ul(
      '**The global name stays.** The empty `TrustedHTML` interface is part of the declarations for all of 3.x, so the name resolves in every project that imports ECMact. In a project with no Trusted Types typings `const x: TrustedHTML = 5` compiles.',
      '**A clash.** A project that declares its own global `type TrustedHTML = ...` (a type alias, not an interface) gets "Duplicate identifier" (TS2300). In a `.ts` file this happens whatever `skipLibCheck` is, and in a `.d.ts` file only with `skipLibCheck: false`.',
    ),
    p(
      'What `html` does at run time on a page that enforces Trusted Types is in [Security model](/docs/security#trusted-types).',
    ),
    h2('Next step'),
    p(
      'Every exported type is listed in the [API reference](/docs/api). To see how widgets read their attributes, go to [Widgets](/docs/widgets).',
    ),
  ],
};
