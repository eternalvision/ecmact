import { callout, code, demo, h2, h3, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** Elements and components: the factories, props, children, events, lists and mounting. */
export const page: DocPage = {
  slug: 'components',
  title: 'Elements and components',
  summary:
    'Put elements on a page with tags, make them follow signals, wrap them in em components, render lists and mount.',
  group: 'Core',
  blocks: [
    p(
      'You will put elements on a page, make parts of them follow a signal and wrap a piece in a component with its own styles. Every example below is a whole `src/main.ts` for a project made as in [Getting started](/docs/getting-started), where `index.html` has `<div id="app"></div>`: replace the file with the example, save, and the page shows the result.',
    ),
    p(
      'There are two factories. `tags` creates plain DOM elements: `tags.button(...)` returns an `HTMLButtonElement`, with no wrapper around it. `em` creates components: custom elements with a shadow root, their own stylesheet and lifecycle hooks. Use `tags` for everything, and `em` where you need style isolation or hooks.',
    ),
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
    p(
      'The first argument is the props if it is a plain object. Everything else is children, in order. Both are optional: `p()`, `p("text")` and `p({ class: "lead" }, "text")` all work.',
    ),
    h2('Children'),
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
      'A reactive child may return text, a node, a list or nothing. That is how conditional rendering works: return the element or `null`. In the example below the button shows and hides the paragraph, and the signal `unread` is written into the last paragraph as it is.',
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
    h2('Props'),
    table(
      ['Prop', 'Meaning'],
      [
        '`class`',
        'Class names: text, a list, or an object of switches. See [Styling](/docs/styling).',
      ],
      [
        '`style`',
        'Inline styles with camelCase keys. A number is a length in pixels. See [Styling](/docs/styling).',
      ],
      [
        '`html`',
        'Markup for the content of the element: a string, or a `TrustedHTML` value. See the [security model](/docs/security).',
      ],
      ['`ref`', 'A function called once with the element, right after it is built.'],
      [
        '`bind`',
        'A signal tied to an `input`, `select` or `textarea` both ways. See [Forms](/docs/forms).',
      ],
      ['`on<event>`', 'An event listener: `onclick`, `oninput`, `onkeydown`, and so on.'],
      ['`provide`', 'Values offered to the elements below. See [Context](/docs/context).'],
      [
        '`error`',
        'A handler for errors of this element and of everything below it. See [Lifecycle](/docs/lifecycle).',
      ],
      ['anything else', 'An attribute of the element.'],
    ),
    callout(
      'note',
      'An element with `html` ignores its children, with a warning. `html` uses `innerHTML` and does not sanitize, see the [security model](/docs/security). On a page that enforces Trusted Types it takes a `TrustedHTML` value, see [Trusted Types](/docs/security#trusted-types).',
    ),
    h3('Attributes'),
    p(
      'Strings and numbers are set as they are and `true` sets an empty attribute. `false`, `null` and `undefined` remove the attribute, and any other value is skipped with a warning. Names are the HTML ones: `class`, not `className`. `value`, `checked`, `selected` and `indeterminate` are also written as DOM properties.',
    ),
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
      'Any attribute, `html`, `class`, `style` and each value inside `style` take a plain value, a signal, or a function that reads signals. The element follows the signals and updates only that attribute or style. `on<event>` handlers and `ref` are functions too, but they are never treated as reactive. In the example below the button disables itself after three clicks, and its title and opacity follow the count.',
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
      'Props are applied once, when the element is created. To change something later, write to a signal that the prop reads, or change the DOM element directly: it is an ordinary element.',
    ),
    h2('Events'),
    p(
      'A prop that starts with `on` is a listener on the element. The handler is typed with the right event. To listen in the capture phase, passively or once, pass an object with a `handler` and the options. A string is never evaluated. An error thrown by a handler goes to the `error` handler, see [Lifecycle](/docs/lifecycle). Open the console of the browser to see the example below log.',
    ),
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
    h2('Refs'),
    p(
      'A factory returns the element, so most of the time a variable is enough. `ref` helps when the element is created in the middle of a tree.',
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
    h2('Custom tags'),
    p(
      'A name with a hyphen creates an element of that name, typed as `HTMLElement`, and accepts any attribute. Use it for a custom element that is defined elsewhere, such as a [widget](/docs/widgets): ECMact does not define it for you.',
    ),
    code(
      'ts',
      `
import { mount, tags } from 'ecmact';

mount('#app', tags['x-widget']({ mode: 'compact' }, 'Hello'));
`,
      'src/main.ts',
    ),
    p('The page now holds `<x-widget mode="compact">Hello</x-widget>`.'),
    h2('Components'),
    p(
      '`em.Name(props, ...children)` registers a custom element the first time the name is used and returns an instance. The children go into an open shadow root, and the `css` prop is a stylesheet that applies only to them.',
    ),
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
      '**Valid names.** A name must match `/^[A-Za-z][A-Za-z0-9_-]*$/`, otherwise a `TypeError` is thrown. `em.then` and symbol properties return `undefined`, so `await em` and `String(em)` are safe. `tags.then` and symbol properties of `tags` return `undefined` too; a bad tag name fails when the element is created, with `InvalidCharacterError` from the browser.',
      '**Props.** Attributes, `class`, `style`, listeners and `ref` apply to the custom element itself.',
      '**Component props.** `css`, `shadow`, `mounted` and `unmounted` are described in [Styling](/docs/styling) and [Lifecycle](/docs/lifecycle). `field`, `name` and `disabled` are described in [Forms](/docs/forms).',
      '**One copy per page.** In 3.0.1 and earlier, two separate copies of ECMact on one page that define a component with the same name make the second copy throw a `TypeError` (#50). It is fixed in 3.0.2. Where the browser has scoped custom element registries (Chromium 159, Firefox 159 and WebKit 27.2 of the Playwright used by the tests of ECMact have them), the second copy defines the name in a registry of its own and both copies render. In a browser without them it throws an error that names the tag and the cause. In 3.0.1 or earlier give each copy its own `prefix` with `configure` (it applies to names of one word, such as `em.Card`; a name of two words ignores the prefix, so rename it). The fix needs 3.0.2 in each copy: with the first copy at 3.0.2 and the second at 3.0.1, the second still throws the `TypeError`. What stays a limitation in the second copy: markup from `innerHTML` or the `html` prop, `tags["two-card"]` and `document.createElement` resolve through the page registry and give the element of the first copy, also inside a shadow root of the second copy, and such an element has not been filled and renders empty; `customElements.get(name)` returns the class of the first copy, and CSS selectors and `querySelector` match the elements of both copies. The advice about `prefix` does not help for a name of two words, such as the internal `router-outlet`, which cannot be renamed.',
    ),
    h2('Lists'),
    p(
      '`each(items, render, options)` renders one node per item and keeps the list in step with the data. Put it among the children of any element: the nodes are placed right there, with no wrapper.',
    ),
    p(
      "The example below is a band's running order, a keyed list in a store. Move a song with the arrows, mark it as played, remove it or add a new one. The bar at the bottom adds up the minutes and shows how far the set runs over the curfew: press `-5` a few times to bring the curfew closer. The smallest form of the same list is next.",
    ),
    demo('setlist'),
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
    ul(
      '`items` is an array, a signal of an array, or a function that returns one. Put a new array into the signal: an array that is changed in place is not noticed.',
      '`render` receives the item and the position it had when it was rendered, and returns a node.',
      '`by` gives an item its key. Without it a string or a number is its own key and anything else is keyed by its position, so give `by` for objects. A key used twice logs a warning, and the second item is rendered anew each time.',
      '`empty` is shown while there are no items.',
      'When the list changes, an item that is still there keeps its node. Nodes are added, moved and removed with as few DOM operations as possible. A row that only moves keeps its focus from 3.0.1 (#34); in 3.0.0 the focus is lost.',
    ),
    callout(
      'note',
      'An item that is a new object under the same key gets its row rendered again, in place. Focus inside the row is restored by position, but other state of the old row, such as a scroll position, is lost. To update a row without replacing it, keep the item the same and let the row read signals.',
    ),
    ul(
      'A keyed list keeps the node of every item that is still there and only moves it, so reordering, removing or appending does not create the other rows again.',
      'A row that reads signals updates only the text or attribute that changed, without the list being involved.',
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
      'The numbers come from one machine and will differ on yours: use them to compare options, not as a promise. `BENCH_HTML=bench.html npm run bench` writes a page that runs the same benchmark in any browser, without Playwright.',
    ),
    h2('Mounting'),
    p(
      '`mount(target, ...children)` appends children to an element, given as a selector or as the element. It takes anything a child can be and returns the container. It appends: what is already in the container stays. It throws if the selector matches nothing.',
    ),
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
      'Use `mount` for the top of the tree, not `parent.append(...)`. Two things are resolved when elements enter the document: [context](/docs/context) lookups made in reactive functions, and the styles of [styled components](/docs/styled). The library does that when elements arrive through `mount`, an `em` component, `each`, a reactive region or a [widget](/docs/widgets). A plain `append` does not trigger it.',
    ),
    h2('Invoker commands'),
    p(
      'A button can open and close a dialog, and show and hide a popover, without a click handler: `command` names the action and `commandfor` is the id of the target. The browser does the work. ECMact only writes the attributes, as for any other, and adds no code for them, no feature check and no fallback; the props are typed, see [TypeScript](/docs/typescript). `closedby` on a `dialog` says what closes it: `any` (a close request or a click outside), `closerequest` (a close request only, such as Esc) or `none`. The example opens a modal dialog and closes it with a button.',
    ),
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
    ul(
      '**Keywords.** `show-modal`, `close` and `request-close` act on a dialog, `show-popover`, `hide-popover` and `toggle-popover` on an element with `popover="auto"`. `request-close` fires a `cancel` event first. Keywords are matched without regard to case.',
      '**A custom command.** A value that starts with `--` does nothing except fire a `command` event at the target. The event has `command` and `source` (the button), can be cancelled and does not bubble. Listen with the `oncommand` prop. The browsers differ in whether the event is `composed`, so do not depend on it.',
      '**A built-in command.** The `command` event fires before the action, and `preventDefault()` in a listener on the target stops it.',
      '**Nothing happens, and nothing throws,** when the value is unknown or empty, when the target is missing or when the button is disabled.',
      '**Reactive.** `command` and `commandfor` take a signal or a function. After it changes, the next click runs the new command on the new target; `null` removes the attribute and the click does nothing.',
    ),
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
    ul(
      "**Trap, a button in a form.** A button in a form with no `type` neither submits the form nor runs the command. Write `type: 'button'` and the command runs.",
      '**Trap, shadow roots.** `commandfor` finds its target in the same tree as the button. Inside one shadow root it works; from a button in a shadow root to an element of the document it does nothing.',
    ),
    code(
      'ts',
      `
import { tags } from 'ecmact';

const { button, dialog, form } = tags;

export const page = form(
  button({ type: 'button', command: 'show-modal', commandfor: 'help' }, 'Help'),
  dialog({ id: 'help' }, 'Help text'),
);
`,
    ),
    p(
      "A browser that does not have the feature ignores the attributes, and the button does nothing: [Limitations](/docs/limitations#invoker-attributes-and-closedby) lists the versions. Check for it where the button matters and give a click handler as the fallback; `'closedBy' in HTMLDialogElement.prototype` is the check for `closedby`, and its fallback is your own click handler on the dialog.",
    ),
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
    h2('Next step'),
    p(
      'Make the values change in [Signals](/docs/signals), then style the result in [Styling](/docs/styling). To see a keyed list inside a larger example, open the [setlist](/examples#setlist).',
    ),
  ],
};
