import { mount, signal, tags } from 'ecmact';

export { entryName, entryPath, markup, markupName, source } from '@site/demos/estimateSource';

/**
 * Builds the example that `source` shows, mounted into its own container instead of `#app`, so that it can run on a
 * page that already has an element with that id.
 *
 * @returns The container with the running example.
 */
export const create = () => {
  const hours = signal(1);
  const estimate = () => `$${hours.value * 49}`;
  const host = tags.div({ class: 'estimate' });
  mount(host, tags.button({ onclick: () => hours.value++ }, 'Add an hour'), tags.output(estimate));
  return host;
};
