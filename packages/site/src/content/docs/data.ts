import { callout, code, h2, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** resource() and api.resource(): async data with loading and error states. */
export const page: DocPage = {
  slug: 'data',
  title: 'Data fetching',
  summary:
    'Show the result of a request in the markup with resource(): data, error and loading that the page follows, and a stale answer never wins.',
  group: 'Application',
  blocks: [
    p(
      'You show the result of a request in the markup and keep it right while the input changes: the page says `Loading...`, then shows the data or the error, and a slow answer to an old request never replaces a newer one. To see it, open the [Ferry departures](/examples#departures) example and switch harbours quickly: the board shows only the harbour you chose last.',
    ),
    p(
      'A resource runs a request and exposes `data`, `error` and `loading` as plain properties. Read them in a reactive function and the markup follows the request. When a signal that the request depends on changes, the request runs again and the one in flight is aborted, so a slow answer can never overwrite a fresh one.',
    ),
    h2('From the HTTP client'),
    p(
      '`api.resource(url, config?)` is a resource fed by a GET of the [HTTP client](/docs/http). The URL is text, or a function that reads signals. Put this complete file in `src/main.ts` of an app with `<div id="app"></div>`: it shows `Loading...`, then `Page 1` and the names of the users, and `Next page` loads the next page of users.',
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
      'The second argument is the config of the request, such as `params` and `headers`, plus `initial`. The resource sets `url` and `signal` itself. A `retry` in that config works as in the [HTTP client](/docs/http#cancelling-timeouts-and-retries), including its pause, which an abort of the `signal` ends at once (#74, fixed on main for 3.1.1, not released yet).',
    ),
    h2('From any async function'),
    p(
      '`resource(fetcher, options?)` works with any function that returns a value or a promise. The fetcher receives `{ signal }`, an `AbortSignal` for that request. Put this complete file in `src/main.ts`: it shows `Loading...`, then the name of the user; `Next user` loads another user, and `Reload` asks for the same one again. `fetch` does not fail on a 404, so the fetcher throws for a status that is not ok, and the page shows `Failed`.',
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
      '`data`, `error` and `loading` are read without `.value`. Reading one inside a reactive function, an effect or a computed value follows it.',
      'Signals read **before** the first `await` are dependencies. Read them early, as `id.value` above. To read one without following it, use `peek()`: the [departures board](/examples#departures) reads the state of the sea like that, so switching it does not reload the board.',
      'A new request clears `error` and keeps the old `data` until the answer arrives.',
      'A resource created inside the `mounted` hook of a component, or inside the `render` of a widget, is disposed when the element leaves the document. Anywhere else it lives until you call `dispose()`.',
      'Fixed in 3.0.2 (#63): in 3.0.1 and earlier the previous request is aborted while the resource is following its signals. A signal that an `abort` listener reads becomes a dependency, and a write to it can run the fetcher again and again. In 3.0.1 or earlier read signals in such a listener with `peek()`, as the departures board does.',
    ),
    callout(
      'tip',
      'Pass the `AbortSignal` on to `fetch`. Without it the old request still runs to the end; its result is ignored either way.',
    ),
    h2('Next step'),
    p(
      'Learn the client that feeds `api.resource`, with interceptors, errors and retries: [HTTP client](/docs/http). Keep what you loaded in a store that survives a reload: [State management](/docs/state). Switch harbours on the [Ferry departures](/examples#departures) board.',
    ),
  ],
};
