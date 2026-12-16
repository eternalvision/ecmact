import { callout, code, h2, p, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** Context: values offered to the elements below. */
export const page: DocPage = {
  slug: 'context',
  title: 'Context',
  summary: 'Offer a value to everything below an element without passing it through every level.',
  group: 'Core',
  blocks: [
    p(
      'A context hands a value to the elements below a provider: any element provides it through the `provide` prop, and any element below reads it with `use`. The lookup is a bubbling DOM event, so it needs no registration and crosses the Shadow DOM boundary.',
    ),
    p(
      'An accent color for a subtree, where the paragraph reads the color and the button changes it:',
    ),
    code(
      'ts',
      `
import { createContext, mount, signal, tags, type Signal } from 'ecmact';

const { button, div, p } = tags;

const Accent = createContext<Signal<string>>('accent');

const color = signal('#1665e0');

mount(
  '#app',
  div(
    { provide: Accent.provide(color) },
    p({ style: { color: () => Accent.use()?.value } }, 'I have the accent color'),
    button({ onclick: () => (color.value = '#d6336c') }, 'Change it'),
  ),
);
`,
      'src/main.ts',
    ),
    p('The paragraph text is blue. When the button is pressed, it turns pink.'),
    h2('Creating and providing'),
    ul(
      '`createContext<T>(name)` makes a context. The name is for debugging: two contexts with the same name are different contexts.',
      '`createContext(name, fallback)` makes a context with a fallback value. `use` then never returns `undefined`.',
      '`Context.provide(value)` pairs the context with a value. Pass the result, or a list of them, to the `provide` prop of any element.',
      'The nearest provider wins, so a nested one overrides an outer one for its subtree.',
      'An element does not receive what it provides itself.',
    ),
    h2('Reading'),
    ul(
      'Inside a reactive child or prop, call `use()` without arguments. The lookup starts from the element that the function belongs to.',
      'Anywhere else, pass the node to start from.',
      'Outside a reactive function, `use()` without a node throws a `TypeError`.',
    ),
    p(
      'A panel that reads the locale in a hook and in its text, and a paragraph with no provider above it:',
    ),
    code(
      'ts',
      `
import { createContext, em, mount, tags } from 'ecmact';

const { p, section } = tags;

const Locale = createContext('locale', 'en');

const panel = em.Panel(
  { mounted: (host) => console.log('mounted with', Locale.use(host)) },
  p(() => \`Locale: \${Locale.use()}\`),
);

mount('#app', section({ provide: Locale.provide('cs') }, panel), p(() => Locale.use()));
`,
      'src/main.ts',
    ),
    p(
      'The first paragraph reads `Locale: cs`, and the console shows `mounted with cs`. The last paragraph has no provider above it and shows the fallback, `en`.',
    ),
    callout(
      'note',
      'A reactive function usually runs for the first time before its element is in the tree. Then `use()` finds no provider and returns the fallback or `undefined`. The function runs again once the library puts the element into the document, as `mount` does. A plain `append` may not, see [Mounting](/docs/components#mounting).',
    ),
    h2('Reactive values'),
    p(
      'The provided value itself is fixed. To make a context reactive, provide a **signal**, as the first example does. The functions that read the signal run again when it changes.',
    ),
    h2('Next step'),
    p(
      'Open the [lighting plot](https://github.com/eternalvision/ecmact/blob/main/packages/site/src/demos/gels.ts), where nested zones of a stage each put a gel in front of their lamps, or read [Themes](/docs/styled#themes), which are built on context.',
    ),
  ],
};
