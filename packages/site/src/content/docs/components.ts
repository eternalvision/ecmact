import { callout, code, demo, h2, h3, ol, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** Elements and components: the factories, props, children, events, lists and mounting. */
export const page: DocPage = {
  slug: 'components',
  title: 'Elements and components',
  summary:
    'Put elements on a page with tags, update them with signals, wrap them in em components, render lists and mount.',
  group: 'Core',
  blocks: [
    p(
      'Each example is a whole `src/main.ts` for a project made as in [Getting started](/docs/getting-started), where `index.html` has `<div id="app"></div>`. Replace the file with the example and save: the page shows the result.',
    ),
    p(
      'There are two factories. `tags` creates plain DOM elements: `tags.button(...)` returns an `HTMLButtonElement`, with no wrapper around it. `em` creates components: custom elements with a shadow root, their own stylesheet and lifecycle hooks. Use `tags` for everything, and `em` where style isolation or hooks are needed.',
    ),
    p(
      'A factory takes the props first, if the first argument is a plain object, and then the children, in order. Both are optional: `p()`, `p("text")` and `p({ class: "lead" }, "text")` all work.',
    ),
    p('A card with a heading, a paragraph and a link:'),
    code(
      'ts',
      `
import { mount, tags } from 'ecmact';

const { a, article, h2, p } = tags;

const card = article(
  { class: 'card' },
  h2('ECMact'),
  p('Reactive interfaces on the DOM.'),
  a({ href: '/docs/getting-started' }, 'Read the docs'),
);

mount('#app', card);
`,
      'src/main.ts',
    ),
    h2('Children'),
    p('A child is rendered by its type:'),
    table(
      ['Child', 'What is rendered'],
      ['A node', 'The node itself: an element, a component, a text node, a fragment.'],
      ['A string or a number', 'Text. It is never parsed as HTML.'],
      ['An array', 'Its items, in order. Nested arrays are flattened.'],
      ['`false`, `true`, `null`, `undefined`', 'Nothing, so conditions are plain expressions.'],
      [
        'A signal or a function',
        'A reactive region: it is rendered again when the signals it reads change.',
      ],
    ),
    p(
      'A reactive child may return text, a node, a list or nothing. For conditional rendering, return the element or `null`.',
    ),
    p(
      'A button that shows and hides a paragraph, and the signal `unread` written into the last paragraph:',
    ),
    code(
      'ts',
      `
import { mount, signal, tags } from 'ecmact';

const { button, p, section } = tags;

const open = signal(false);
const unread = signal(3);
const details = p('Shown only while the panel is open.');

mount(
  '#app',
  section(
    button({ onclick: () => (open.value = !open.value) }, () => (open.value ? 'Hide' : 'Show')),
    () => (open.value ? details : null),
    p('Unread: ', unread),
  ),
);
`,
      'src/main.ts',
    ),
    p('The last paragraph reads `Unread: 3`.'),
    h2('Props'),
    p('A prop is handled by its name:'),
    table(
      ['Prop', 'Meaning'],
      [
        '`class`',
        'Class names: text, a list, or an object of switches. See [Styling](/docs/styling).',
      ],
      [
        '`style`',
        'Inline styles with camelCase keys. A number is a length in pixels, except for properties that take plain numbers, such as `opacity`, and for custom properties. See [Styling](/docs/styling).',
      ],
      [
        '`html`',
        'Trusted markup for the content: a string, or a `TrustedHTML` value. The element ignores its children, with a warning. See the [security model](/docs/security).',
      ],
      ['`ref`', 'A function called once with the element, right after it is built.'],
      [
        '`bind`',
        'A signal tied to an `input`, `select` or `textarea` both ways. See [Forms](/docs/forms).',
      ],
      ['`on<event>`', 'An event listener, such as `onclick`, `oninput` or `onkeydown`.'],
      ['`provide`', 'Values offered to the elements inside. See [Context](/docs/context).'],
      [
        '`error`',
        'A handler for errors of this element and of everything inside it. See [Lifecycle](/docs/lifecycle).',
      ],
      ['anything else', 'An attribute of the element.'],
    ),
    callout(
      'note',
      '`html` uses `innerHTML` and does not sanitize, see the [security model](/docs/security). On a page that enforces Trusted Types it takes a `TrustedHTML` value, see [Trusted Types](/docs/security#trusted-types).',
    ),
    h3('Attributes'),
    ul(
      'Strings and numbers are set as they are, and `true` sets an empty attribute.',
      '`false`, `null` and `undefined` remove the attribute. Any other value is skipped with a warning.',
      'Names are the HTML ones: `class`, not `className`.',
      '`value`, `checked`, `selected` and `indeterminate` are also written as DOM properties.',
    ),
    p('An email field with attributes:'),
    code(
      'ts',
      `
import { mount, tags } from 'ecmact';

const { input } = tags;

const email = input({
  type: 'email',
  placeholder: 'you@example.com',
  required: true,
  'aria-label': 'Email',
  'data-testid': 'email',
});

mount('#app', email);
`,
      'src/main.ts',
    ),
    h3('Reactive props'),
    p(
      'Any attribute, `html`, `class`, `style` and each value inside `style` take a plain value, a signal, or a function that reads signals. When a signal changes, only that attribute or style updates. `on<event>` handlers and `ref` are functions too, but they are never reactive.',
    ),
    p(
      'The factory applies the props once, when it creates the element. To change a prop later, write to a signal that the prop reads, or change the DOM element directly: it is an ordinary element.',
    ),
    p(
      'A button that disables itself after three clicks, with a title and an opacity that depend on the count:',
    ),
    code(
      'ts',
      `
import { mount, signal, tags } from 'ecmact';

const { button } = tags;

const count = signal(0);

mount(
  '#app',
  button(
    {
      disabled: () => count.value >= 3,
      title: () => \`\${3 - count.value} clicks left\`,
      style: { opacity: () => (count.value >= 3 ? 0.5 : 1) },
      onclick: () => count.value++,
    },
    'Click me, three times at most',
  ),
);
`,
      'src/main.ts',
    ),
    p(
      'After the third click the button is disabled, its title reads `0 clicks left` and its opacity is `0.5`.',
    ),
    h2('Events'),
    p(
      'A prop that starts with `on` is a listener on the element, and the handler is typed with the right event.',
    ),
    ul(
      'To listen in the capture phase, passively or once, pass an object with a `handler` and the options.',
      'A string is never evaluated.',
      'An error thrown by a handler goes to the `error` handler, see [Lifecycle](/docs/lifecycle).',
    ),
    p('A field with two listeners, and an area with a passive and a one-time listener:'),
    code(
      'ts',
      `
import { mount, tags } from 'ecmact';

const { div, input } = tags;

const search = input({
  oninput: (event) => console.log((event.target as HTMLInputElement).value),
  onkeydown: (event) => {
    if (event.key === 'Enter') console.log('submit');
  },
});

const area = div(
  {
    onwheel: { handler: (event) => console.log(event.deltaY), passive: true },
    onclick: { handler: () => console.log('first click only'), once: true },
  },
  'Click or scroll here',
);

mount('#app', search, area);
`,
      'src/main.ts',
    ),
    p(
      'The console shows the field value on each change of the text, `submit` on Enter and the `deltaY` of each wheel turn over the area. Only the first click on the area logs `first click only`.',
    ),
    h2('Refs'),
    p(
      'A factory returns the element, so a variable is usually enough. `ref` helps when the element is created in the middle of a tree:',
    ),
    code(
      'ts',
      `
import { mount, tags } from 'ecmact';

const { button, form, input } = tags;

let field!: HTMLInputElement;

mount(
  '#app',
  form(
    input({ ref: (element) => (field = element) }),
    button({ type: 'button', onclick: () => field.focus() }, 'Focus the field'),
  ),
);
`,
      'src/main.ts',
    ),
    p('The button moves the focus to the field.'),
    h2('Custom tags'),
    p(
      'A name with a hyphen creates an element of that name, typed as `HTMLElement`, and accepts any attribute. The tag is for a custom element that is defined elsewhere, such as a [widget](/docs/widgets). ECMact does not define it.',
    ),
    p('An element of a custom tag, with an attribute and a text child:'),
    code(
      'ts',
      `
import { mount, tags } from 'ecmact';

mount('#app', tags['x-widget']({ mode: 'compact' }, 'Hello'));
`,
      'src/main.ts',
    ),
    p('The page holds `<x-widget mode="compact">Hello</x-widget>`.'),
    h2('Components'),
    p(
      '`em.Name(props, ...children)` registers a custom element the first time the name is used and returns an instance. The children go into an open shadow root, and the `css` prop is a stylesheet that applies only to them.',
    ),
    p('A card with its own styles:'),
    code(
      'ts',
      `
import { em, mount, tags } from 'ecmact';

const { h2, p } = tags;

const card = em.UserCard(
  {
    css: \`
      :host { display: block; padding: 16px; border: 1px solid #d0d7e2; border-radius: 12px; }
      h2 { margin: 0; }
    \`,
  },
  h2('Ada Lovelace'),
  p('Engineer'),
);

mount('#app', card);
`,
      'src/main.ts',
    ),
    ul(
      '**Names.** The words of a camelCase name are joined with hyphens: `em.UserCard` is `<user-card>`. A name of one word gets a prefix, because a custom element name must contain a hyphen: `em.Card` is `<em-card>`.',
      '**The prefix.** `configure({ prefix: "my" })` makes `em.Card` a `<my-card>`. With `configure({ prefix: "" })` every name must have two words, and a name of one word throws.',
      '**Valid names.** A name that does not match `/^[A-Za-z][A-Za-z0-9_-]*$/` throws a `TypeError`.',
      '**Special properties.** `em.then` and symbol properties return `undefined`, so `await em` and `String(em)` are safe. `tags.then` and symbol properties of `tags` return `undefined` too. A bad tag name fails when the element is created, with `InvalidCharacterError` from the browser.',
      '**Props.** Attributes, `class`, `style`, listeners and `ref` apply to the custom element itself.',
      '**Component props.** `css`, `shadow`, `mounted` and `unmounted` are described in [Styling](/docs/styling) and [Lifecycle](/docs/lifecycle). `field`, `name` and `disabled` are described in [Forms](/docs/forms).',
      '**One copy per page.** In 3.0.1 and earlier, a second copy of ECMact on the same page that defines a component with the same name throws a `TypeError` (#50). It is fixed in 3.0.2, and the fix needs 3.0.2 in each copy: with the first copy at 3.0.2 and the second at 3.0.1, the second still throws the `TypeError`.',
      '**Scoped registries.** Chromium 159, Firefox 159 and WebKit 27.2 of the Playwright used by the tests of ECMact have scoped custom element registries. There the second copy defines the name in a registry of its own, and both copies render. In a browser without them, the second copy throws an error that names the tag and the cause.',
      '**A prefix per copy.** In 3.0.1 or earlier, give each copy its own `prefix` with `configure`. It applies to names of one word, such as `em.Card`. A name of two words ignores the prefix, so rename it. The internal `router-outlet` cannot be renamed, so the prefix does not help for it.',
      '**What stays limited in the second copy.** Markup from `innerHTML` or the `html` prop, `tags["two-card"]` and `document.createElement` resolve through the page registry. They give the element of the first copy, also inside a shadow root of the second copy, and such an element is not filled and renders empty. `customElements.get(name)` returns the class of the first copy, and CSS selectors and `querySelector` match the elements of both copies.',
    ),
    h2('Lists'),
    p(
      '`each(items, render, options)` renders one node per item and keeps the list in step with the data. Put it among the children of any element: the nodes are placed right there, with no wrapper.',
    ),
    p(
      "The demo is a band's running order: a keyed list in a store, with a bar that adds up the minutes against the curfew. The arrows move a song, **✓** marks it as played, **×** removes it, and the form adds a song.",
    ),
    demo('setlist'),
    ol(
      'Press **↓** on **Opening drone**. The song moves below **Harbour lights**.',
      "Press `-5` four times. The bar reads `SET 26' · CURFEW 25' · OVER BY 1'`.",
    ),
    p('A keyed list in its smallest form:'),
    code(
      'ts',
      `
import { each, mount, signal, tags } from 'ecmact';

const { button, li, ul } = tags;

const todos = signal([{ id: 1, title: 'Write docs' }]);

mount(
  '#app',
  ul(
    each(todos, (todo) => li(todo.title), {
      by: (todo) => todo.id,
      empty: li('Nothing to do'),
    }),
  ),
  button(
    {
      onclick: () => {
        todos.value = [...todos.value, { id: todos.value.length + 1, title: 'Ship it' }];
      },
    },
    'Add',
  ),
);
`,
      'src/main.ts',
    ),
    p('Each press of **Add** appends a `Ship it` row.'),
    ul(
      '`items` is an array, a signal of an array, or a function that returns one. Put a new array into the signal: an array that is changed in place is not noticed.',
      '`render` receives the item and its position when the row is rendered, and returns a node.',
      '`by` gives an item its key. Without it, a string or a number is its own key and any other item is keyed by its position, so pass `by` for objects. A key used twice logs a warning, and the second item is rendered again each time the list updates.',
      '`empty` is shown while there are no items.',
      'An item that keeps its key and stays the same object keeps its node. The list adds, moves and removes nodes with as few DOM operations as possible, so reordering, removing or appending does not create the other rows again.',
      'A row that only moves keeps its focus from 3.0.1 (#34). In 3.0.0 the focus is lost.',
      'An item that is a new object under the same key gets its row rendered again, in place. Focus inside the row is restored by position, but other state of the old row, such as a scroll position, is lost.',
      'To update a row without replacing it, keep the item the same and let the row read signals. Then only the text or attribute that changed updates, and the list is not involved.',
    ),
    p(
      'The library does not virtualize: every item is a real node. For long lists, paginate or render only the rows in view.',
    ),
    p(
      'Measured in Chromium 156 on an Apple M5 with `npm run bench`. Every row is a `tr` with two `td`, kept by key with `each`; median of 7 runs, in milliseconds, including the time until the next frame:',
    ),
    table(
      ['rows', 'create', 'update 1 in 10', 'swap two', 'remove one', 'append 10%', 'clear'],
      ['1000', '13.8', '4.7', '6.5', '8.6', '12.2', '3.3'],
      ['10000', '100.5', '33.9', '20.6', '17.3', '60.4', '33.0'],
    ),
    p(
      'The numbers come from one machine and differ on others: use them to compare options, not as a promise. `BENCH_HTML=bench.html npm run bench` writes a page that runs the same benchmark in any browser, without Playwright.',
    ),
    h2('Mounting'),
    p(
      '`mount(target, ...children)` appends children to an element, given as a selector or as the element, and returns the container. It takes anything a child can be. What is already in the container stays. It throws if the selector matches nothing.',
    ),
    p('A heading mounted into `#app`, then a paragraph appended to the returned container:'),
    code(
      'ts',
      `
import { mount, tags } from 'ecmact';

const root = mount('#app', tags.h1('Hello'));

mount(root, tags.p('Appended after the heading'));
`,
      'src/main.ts',
    ),
    callout(
      'warning',
      'Use `mount` for the top of the tree, not `parent.append(...)`. Two things are resolved when elements enter the document: [context](/docs/context) lookups made in reactive functions, and the styles of [styled components](/docs/styled). The library does that when elements arrive through `mount`, an `em` component, `each`, a reactive region or a [widget](/docs/widgets). A plain `append` triggers it only when the appended tree holds an `em` component or a widget.',
    ),
    h2('Invoker commands'),
    p(
      'A button can open and close a dialog, and show and hide a popover, without a click handler. `command` names the action and `commandfor` is the id of the target. The browser does the work.',
    ),
    p(
      'ECMact writes these attributes like any other and adds no code, no feature check and no fallback for them. The props are typed, see [TypeScript](/docs/typescript).',
    ),
    p(
      '`closedby` on a `dialog` sets what closes it: `any` (a close request or a click outside), `closerequest` (a close request only, such as Esc) or `none`.',
    ),
    p('A button that opens a modal dialog, and a dialog that a button closes:'),
    code(
      'ts',
      `
import { mount, tags } from 'ecmact';

const { button, dialog, h2, p } = tags;

mount(
  '#app',
  button({ command: 'show-modal', commandfor: 'settings' }, 'Open settings'),
  dialog(
    { id: 'settings', closedby: 'closerequest' },
    h2('Settings'),
    p('Esc closes this dialog.'),
    button({ command: 'close', commandfor: 'settings' }, 'Close'),
  ),
);
`,
      'src/main.ts',
    ),
    p('The dialog closes with Esc or with **Close**. A click outside leaves it open.'),
    ul(
      '**Keywords.** `show-modal`, `close` and `request-close` act on a dialog. `show-popover`, `hide-popover` and `toggle-popover` act on a popover element (any `popover` value). `request-close` fires a `cancel` event first. Keywords are matched without regard to case.',
      '**A custom command.** A value that starts with `--` only fires a `command` event at the target. The event has `command` and `source` (the button), can be cancelled and does not bubble. Listen with the `oncommand` prop. The browsers differ in whether the event is `composed`, so do not depend on it.',
      '**A built-in command.** The `command` event fires before the action, and `preventDefault()` in a listener on the target stops it.',
      '**When nothing happens.** The click does nothing and throws nothing when the value is unknown or empty, when the target is missing or when the button is disabled.',
      '**Reactive.** `command` and `commandfor` take a signal or a function. After a change, the next click runs the new command on the new target. `null` removes the attribute, and the click does nothing.',
    ),
    p('A custom command and a listener on the target:'),
    code(
      'ts',
      `
import { mount, tags } from 'ecmact';

const { button, div } = tags;

mount(
  '#app',
  button({ command: '--refresh', commandfor: 'panel' }, 'Refresh'),
  div({
    id: 'panel',
    oncommand: (event) => console.log(event.command, event.source?.localName),
  }),
);
`,
      'src/main.ts',
    ),
    p('A click on the button logs `--refresh button`.'),
    ul(
      "**Trap, a button in a form.** A button in a form with no `type` neither submits the form nor runs the command. Write `type: 'button'` and the command runs.",
      '**Trap, shadow roots.** `commandfor` finds its target in the same tree as the button. Inside one shadow root it works. From a button in a shadow root to an element of the document it does nothing.',
    ),
    p('A button in a form that runs its command:'),
    code(
      'ts',
      `
import { mount, tags } from 'ecmact';

const { button, dialog, form } = tags;

const page = form(
  button({ type: 'button', command: 'show-modal', commandfor: 'help' }, 'Help'),
  dialog({ id: 'help' }, 'Help text'),
);

mount('#app', page);
`,
      'src/main.ts',
    ),
    p(
      'A browser without the feature ignores the attributes, and the button does nothing: [Limitations](/docs/limitations#invoker-attributes-and-closedby) lists the versions.',
    ),
    p('Where the button matters, check for the feature and give a click handler as the fallback:'),
    code(
      'ts',
      `
import { mount, tags } from 'ecmact';

const { button, dialog } = tags;

const settings = dialog({ id: 'settings' }, 'Settings');

const opener = button(
  'command' in HTMLButtonElement.prototype
    ? { command: 'show-modal', commandfor: 'settings' }
    : { onclick: () => settings.showModal() },
  'Open settings',
);

mount('#app', opener, settings);
`,
      'src/main.ts',
    ),
    p(
      "For `closedby` the check is `'closedBy' in HTMLDialogElement.prototype`, and the fallback is a click handler on the dialog.",
    ),
    h2('Next step'),
    p(
      'Make the values change in [Signals](/docs/signals). The [setlist](https://github.com/eternalvision/ecmact/blob/main/packages/site/src/demos/setlist.ts) shows a keyed list in a larger example.',
    ),
  ],
};
