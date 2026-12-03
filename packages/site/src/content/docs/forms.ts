import { callout, code, demo, h2, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** Form controls: two-way binding, live values and form-associated fields. */
export const page: DocPage = {
  slug: 'forms',
  title: 'Forms',
  summary:
    'Bind form controls to signals, set their live values, and make fields inside components take part in a native form.',
  group: 'Core',
  blocks: [
    p(
      'You will tie inputs to signals, so that typing updates your data and your data updates the inputs, and then make custom fields inside a Shadow DOM take part in a native `<form>`: its submission, validation and reset. In the customs declaration below, a form of such fields refuses a wrong passport number with a stamp, clears a correct one and lists what `FormData` holds; the arrival date and the goods drop out of the form when you tick "In transit" or "Nothing to declare". The first two sections work with plain elements, the last one with components.',
    ),
    h2('Two-way binding'),
    p(
      '`bind` ties an `input`, a `select` or a `textarea` to a signal both ways: the control shows the signal, and what the user enters is written to it. No `oninput` handler is needed.',
    ),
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
        '`Signal<number>` if the signal holds a number, text otherwise. An empty field gives `NaN`.',
      ],
      ['`select` with `multiple`', '`Signal<string[]>`: the values of the selected options.'],
    ),
    p(
      'Text that the control already shows is not written again, so the cursor stays where the user is typing.',
    ),
    h2('Live values'),
    p(
      'Without `bind`, `value`, `checked`, `selected` and `indeterminate` are written as DOM properties, so they keep working after the user has interacted with the control. An attribute alone only sets the default. The attribute is still set for `value`, `checked` and `selected`, so selectors such as `[checked]` match.',
    ),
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
    ul(
      'A plain value is written once, when the element is created. A signal or a function is written again whenever it changes.',
      'Properties are applied after the children, so a `select` can take a `value` that matches one of its options.',
    ),
    h2('Fields inside a component'),
    p(
      'A control inside a Shadow DOM does not take part in the submission or validation of the `<form>` around it. Set `field: true` on the component and it becomes a form-associated custom element: the form sees its `name` and the value and validity of the first `input`, `select` or `textarea` inside it.',
    ),
    demo('customs'),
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
    ul(
      '`name` and `disabled` are props of the component: they are set on the custom element, where forms look for them. `required`, `pattern`, `minlength` and the other constraints are evaluated on the control inside, and the form reports them as for a native one.',
      'A checkbox or a radio contributes its value only while checked. A multiple `select` contributes every selected option.',
      '`form.reset()` puts the control back to its default, and a disabled `<fieldset>` disables it.',
      'A control with `bind` tells the field when the signal changed it, so the form always has the current value.',
      'From 3.0.1 (#31) a disabled inner control is omitted from submission and validation; in 3.0.0 it is still sent. The `disabled` prop updates the field automatically. After setting `control.disabled` directly, dispatch a bubbling `change` event on the control to sync the form.',
    ),
    callout(
      'warning',
      'In 3.0.1, `form.reportValidity()` in Firefox logs "The invalid form control ... is not focusable" for an invalid field of a component with a shadow root. In Firefox 159 the focus still moved to the inner input. It is fixed on main for 3.0.2 (not released) (#61). From 3.0.2 a field with a shadow root delegates focus: `field.focus()` and a click on its non-focusable content focus the first focusable element inside, and a `tabindex` on the field is not a tab stop of its own (#61). In 3.0.1 `field.focus()` does nothing.',
    ),
    callout(
      'note',
      '`field` needs `ElementInternals`. A `<label for>` cannot name the control inside a shadow root. Put the component inside the `<label>`, or give the component itself the `id` that `for` names: a click on the label is forwarded to the control. Or use `aria-label`. A component with `shadow: false` and plain elements need none of this: their controls are in the form already.',
    ),
    h2('Next step'),
    p(
      'Open the [customs declaration](/examples#customs) and leave a field wrong, or send the collected values with the [HTTP client](/docs/http).',
    ),
  ],
};
