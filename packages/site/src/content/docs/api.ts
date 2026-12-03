import { api } from '@site/content/api';
import { code, h2, p, table } from '@site/content/builders';
import type { Block, DocPage } from '@site/content/types';

/**
 * Builds the blocks of the reference: a heading and a table per area.
 *
 * @returns The blocks.
 */
const blocks = (): Block[] =>
  Object.entries(api).flatMap(([area, entries]) => [
    h2(area),
    table(
      ['Export', 'What it is', 'Read'],
      ...entries.map((entry) => [
        `\`${entry.name}\``,
        entry.summary,
        `[docs](/docs/${entry.page})`,
      ]),
    ),
  ]);

/** The exported types, by area. */
const types: [string, string, string][] = [
  [
    'Elements',
    '`Props`, `Child`, `ClassValue`, `Styles`, `Reactive`, `Getter`, `Factory`, `Tags`, `TagName`, `AttributeMap`, `GlobalAttributes`, `EventHandlerOptions`, `EachOptions`',
    'components',
  ],
  ['Components', '`Component`, `ComponentProps`', 'components'],
  [
    'Configuration and errors',
    '`Config`, `StyleSource`, `ErrorHandler`, `ErrorInfo`, `ErrorPhase`',
    'lifecycle',
  ],
  ['Context', '`Context`, `Provision`', 'context'],
  ['Signals', '`Signal`, `ReadonlySignal`', 'signals'],
  [
    'Styled components',
    '`Styled`, `StyledTag`, `StyledComponent`, `StyledProps`, `StyleProps`, `Attrs`, `CssFragment`, `Keyframes`, `Interpolation`, `Theme`, `ThemeProviderProps`',
    'styled',
  ],
  [
    'Routing',
    '`Router`, `RouterOptions`, `Route`, `RouteContext`, `RouteMatch`, `RouterLocation`, `Guard`, `GuardResult`, `NavigateOptions`, `LinkProps`, `OutletProps`',
    'routing',
  ],
  [
    'State',
    '`Store`, `StoreOptions`, `SetState`, `Listener`, `WatchOptions`, `PersistOptions`, `PersistApi`, `PersistStorage`, `StateStorage`, `StorageValue`, `JsonStorageOptions`, `DevtoolsOptions`',
    'state',
  ],
  ['Data', '`Resource`, `ResourceContext`, `ResourceOptions`', 'data'],
  [
    'HTTP',
    '`HttpInstance`, `HttpPromise`, `HttpResourceConfig`, `HttpRequestConfig`, `HttpResponse`, `HttpMethod`, `HttpHeaders`, `HeaderMap`, `HeaderValue`, `HttpErrorCode`, `HttpErrorLike`, `ResponseType`, `RetryOptions`, `ProgressEvent`, `ParamsSerializerOptions`, `RequestTransform`, `ResponseTransform`',
    'http',
  ],
  ['Widgets', '`WidgetContext`, `WidgetOptions`', 'widgets'],
];

/** The list of everything the package exports. */
export const page: DocPage = {
  slug: 'api',
  title: 'API reference',
  summary: 'Every export of the package in one place, with a link to the page that explains it.',
  group: 'Reference',
  blocks: [
    p(
      'Open this page when you know what you need and not where it is explained, or when you want to check that a name exists. Each row gives the export, what it is for and the page that has the signatures, options and defaults. Everything is imported from `ecmact`. The package is ES and CommonJS, has no runtime dependencies and is tree-shakeable (`sideEffects: false`), so you pay only for what you import.',
    ),
    code(
      'ts',
      `
import { mount, signal, tags } from 'ecmact';
import type { Props, Signal } from 'ecmact';

const { button } = tags;

const count: Signal<number> = signal(0);
const props: Props<'button'> = { onclick: () => count.value++ };

mount('#app', button(props, () => \`count is \${count.value}\`));
`,
    ),
    ...blocks(),
    h2('Exported types'),
    p('Import them with `import type { ... } from "ecmact"`.'),
    table(
      ['Area', 'Types', 'Read'],
      ...types.map(([area, names, slug]) => [area, names, `[docs](/docs/${slug})`]),
    ),
    h2('Next step'),
    p(
      'Open the page in the Read column of the export you need. New to the library? Start with [Getting started](/docs/getting-started). Want the types explained? See [TypeScript](/docs/typescript).',
    ),
  ],
};
