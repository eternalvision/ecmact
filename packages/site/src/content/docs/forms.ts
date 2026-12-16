import { callout, code, demo, h2, ol, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** Form controls: two-way binding, live values and form-associated fields. */
export const page: DocPage = {
  slug: 'forms',
  title: 'Forms',
  summary:
    'Bind form controls to signals, set their live values and make fields inside components take part in a native form.',
  group: 'Core',
  blocks: [
    p(
      'Binding and live values work on plain elements made with `tags`. Fields that take part in a native `<form>` are components made with `em`.',
    ),
    h2('Two-way binding'),
    p(
      '`bind` ties an `input`, a `select` or a `textarea` to a signal both ways: the control shows the signal, and what the user enters is written to it. No `oninput` handler is needed.',
    ),
    p('A text field, a number field, a checkbox and a `select`, bound to four signals:'),
    code(
      'ts',
      `
import { mount, signal, tags } from 'ecmact';

const { input, label, option, p, select } = tags;

const name = signal('');
const age = signal(30);
const agree = signal(false);
const plan = signal('free');

mount(
  '#app',
  input({ placeholder: 'Name', bind: name }),
  input({ type: 'number', bind: age }),
  label(input({ type: 'checkbox', bind: agree }), ' I agree'),
  select({ bind: plan }, option({ value: 'free' }, 'Free'), option({ value: 'pro' }, 'Pro')),
  p(() => \`\${name.value}, \${age.value}, \${plan.value}, \${agree.value ? 'agreed' : 'not agreed'}\`),
);
`,
      'src/main.ts',
    ),
    p(
      'The last paragraph updates with every change. After `Ada` is typed into the first field, the paragraph reads `Ada, 30, free, not agreed`.',
    ),
    table(
      ['Control', 'Signal'],
      ['Text `input`, `textarea`, `select`', '`Signal<string>`'],
      ['`input` of type `checkbox`', '`Signal<boolean>`'],
      [
        '`input` of type `radio`',
        '`Signal<string>`: the button is checked when its `value` equals the signal.',
      ],
      [
        '`input` of type `number` or `range`',
        '`Signal<number>` or `Signal<string>`. While the signal holds a number, the value is read as a number, and an empty or invalid value gives `NaN`. A text `input`, a `textarea` or a `select` bound to a number reads it the same way.',
      ],
      ['`select` with `multiple`', '`Signal<string[]>`: the values of the selected options.'],
    ),
    p(
      'Text that the control already shows is not written again, so the cursor stays where the user is typing.',
    ),
    h2('Live values'),
    p(
      'Without `bind`, the props `value`, `checked`, `selected` and `indeterminate` are written as DOM properties, so they keep working after the user touches the control. An attribute alone sets only the default. The attribute is also set for `value`, `checked` and `selected`, so selectors such as `[checked]` match.',
    ),
    p('A field that shows its text in capitals, and a button that clears it:'),
    code(
      'ts',
      `
import { mount, signal, tags } from 'ecmact';

const { button, input } = tags;

const query = signal('');

mount(
  '#app',
  input({
    value: query,
    oninput: (event) => (query.value = (event.target as HTMLInputElement).value.toUpperCase()),
  }),
  button({ onclick: () => (query.value = '') }, 'Clear'),
);
`,
      'src/main.ts',
    ),
    p('The field shows what is typed in capitals, and **Clear** empties it.'),
    ul(
      'A plain value is written once, when the element is created.',
      'A signal or a function is written again when it changes.',
      'Properties are applied after the children, so a `select` can take a `value` that matches one of its options.',
    ),
    h2('Fields inside a component'),
    p(
      'A control inside a Shadow DOM does not take part in the submission or validation of the `<form>` around it. With `field: true`, a component becomes a form-associated custom element: the form sees its `name` and the value and validity of the first `input`, `select` or `textarea` inside it.',
    ),
    p(
      'The demo is a customs declaration. The passport number, the arrival date and the goods are fields, and the receipt lists what `FormData` holds.',
    ),
    demo('customs'),
    ol(
      'Press **Submit** with the passport field empty. The field is reported as invalid, and the stamp reads `REFUSED`.',
      'Type `ab123456` and press **Submit**. The stamp reads `CLEARED`, and the receipt shows `passport=ab123456` and `arrival=2026-11-21`.',
      'Tick **Seeds** and press **Submit**. The receipt gains `goods=seeds`.',
      'Tick **Nothing to declare** and press **Submit**. The goods are disabled with their fieldset, and the receipt has no `goods` line.',
      'Tick **In transit: no arrival date** and press **Submit**. The disabled date is left out, and the receipt has no `arrival` line.',
      'Press **Reset**. The fields return to their defaults, every box is unticked, and the stamp and the receipt disappear.',
    ),
    p('A sign-up form with an email field and a checkbox field, logging what the form holds:'),
    code(
      'ts',
      `
import { em, mount, tags } from 'ecmact';

const { button, form, input, label } = tags;

const email = em.EmailField(
  { field: true, name: 'email', css: 'input { padding: 8px; }' },
  input({ type: 'email', required: true }),
);

const agree = em.AgreeField({ field: true, name: 'agree' }, input({ type: 'checkbox', value: 'yes' }));

mount(
  '#app',
  form(
    {
      onsubmit: (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget as HTMLFormElement);
        console.log(Object.fromEntries(data));
      },
    },
    email,
    label(agree, ' I agree'),
    button('Sign up'),
  ),
);
`,
      'src/main.ts',
    ),
    ol(
      'Press **Sign up** with the email field empty. The browser reports the field, and `onsubmit` does not run.',
      'Type an address, tick the box and press **Sign up**. The console shows an object with `email` and `agree: "yes"`.',
      'Untick the box and press **Sign up** again. The object has `email` only.',
    ),
    ul(
      '`name` and `disabled` are props of the component. They are set on the custom element, where forms look for them.',
      'Constraints such as `required`, `pattern` and `minlength` are evaluated on the control inside, and the form reports them as for a native control.',
      'A checkbox or a radio contributes its value only while checked.',
      'A multiple `select` contributes every selected option.',
      '`form.reset()` puts the control back to its default.',
      'A disabled `<fieldset>` disables the field.',
      'A control with `bind` tells the field when the signal changed it, so the form always has the current value.',
      'From 3.0.1 (#31), a disabled inner control is left out of submission and validation. In 3.0.0 it is still sent.',
      'The `disabled` prop of the component updates the field automatically. After setting `control.disabled` directly, dispatch a bubbling `change` event on the control to sync the form.',
      'From 3.0.2, a field with a shadow root delegates focus: `field.focus()` and a click on its non-focusable content focus the first focusable element inside. A `tabindex` on the field is not a tab stop of its own (#61). In 3.0.1 and earlier, `field.focus()` does nothing.',
      'In 3.0.1 and earlier, `form.reportValidity()` in Firefox logs "The invalid form control ... is not focusable" for an invalid field of a component with a shadow root. In Firefox 159 the focus still moved to the inner input. This is fixed in 3.0.2 (#61).',
    ),
    callout(
      'note',
      '`field` needs `ElementInternals`. A `<label for>` cannot name the control inside a shadow root. Put the component inside the `<label>` instead, or give the component the `id` that `for` names: a click on the label is forwarded to the control. `aria-label` works too. A component with `shadow: false` and plain elements need none of this, because their controls are already in the form.',
    ),
    h2('Next step'),
    p(
      'Open the [customs declaration](https://github.com/eternalvision/ecmact/blob/main/packages/site/src/demos/customs.ts) to see how a larger form works, or send collected values with the [HTTP client](/docs/http).',
    ),
  ],
};
