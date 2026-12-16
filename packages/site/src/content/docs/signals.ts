import { callout, code, demo, h2, ol, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** Signals, computed values, effects and how the markup updates with them. */
export const page: DocPage = {
  slug: 'signals',
  title: 'Signals',
  summary:
    'A signal holds a value, and only the text, attribute or style that reads it updates when the value changes.',
  group: 'Core',
  blocks: [
    p(
      'The example is the top plate of a camera: aperture, shutter and ISO are three signals, and the exposure value (EV) is computed from them. The counter beside each readout shows how many times its text was made.',
    ),
    demo('exposure'),
    ol(
      'Press `+` next to the aperture. The counters of the aperture and the EV go to `x2`; the shutter and the ISO stay at `x1`.',
      'Switch **EV lock** on and press `+` again. The shutter moves the other way in the same `batch`, so the EV keeps its number and its counter goes up by one, not two.',
    ),
    p('An `effect` writes the line under the EV: it records each new value.'),
    h2('The API'),
    table(
      ['Function', 'What it does'],
      [
        '`signal(value)`',
        'Creates a writable signal, read and written through `.value`. `.peek()` reads without subscribing. `.subscribe(listener)` calls `listener` with the current value and again after every change, and returns a function that stops it.',
      ],
      [
        '`computed(fn, equals?)`',
        'Creates a read-only signal derived from other signals. It is lazy and memoized: the value is computed when it is read and kept until a dependency changes. When the last effect or computed value that reads it is stopped or stops reading it, it is no longer subscribed to its dependencies and computes again on the next read. With `equals`, a result equal to the previous one keeps the old value and notifies nobody. While an effect or a computed value reads it, such a signal is recomputed as soon as a dependency changes, because the two results have to be compared.',
      ],
      [
        '`effect(fn)`',
        'Runs `fn` now and again whenever a signal it read changes. Returns a function that stops it.',
      ],
      ['`batch(fn)`', 'Groups writes: effects run once, after the outermost `batch` returns.'],
      ['`untracked(fn)`', 'Runs `fn`. Signals read inside it are not subscribed to.'],
      [
        '`isSignal(value)`',
        'Checks whether a value is a signal or a computed value. A type guard.',
      ],
    ),
    p('A signal, a computed value, an effect and a batch in one file:'),
    code(
      'ts',
      `
import { batch, computed, effect, signal } from 'ecmact';

const first = signal('Ada');
const last = signal('Lovelace');
const full = computed(() => \`\${first.value} \${last.value}\`);

const stop = effect(() => {
  console.log(full.value);
});

batch(() => {
  first.value = 'Grace';
  last.value = 'Hopper';
});

stop();
`,
      'src/main.ts',
    ),
    p(
      'The console shows `Ada Lovelace` from the first run, then `Grace Hopper` once: `batch` runs the effect after the second write. After `stop()` nothing is logged.',
    ),
    h2('Signals in markup'),
    p(
      'A child or a prop can be a function that reads signals: it runs again when one of them changes. You do not need `computed` for that, write the expression where it is used. A signal can also be passed as it is:',
    ),
    code(
      'ts',
      `
import { mount, signal, tags } from 'ecmact';

const { h1, input } = tags;

const name = signal('world');

mount(
  '#app',
  h1(
    { style: { color: () => (name.value === 'world' ? 'gray' : 'teal') }, title: name },
    () => \`Hello, \${name.value}\`,
  ),
  input({ bind: name }),
);
`,
      'src/main.ts',
    ),
    p(
      'Type in the field: the heading text and its `title` attribute change with it, and the color turns from gray to teal as soon as the name is not `world`. Nothing else is rendered again.',
    ),
    p(
      'How long an element stays subscribed to its signals is described in [Lifecycle](/docs/lifecycle).',
    ),
    h2('Rules'),
    ul(
      'Reading `.value` inside an effect, a computed value or a reactive function subscribes it. Reading inside `untracked`, or through `.peek()`, does not.',
      'An effect runs once right away. Its dependencies are collected again on every run, so conditional reads work.',
      'Writing the same value (by `Object.is`) does nothing and notifies nobody.',
      'A signal that holds an object changes only when a new object is assigned. Replace, do not mutate: `list.value = [...list.value, item]`.',
      'Updates are synchronous. Outside a `batch`, when a write to a signal returns, the effects and the reactive children and props have run and the DOM is up to date.',
      'An error thrown by an effect comes out of the write that triggered it. The other effects still run, and the first error is rethrown after them.',
      'An effect that keeps triggering itself is stopped with an error (`effect did not settle`) after 10 000 runs in one flush.',
      'An effect created in the `mounted` hook of a component or in the `render` of a widget stops by itself when the element leaves the document.',
    ),
    callout(
      'warning',
      'An effect function must return nothing or a cleanup function. The cleanup runs before the next run and when the effect stops. An arrow function with an expression body returns the value of its expression: `effect(() => (total.value = price.value * 2))` returns a number. Use a block body: `effect(() => { total.value = price.value * 2; })`.',
    ),
    h2('Equality for derived values'),
    p(
      'A `computed` notifies its readers every time a dependency changes, even when the result is the same. With `equals`, a result equal to the previous one is dropped, so a selector over a large object does not wake its readers for unrelated changes. The store builds `select` on this. Here `position` ignores the `pressed` flag:',
    ),
    code(
      'ts',
      `
import { computed, effect, shallow, signal } from 'ecmact';

const pointer = signal({ x: 0, y: 0, pressed: false });

const position = computed(() => ({ x: pointer.value.x, y: pointer.value.y }), shallow);

effect(() => console.log('position', position.value));

pointer.value = { ...pointer.value, pressed: true };
pointer.value = { ...pointer.value, x: 5 };
`,
      'src/main.ts',
    ),
    p(
      'The console shows `position { x: 0, y: 0 }` once, nothing when `pressed` changes, because the new result equals the old one, and `position { x: 5, y: 0 }` when `x` changes. `shallow` compares objects one level deep.',
    ),
    h2('Next step'),
    p(
      'Lists and everything else that can be reactive are in [Elements and components](/docs/components). Shared state goes into a [store](/docs/state). The [setlist](https://github.com/eternalvision/ecmact/blob/main/packages/site/src/demos/setlist.ts) uses signals in a larger example.',
    ),
  ],
};
