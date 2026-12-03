import { callout, code, demo, h2, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** Signals, computed values, effects and how the markup follows them. */
export const page: DocPage = {
  slug: 'signals',
  title: 'Signals',
  summary:
    'Keep a value in a signal, read it in markup and see only the text, attribute or style that depends on it change.',
  group: 'Core',
  blocks: [
    p(
      'You will keep a value in a signal, read it in markup and watch only the part of the page that depends on it change. The example below is the top plate of a camera: aperture, shutter and ISO are three signals, and the exposure value (EV) is computed from them. Press a key and look at the small counter beside each readout: it shows how many times the text of that readout was made.',
    ),
    demo('exposure'),
    p(
      'Press the `+` key of the aperture: the aperture and the EV count up to `x2`, the shutter and the ISO stay at `x1`. Switch **EV lock** on and press the aperture key again: the shutter moves the other way in the same `batch`, the EV keeps its number and its counter goes up by one, not two. The line below the EV is an `effect` that records each new value.',
    ),
    p(
      'A signal holds a value and tells whoever read it when it changes. Children and props read signals, and the DOM updates on its own: no tree is rendered again, only the text, attribute or style that depends on the value.',
    ),
    h2('The API'),
    table(
      ['Function', 'What it does'],
      [
        '`signal(value)`',
        'A value that can be read and written through `.value`. `.peek()` reads without subscribing. `.subscribe(listener)` calls a listener with the value now and again on every change.',
      ],
      [
        '`computed(fn, equals?)`',
        'A read-only value derived from other signals. It is lazy and memoized. With `equals`, an equal result keeps the old value and does not notify; such a value is recomputed as soon as a dependency changes, so that the two results can be compared.',
      ],
      [
        '`effect(fn)`',
        'Runs now and again whenever a signal it read changes. Returns a function that stops it.',
      ],
      ['`batch(fn)`', 'Groups writes: effects run once, after the last one.'],
      ['`untracked(fn)`', 'Reads signals inside `fn` without subscribing.'],
      ['`isSignal(value)`', 'A type guard for signals and computed values.'],
    ),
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
      'Open the console: it logs `Ada Lovelace` when the effect runs, then `Grace Hopper` once, because `batch` runs the effect after the second write. After `stop()` nothing is logged.',
    ),
    h2('Signals in markup'),
    p(
      'A child or a prop can be a function that reads signals. It runs again when one of them changes. You do not need `computed` for that: write the expression where it is used. A signal can also be passed as it is.',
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
      'Type in the field: the text of the heading follows, its `title` attribute follows, and its colour changes from gray to teal as soon as the name is not `world`. Nothing else is rendered again.',
    ),
    p(
      'What can be reactive is listed in [Elements and components](/docs/components). How long an element follows its signals is described in [Lifecycle](/docs/lifecycle).',
    ),
    h2('Rules'),
    ul(
      'Reading `.value` inside an effect, a computed value or a reactive function subscribes it. Reading inside `untracked`, or through `.peek()`, does not.',
      'An effect runs once immediately. Dependencies are collected anew on every run, so conditional reads work.',
      'Writing the same value (by `Object.is`) does nothing and notifies nobody.',
      'Updates are synchronous: outside a `batch`, effects and reactive children and props have run, and the DOM is up to date, when the write to a signal returns.',
      'An effect that throws surfaces the error from the write that triggered it. Every other effect still runs, and the first error is rethrown at the end.',
      'An effect that keeps triggering itself is stopped with an error (`effect did not settle`) after 10 000 runs in one flush.',
      'An effect created inside the `mounted` hook of a component, or inside the `render` of a widget, is stopped for you when the element leaves the document.',
    ),
    callout(
      'warning',
      'The function of an effect must return nothing or a cleanup function. The cleanup runs before the next run and when the effect is stopped. An arrow function with an expression body returns the value of the expression: `effect(() => (total.value = price.value * 2))` returns a number. Use a block body: `effect(() => { total.value = price.value * 2; })`.',
    ),
    callout(
      'tip',
      'A signal that holds an object changes only when you assign a new object. Replace instead of mutating: `list.value = [...list.value, item]`.',
    ),
    h2('Equality for derived values'),
    p(
      'A `computed` normally notifies its readers whenever a dependency changed. Pass `equals` and a result that is equal to the previous one is dropped, so a selector over a big object does not wake up readers for unrelated changes. The store builds `select` on this.',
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
      'The console shows `position { x: 0, y: 0 }` once, nothing for the `pressed` change, which `position` does not read, and `position { x: 5, y: 0 }` for the change of `x`. `shallow` compares objects one level deep.',
    ),
    h2('Next step'),
    p(
      'Learn what else can be reactive and how a list follows an array in [Elements and components](/docs/components), or keep shared state in a [store](/docs/state). To see signals in a larger example, open the [setlist](/examples#setlist).',
    ),
  ],
};
