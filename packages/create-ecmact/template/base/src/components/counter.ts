import { em, signal, tags } from 'ecmact';

/**
 * A button that counts its clicks. The label is a function that reads a signal, so it updates by itself.
 *
 * @returns The counter component.
 */
export const Counter = () => {
  const count = signal(0);
  return em.Counter(
    { class: 'counter' },
    tags.button(
      { type: 'button', class: 'button', onclick: () => count.value++ },
      () => `Count: ${count.value}`,
    ),
  );
};
