import { em, signal, tags } from 'ecmact';

const counterCss = `
  button {
    padding: 0.65rem 1.1rem;
    border: 0;
    border-radius: 4px;
    background: var(--primary);
    color: var(--on-primary);
    font: inherit;
    font-weight: 500;
    line-height: 1.2;
    cursor: pointer;
  }
  button:hover {
    background: var(--primary-hover);
  }
  button:active {
    transform: translateY(1px);
  }
  button:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 3px;
  }
`;

/**
 * A button that counts its clicks. The label is a function that reads a signal, so it updates by itself.
 *
 * @returns The counter component.
 */
export const Counter = () => {
  const count = signal(0);
  return em.Counter(
    { css: counterCss },
    tags.button({ type: 'button', onclick: () => count.value++ }, () => `count is ${count.value}`),
  );
};
