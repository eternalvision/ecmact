import { callout, code, h2, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** Lifecycle hooks, how long elements stay subscribed to signals, error handling and development warnings. */
export const page: DocPage = {
  slug: 'lifecycle',
  title: 'Lifecycle and errors',
  summary:
    'Run code when a component joins or leaves the page, let effects clean up themselves, and route errors to a handler.',
  group: 'Core',
  blocks: [
    p(
      'A component made with `em` has two hooks, `mounted` and `unmounted`. They are props, so they sit next to the rest of the component, and each receives the component itself. Plain elements made with `tags` have no hooks.',
    ),
    table(
      ['Hook', 'When it runs'],
      [
        '`mounted(host)`',
        'Every time the component is connected to a document. It may return a cleanup function.',
      ],
      [
        '`unmounted(host)`',
        'Every time the component is disconnected, after the cleanup that `mounted` returned.',
      ],
    ),
    p('A clock that starts a timer on mount, stops it on unmount and logs a line:'),
    code(
      'ts',
      `
import { em, mount, signal, tags } from 'ecmact';

const { output } = tags;

const time = signal(new Date().toLocaleTimeString());

const clock = em.Clock(
  {
    mounted: () => {
      const timer = setInterval(() => (time.value = new Date().toLocaleTimeString()), 1000);
      return () => clearInterval(timer);
    },
    unmounted: () => console.log('the clock left the page'),
  },
  output(time),
);

mount('#app', clock);

setTimeout(() => clock.remove(), 5000);
`,
      'src/main.ts',
    ),
    p(
      'The clock ticks every second. After five seconds it is removed: the timer stops, and the console shows `the clock left the page`.',
    ),
    h2('Effects and resources clean up themselves'),
    p(
      'An `effect` or a [resource](/docs/data) created inside `mounted` stops when the component is disconnected, so `mounted` returns nothing for them. A cleanup function is needed only for what the library does not know about: timers, observers and listeners on `window`.',
    ),
    p('A component whose effect writes the tab title from a counter:'),
    code(
      'ts',
      `
import { effect, em, mount, signal, tags } from 'ecmact';

const { button } = tags;

const unread = signal(0);

const inbox = em.Inbox(
  {
    mounted: () => {
      effect(() => {
        document.title = \`\${unread.value} unread\`;
      });
    },
  },
  button({ onclick: () => unread.value++ }, 'New message'),
);

mount('#app', inbox);
`,
      'src/main.ts',
    ),
    p('The tab title reads `0 unread` and goes up with each click on **New message**.'),
    p('The `render` function of a [widget](/docs/widgets) works the same way.'),
    h2('Leaving and coming back'),
    ul(
      'A component that leaves the document is unsubscribed from its signals, together with everything inside it.',
      'When it comes back, its reactive children and props run once to catch up, and `mounted` runs again.',
      'A component that is moved is disconnected and connected at once. The cleanup, `unmounted` and `mounted` run, and the component stays subscribed in between.',
      'The nodes that a reactive child or `each` takes out of the page are unsubscribed too.',
    ),
    callout(
      'warning',
      'A plain element taken out of the document by hand, for example with `element.remove()`, stays subscribed to its signals: it still updates, and the signals keep it in memory. To take a part of the page out, return it from a reactive child, such as `() => (open.value ? panel : null)`, or put it inside a component.',
    ),
    h2('Handling errors'),
    p(
      'A failing listener or hook does not break the page and does not disappear. An error thrown by an event listener or a hook goes to the nearest `error` prop. The lookup starts at the element itself and goes up through the elements above it, across shadow roots. `error` works on any element. Without one, the error goes to `configure({ onError })`. With no handler at all, the error is rethrown, as if there were no error handling.',
    ),
    p(
      'The handler receives the error and `{ element, phase, event }`: the element with the listener or the component with the hook, the phase and, for the `event` phase, the event name. The phase says where the error comes from:',
    ),
    table(
      ['Phase', 'Source'],
      ['`event`', 'A listener passed as an `on<event>` prop.'],
      ['`mounted`', 'The `mounted` hook.'],
      ['`cleanup`', 'The function that `mounted` returned.'],
      ['`unmounted`', 'The `unmounted` hook.'],
    ),
    p('A global handler, a handler on a section and a button that throws:'),
    code(
      'ts',
      `
import { configure, mount, tags } from 'ecmact';

const { button, section } = tags;

configure({
  onError: (error, info) => console.error(info.phase, info.element.localName, error),
});

mount(
  '#app',
  section(
    { error: (error, { phase, event }) => console.warn(\`\${phase} \${event ?? ''}\`, error) },
    button(
      {
        onclick: () => {
          throw new Error('This goes to the section');
        },
      },
      'Break',
    ),
  ),
);
`,
      'src/main.ts',
    ),
    p(
      'A click on **Break** makes the section handler log `event click` and the error. The global `onError` stays silent, because the handler closest to the element wins.',
    ),
    ul(
      'A handled error does not stop later steps: `unmounted` still runs after a failing cleanup.',
      'If the handler throws, that error propagates.',
      'An error in `cleanup` or `unmounted` goes to the nearest `error` handler that was in place while the component was in the document, also after `remove()`.',
      'When a component is moved to another parent, `cleanup` and `unmounted` use the handler of the old place, and `mounted` uses the handler of the new place.',
      'In 3.0.1 and earlier, an `error` handler on an ancestor does not receive these two phases after `remove()`. They go to `configure({ onError })` or are rethrown, so put the handler on the component itself.',
      'In 3.0.1, a move to another parent sends both phases to the handler of the new place. Both problems are fixed in 3.0.2 (#64).',
    ),
    callout(
      'note',
      'Only these synchronous errors are caught. A rejected promise of an `async` handler is not seen, so handle it inside the handler. An error in a reactive child or prop, or in `ref`, is not passed to the handler either. It is thrown where the element is created, or from the write to the signal that made the function run again.',
    ),
    h2('Warnings'),
    p(
      'ECMact writes a warning with `console.warn` for usage that is almost certainly a mistake. Each distinct message is logged once, and every message starts with `ecmact: `. The table lists all of them; `x` stands for the name or the value in question.',
    ),
    table(
      ['Message', 'Cause'],
      [
        '`attribute "x" was ignored, object values cannot be set`',
        'An attribute is an object or another value that cannot be set (the type of the value stands in place of `object`).',
      ],
      [
        '`style "x" was ignored, object values cannot be set`',
        'A style value is not a string or a number.',
      ],
      [
        '`handler "onclick" is not a function and was ignored`',
        'An `on*` prop is neither a function nor an object with a `handler` function.',
      ],
      ['`children are ignored when html is set`', 'An element got both `html` and children.'],
      [
        '`css is ignored when shadow is false`',
        '`css` was passed to a light DOM component or widget.',
      ],
      [
        '`duplicate key "x" in each`',
        'Two items of a list have the same key. The second one is still rendered.',
      ],
      [
        '`a styled rule was ignored, the browser cannot parse it: ...`',
        'The CSS of a styled component is not valid for the browser.',
      ],
      [
        '`"x" is already defined by another class, a scoped registry is used for this copy`',
        'A component name is already held in the page registry by another copy of the library or by other code, so this copy defines it in a scoped registry.',
      ],
    ),
    p(
      '`undefined`, `null` and `false` never warn: they switch a prop off (`disabled: isBusy && true`, `onclick: enabled ? handler : undefined`).',
    ),
    p('`configure({ warnings: false })` turns the warnings off, for example in production builds.'),
    h2('Next step'),
    p(
      'Open the [darkroom trays](https://github.com/eternalvision/ecmact/blob/main/packages/site/src/demos/darkroom.ts) example, where every hook leaves a line in a log.',
    ),
  ],
};
