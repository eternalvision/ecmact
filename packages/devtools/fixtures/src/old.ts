// the old library of AC-17, AC-69 and AC-70: a copy from npm without the hook
import { em, mount, signal, tags } from 'ecmact-3-1-2';

const count = signal(0);

mount(
  '#app',
  em.OldApp(
    {},
    tags.button({ type: 'button', onclick: () => count.value++ }, () => `count is ${count.value}`),
  ),
);
