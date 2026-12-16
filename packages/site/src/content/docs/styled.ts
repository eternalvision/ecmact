import { callout, code, demo, h2, ol, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** Styled components: tagged templates, attrs, extending, as, keyframes and themes. */
export const page: DocPage = {
  slug: 'styled',
  title: 'Styled components',
  summary:
    'Write CSS in a tagged template and get an element with a generated class, with props, signals, themes and animations.',
  group: 'Core',
  blocks: [
    p(
      'The demo is a wood-type poster. Its ink and stock are one theme signal, every styled element restyles from it, and each choice plays a `keyframes` animation.',
    ),
    demo('typecase'),
    ol(
      'Press the red swatch in the first group of three. The poster turns red and fades in once, as the proof plays.',
      'Press the yellow swatch, the last in the second group. The poster text and the area around the poster turn lemon, and the last line reads `Set in Red ink on Lemon stock.`',
      'Press **Pull a proof**. The animation plays again with the same colors.',
    ),
    p(
      '`styled` turns a CSS template into a function, and calling it returns the element itself: `Button(...)` returns a `<button>`. The API is modeled on styled-components, but the React library of that name is not involved.',
    ),
    p(
      'A button in two variants. The page needs `<div id="app"></div>`, and the file goes into the entry module:',
    ),
    code(
      'ts',
      `
import { mount, styled } from 'ecmact';

const Button = styled.button<{ $primary?: boolean }>\`
  padding: 8px 16px;
  border: 0;
  border-radius: 8px;
  color: white;
  background: \${(props) => (props.$primary ? '#1665e0' : '#6b7a90')};

  &:hover {
    filter: brightness(1.1);
  }
\`;

mount(
  '#app',
  Button({ $primary: true, onclick: () => console.log('saved') }, 'Save'),
  Button('Cancel'),
);
`,
      'src/main.ts',
    ),
    p('The page shows a blue **Save** and a gray **Cancel**. A click on **Save** logs `saved`.'),
    p(
      'A styled element takes the same props and children as an element from `tags`. Its styles are attached when the library puts the element into the document, as `mount` does. A plain `append` may not, see [Mounting](/docs/components#mounting).',
    ),
    h2('What a template can contain'),
    ul(
      'Plain values, **signals** and **functions of the props**. `false`, `null` and `undefined` leave nothing behind, so `${(props) => props.$wide && "width: 100%;"}` works.',
      'Fragments made with `css`, to share between components.',
      '`keyframes` animations.',
      'Nested rules and `&`, using native CSS nesting (Chrome 120, Safari 17.2, Firefox 117 and newer).',
    ),
    p(
      'Props starting with `$` are **transient**: they reach the functions of the template but are never set on the element. Type them with the generic: `styled.button<{ $primary?: boolean }>`. A transient prop may be a signal, and the element restyles when it changes.',
    ),
    h2('Where the styles go'),
    p(
      'The styles of an element are one rule for a generated class, such as `.em-1x2y3z`. The rule goes into the document, or into the shadow root of the `em` component or [widget](/docs/widgets) that holds the element. Elements with the same style text share one class and one rule. A `class` prop stays next to the generated class.',
    ),
    p(
      'Inside a component or a widget, a styled element is isolated from the CSS of the page. In the page itself it is an ordinary element with a class: the selectors of the page can match it, and inherited styles reach it.',
    ),
    callout(
      'warning',
      'Every distinct style text adds a rule, and a rule is never removed. For a value that changes continuously, such as a position that tracks the pointer, use the `style` prop instead of a template function.',
    ),
    h2('Attributes, extending and as'),
    p(
      'A field with default props, an extended button, a button rendered as another tag and a button with extra CSS:',
    ),
    code(
      'ts',
      `
import { mount, styled } from 'ecmact';

const Button = styled.button\`
  padding: 8px 16px;
  background: #1665e0;
  color: white;
\`;

const Field = styled.input.attrs({ type: 'text', placeholder: 'Name' })\`
  padding: 8px;
\`;

const DangerButton = styled(Button)\`
  background: crimson;
\`;

mount(
  '#app',
  Field(),
  DangerButton('Delete'),
  Button({ as: 'span', title: 'Not a button' }, 'A span with the same styles'),
  Button({ css: 'margin-left: 8px; &:focus-visible { outline: 2px solid; }' }, 'More'),
);
`,
      'src/main.ts',
    ),
    p(
      'The page shows a text field with the placeholder `Name` and a crimson **Delete** button. After them come a `<span>` with the styles of `Button` and a **More** button with an 8px left margin.',
    ),
    table(
      ['Feature', 'Behavior'],
      [
        '`.attrs(props or fn)`',
        'Sets default props. Props passed to the component win. A function is called once, when the element is created.',
      ],
      [
        '`styled(Component)`',
        'Keeps the tag, templates and attrs of a styled component. Its own template comes after, so it wins.',
      ],
      [
        '`as`',
        'The tag to render, with the same styles. It is not put on the element. The props and the returned element stay typed for the original tag.',
      ],
      [
        '`css`',
        'More CSS for one element: declarations and nested rules, put after the rules of the template. It may be a signal.',
      ],
    ),
    h2('Animations'),
    p(
      '`keyframes` defines the frames of an animation, and a template takes it like any other value. The `@keyframes` rule is placed next to the styles of every element that uses it, so it also works inside a shadow root.',
    ),
    p('A spinning ring:'),
    code(
      'ts',
      `
import { keyframes, mount, styled } from 'ecmact';

const spin = keyframes\`
  from { rotate: 0deg; }
  to { rotate: 360deg; }
\`;

const Spinner = styled.div\`
  width: 24px;
  height: 24px;
  border: 3px solid #1665e0;
  border-top-color: transparent;
  border-radius: 50%;
  animation: \${spin} 1s linear infinite;
\`;

mount('#app', Spinner());
`,
      'src/main.ts',
    ),
    p('The page shows a blue ring that makes one turn per second.'),
    h2('Themes'),
    p(
      '`ThemeProvider` offers a theme to every styled element below it, and a template reads it as `props.theme`. The theme is an object or a signal of one: when the signal changes, every element below restyles. The provider is a `div` with `display: contents`, so it does not affect the layout.',
    ),
    p('A button whose color comes from the theme:'),
    code(
      'ts',
      `
import { mount, signal, styled, ThemeProvider } from 'ecmact';

const Button = styled.button\`
  background: \${(props) => String(props.theme.accent)};
  color: white;
\`;

const theme = signal({ accent: '#1665e0' });

mount(
  '#app',
  ThemeProvider(
    { theme },
    Button({ onclick: () => (theme.value = { accent: '#d6336c' }) }, 'Change the theme'),
  ),
);
`,
      'src/main.ts',
    ),
    p(
      'The button is blue. A click writes a new theme, and the button turns pink. The poster at the top of the page works the same way, with an ink and a stock in the theme.',
    ),
    ul(
      'A provider inside another replaces the theme for its own subtree.',
      'The `theme` prop of one element overrides the theme from the provider.',
      'Without a provider and without the prop, `props.theme` is an empty object.',
      'In code that is not a styled component, `useTheme(element)` reads the theme signal that applies to an element already in the document. It returns `undefined` when no provider is above.',
      '`themeContext` is the [context](/docs/context) that carries the theme.',
      'For a theme that is only colors and sizes, CSS custom properties need less code.',
    ),
    h2('What is different from styled-components'),
    ul(
      'A template cannot select other components (`${Link}:hover &`): a class name is generated from the style text and is not known in advance.',
      '`createGlobalStyle` is not provided. Write global styles in the CSS of the page, or use [shared stylesheets](/docs/styling#shared-stylesheets) for components.',
      '`withConfig` and `shouldForwardProp` are not provided: `$`-prefixed props cover the same need.',
    ),
    h2('Next step'),
    p(
      'Open the [wood-type poster](https://github.com/eternalvision/ecmact/blob/main/packages/site/src/demos/typecase.ts) to read its whole source, or continue with [Styling](/docs/styling) for the `style` and `class` props.',
    ),
  ],
};
