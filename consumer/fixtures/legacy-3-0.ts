// The code of the 3.0 documentation (README of v3.0.0), compiled as a consumer compiles it.
// It is not edited by later stories: it is the proof that an upgrade within 3.x keeps 3.0 code compiling.
import {
  computed,
  createStore,
  em,
  mount,
  signal,
  styled,
  tags,
  type Child,
  type Component,
  type ComponentProps,
  type Props,
} from 'ecmact';

const { a, article, button, div, h1, h2, input, li, p, section, ul } = tags;

// First elements
const count = signal(0);

mount(
  '#app',
  h1('Hello, ECMact'),
  button({ onclick: () => count.value++ }, () => `Clicked ${count.value} times`),
);

// Elements and children
export const card = article(
  { class: 'card' },
  h2('ECMact'),
  p('Reactive interfaces on the DOM.'),
  a({ href: '/docs/getting-started' }, 'Read the docs'),
);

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

// Attributes and reactive props
export const email = input({
  type: 'email',
  placeholder: 'you@example.com',
  required: true,
  'aria-label': 'Email',
  'data-testid': 'email',
});

mount(
  '#app',
  button(
    {
      disabled: () => count.value >= 3,
      title: () => `${3 - count.value} clicks left`,
      style: { opacity: () => (count.value >= 3 ? 0.5 : 1) },
      onclick: () => count.value++,
    },
    'Click me, three times at most',
  ),
);

// Classes
const done = signal(false);
const urgent = true;

mount(
  '#app',
  ul(
    li({ class: 'todo' }, 'Plain text'),
    li({ class: ['todo', urgent && 'urgent'] }, 'A list'),
    li(
      { class: ['todo', { done }], onclick: () => (done.value = !done.value) },
      'An object of switches inside a list',
    ),
    li({ class: () => (done.value ? 'todo done' : 'todo') }, 'A function'),
  ),
);

// Inline styles
const size = signal(120);

mount(
  '#app',
  input({ type: 'range', min: 40, max: 240, bind: size }),
  div({
    style: {
      width: size,
      height: () => size.value / 2,
      borderRadius: 12,
      opacity: 0.9,
      background: 'teal',
      '--gap': 4,
    },
  }),
);

// Events
export const search = input({
  oninput: (event) => console.log((event.target as HTMLInputElement).value),
  onkeydown: (event) => {
    if (event.key === 'Enter') console.log('submit');
  },
});

export const area = div({
  onwheel: { handler: (event) => console.log(event.deltaY), passive: true },
  onclick: { handler: () => console.log('first click only'), once: true },
});

// Refs
let field!: HTMLInputElement;

mount(
  '#app',
  input({ ref: (element) => (field = element) }),
  button({ type: 'button', onclick: () => field.focus() }, 'Focus the field'),
);

// Custom tags
export const widgetTag = tags['x-widget']({ mode: 'compact' });

// Components
export const userCard: Component = em.UserCard(
  {
    css: `
      :host { display: block; padding: 16px; border: 1px solid #d0d7e2; border-radius: 12px; }
      h2 { margin: 0; }
    `,
  },
  h2('Ada Lovelace'),
  p('Engineer'),
);

export const lightCard = (props: ComponentProps, ...children: Child[]) =>
  em.LightCard({ shadow: false, ...props }, ...children);

// Signals, computed values and a store
const first = signal(2);
export const doubled = computed(() => first.value * 2);

export const counter = createStore({ count: 0 }, (set) => ({
  increment: () => set((state) => ({ count: state.count + 1 })),
}));

// Styled components
const Button = styled.button<{ $primary?: boolean }>`
  padding: 8px 16px;
  border: 0;
  border-radius: 8px;
  color: white;
  background: ${(props) => (props.$primary ? '#1665e0' : '#6b7a90')};

  &:hover {
    filter: brightness(1.1);
  }
`;

mount(
  '#app',
  Button({ $primary: true, onclick: () => console.log('saved') }, 'Save'),
  Button('Cancel'),
);

// TypeScript: a reusable piece of interface typed with Props and Child
export const ExternalLink = (props: Props<'a'>, ...children: Child[]) =>
  a({ target: '_blank', rel: 'noreferrer', ...props }, ...children);

export const link = ExternalLink({ href: 'https://example.com' }, 'Example');
