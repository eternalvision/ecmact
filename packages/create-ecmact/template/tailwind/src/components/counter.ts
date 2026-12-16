import { em, signal, tags } from 'ecmact';

/**
 * A button that counts its clicks, styled with Tailwind utility classes. The colors come from the
 * CSS variables in `styles.css`, so the button follows the light and the dark color scheme.
 *
 * @returns The counter component.
 */
export const Counter = () => {
  const count = signal(0);
  return em.Counter(
    { class: 'inline-block' },
    tags.button(
      {
        type: 'button',
        class:
          'cursor-pointer rounded-[4px] bg-[var(--primary)] px-[1.1rem] py-[0.65rem] font-medium leading-[1.2] text-[var(--on-primary)] hover:bg-[var(--primary-hover)] active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus)]',
        onclick: () => count.value++,
      },
      () => `Count: ${count.value}`,
    ),
  );
};
