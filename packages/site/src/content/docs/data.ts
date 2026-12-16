import { code, h2, ol, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** resource() and api.resource(): async data with loading and error states. */
export const page: DocPage = {
  slug: 'data',
  title: 'Data fetching',
  summary:
    'Show the result of a request in the markup with resource(): data, error and loading update the page, and a stale answer never wins.',
  group: 'Application',
  blocks: [
    p(
      'A resource runs a request and exposes `data`, `error` and `loading` as plain properties. A reactive function that reads them updates the markup as the request goes on. When a signal that the request depends on changes, the request runs again. The one in flight is aborted.',
    ),
    p(
      'The ferry departures board is a resource that reads the chosen harbour. A slow answer for a harbour that is no longer chosen is dropped:',
    ),
    ol(
      'Open the [Ferry departures](https://github.com/eternalvision/ecmact/blob/main/packages/site/src/demos/departures.ts) source in a starter project and mount the node returned by `create()`.',
      'Press **Rough sea**. The board stays as it is, and the next request takes 1.5 seconds instead of 300 ms.',
      'Press **Saltmarsh**, then **Lighthouse** right away. The board shows `Loading the board...` and then the two Lighthouse sailings only. The line at the bottom reads `requests aborted: 1`.',
    ),
    p(
      'The complete files of this page go into `src/main.ts` of an app with `<div id="app"></div>`.',
    ),
    h2('From the HTTP client'),
    p(
      '`api.resource(url, config?)` is a resource fed by a GET of the [HTTP client](/docs/http). The URL is text, or a function that reads signals.',
    ),
    p(
      'A list of users loaded with `api.resource`, a paragraph that shows the state of the request, and a button for the next page:',
    ),
    code(
      'ts',
      `
import { createHttp, each, mount, signal, tags } from 'ecmact';

interface User {
  id: number;
  name: string;
}

const { button, li, p, ul } = tags;

const api = createHttp({ baseURL: '/api' });
const page = signal(1);

const users = api.resource<User[]>(() => \`/users?page=\${page.value}\`, { initial: [] });

mount(
  '#app',
  p(() => (users.loading ? 'Loading...' : users.error ? 'Could not load' : \`Page \${page.value}\`)),
  ul(each(() => users.data ?? [], (user) => li(user.name), { by: (user) => user.id })),
  button({ onclick: () => page.value++ }, 'Next page'),
);
`,
      'src/main.ts',
    ),
    p(
      'The paragraph shows `Loading...`, then `Page 1`, and the list shows the names of the users. **Next page** loads the next page of users.',
    ),
    p(
      'The second argument is the config of the request, such as `params` and `headers`, plus `initial`. The resource sets `url` and `signal` itself. A `retry` in that config works as in the [HTTP client](/docs/http#cancelling-timeouts-and-retries), including its pause: an abort of the `signal` ends the pause at once (#74, fixed in 3.1.1).',
    ),
    h2('From any async function'),
    p(
      '`resource(fetcher, options?)` works with any function that returns a value or a promise. The fetcher receives `{ signal }`, an `AbortSignal` for that request.',
    ),
    p(
      'A user loaded with `fetch`. `fetch` does not fail on a 404, so the fetcher throws for a status that is not ok:',
    ),
    code(
      'ts',
      `
import { mount, resource, signal, tags } from 'ecmact';

const { button, div } = tags;

const id = signal(1);

const user = resource<{ name: string }>(async ({ signal: aborted }) => {
  const response = await fetch(\`/api/users/\${id.value}\`, { signal: aborted });
  if (!response.ok) throw new Error(\`HTTP \${response.status}\`);
  return (await response.json()) as { name: string };
});

mount(
  '#app',
  div(() => (user.loading ? 'Loading...' : user.error ? 'Failed' : user.data?.name)),
  button({ onclick: () => id.value++ }, 'Next user'),
  button({ onclick: () => user.refetch() }, 'Reload'),
);
`,
      'src/main.ts',
    ),
    p(
      'The page shows `Loading...`, then the name of the user, or `Failed` when the fetcher throws. **Next user** loads another user, and **Reload** asks for the same one again.',
    ),
    p(
      'Pass the `AbortSignal` on to `fetch`, as the fetcher above does. Without it the old request still runs to the end, and its result is ignored either way.',
    ),
    h2('The resource'),
    table(
      ['Member', 'Description'],
      ['`data`', 'The latest result, or `initial`, or `undefined` before the first one.'],
      ['`error`', 'The reason of the latest failure, `undefined` otherwise.'],
      ['`loading`', '`true` while a request is in flight.'],
      ['`refetch()`', 'Runs the fetcher again.'],
      ['`mutate(value)`', 'Sets the data by hand and clears the error, for optimistic updates.'],
      ['`dispose()`', 'Stops reacting, aborts the request in flight and ignores late results.'],
    ),
    ul(
      '`data`, `error` and `loading` are read without `.value`. A reactive function, an effect or a computed value that reads one is subscribed to it.',
      'Signals read **before** the first `await` are dependencies. Read them early, as `id.value` above. To read one without subscribing to it, use `peek()`: the [departures board](https://github.com/eternalvision/ecmact/blob/main/packages/site/src/demos/departures.ts) reads the state of the sea like that, so switching it does not reload the board.',
      'A new request clears `error` and keeps the old `data` until the answer arrives.',
      'A resource created inside the `mounted` hook of a component, or inside the `render` of a widget, is disposed when the element leaves the document. Anywhere else it lives until `dispose()` is called.',
      'Fixed in 3.0.2 (#63): in 3.0.1 and earlier the previous request is aborted while the resource is reading its signals. A signal that an `abort` listener reads becomes a dependency, and a write to it can run the fetcher again and again. In 3.0.1 or earlier read signals in such a listener with `peek()`, as the departures board does.',
    ),
    h2('Next step'),
    p(
      'The [HTTP client](/docs/http) covers the interceptors, errors and retries behind `api.resource`. To keep what was loaded across a reload, put it in a store: [State management](/docs/state).',
    ),
  ],
};
