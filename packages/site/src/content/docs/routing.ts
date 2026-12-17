import { callout, code, h2, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** The router: routes, outlet, links, nested routes, guards and lazy views. */
export const page: DocPage = {
  slug: 'routing',
  title: 'Routing',
  summary: 'History API routing with an outlet, links, nested routes, guards and lazy views.',
  group: 'Application',
  blocks: [
    p(
      '`createRouter` maps URLs to views through the History API. The location is a signal, so reactive functions and effects can read it. The router is tree-shakeable: it is in the bundle only when imported.',
    ),
    p(
      'The examples titled `src/main.ts` are whole files: each goes into the entry module, and the page needs `<div id="app"></div>`.',
    ),
    p(
      'A small app with a home route, a route with a parameter, a wildcard route and a view for unknown addresses:',
    ),
    code(
      'ts',
      `
import { createRouter, mount, tags } from 'ecmact';

const { h1, nav, p } = tags;

const router = createRouter({
  routes: [
    { path: '/', view: () => h1('Home') },
    { path: '/users/:id', view: ({ params }) => h1(\`User \${params.id}\`) },
    { path: '/files/*', view: ({ params }) => p(params['*']) },
  ],
  notFound: () => h1('Not found'),
});

mount(
  '#app',
  nav(router.link({ to: '/' }, 'Home'), ' ', router.link({ to: '/users/1' }, 'User 1')),
  router.outlet(),
);
`,
      'src/main.ts',
    ),
    p(
      'The links switch the heading between `Home` and `User 1`. An unknown address shows `Not found`.',
    ),
    h2('Routes'),
    table(
      ['Pattern', 'Matches', '`params`'],
      ['`/`', 'The root', '`{}`'],
      ['`/users/:id`', '`/users/42`, one segment per parameter, decoded', "`{ id: '42' }`"],
      ['`/files/*`', '`/files` and everything below it', "`{ '*': 'a/b.txt' }`"],
      ['`*`', 'Any path, as a catch-all', "`{ '*': 'a/b' }`"],
    ),
    ul(
      'The first matching route wins, so put the specific routes before a `*`.',
      'A `view` receives `path`, `params`, `query` (a `URLSearchParams`), `hash` and the `router`. It returns a node or a promise of one.',
      'A promise is how code splitting works. While it is pending, the outlet keeps what it shows, and a result that arrives after the route changed is dropped.',
    ),
    p(
      'A route whose view is loaded on demand from `src/settings.ts`, which exports `settingsView`:',
    ),
    code(
      'ts',
      `
import { createRouter, tags } from 'ecmact';

const { h1 } = tags;

const router = createRouter({
  routes: [
    { path: '/', view: () => h1('Home') },
    { path: '/settings', view: async () => (await import('./settings')).settingsView() },
  ],
});
`,
      'src/router.ts, excerpt',
    ),
    p('A bundler loads `src/settings.ts` as a separate chunk on the first visit to `/settings`.'),
    h2('The outlet, links and navigation'),
    ul(
      '`router.outlet(props?)` returns a `<router-outlet>` component that shows the view of the current route. It renders into the light DOM, so the CSS of the page styles the views.',
      '`router.link({ to, replace?, ...props }, ...children)` returns a real `<a>` with an `href`, so middle click and copy link work. A plain left click navigates without a page load. The browser handles modifier keys, other buttons, `target`, `download` and other origins.',
      'The link gets `aria-current="page"` while its path is the current one.',
      '`router.navigate(to, { replace, scroll })` returns a promise of whether the navigation happened. Without async guards the location is already updated when it returns. It scrolls to the top unless `scroll` is `false`.',
      '`router.back()` and `router.forward()` move through the history. `router.dispose()` stops listening to `popstate`.',
      '`router.location` is a signal of the current path, query and hash. `router.match` is a signal of the route that matches, or `undefined`.',
      '`base` serves the app from a sub-path: `createRouter({ base: "/app", routes })`.',
      'There are no transitions, no scroll restoration and no route-level data loading.',
    ),
    callout(
      'note',
      'Only history mode is supported. The server must answer unknown paths with `index.html` (the default of Vite and of most hosts with an SPA fallback).',
    ),
    p(
      'A paragraph with the current path, the outlet below it, and a navigation by code to `/search?q=signals`:',
    ),
    code(
      'ts',
      `
import { createRouter, mount, tags } from 'ecmact';

const { h1, p } = tags;

const router = createRouter({
  routes: [
    { path: '/', view: () => h1('Home') },
    { path: '/search', view: ({ query }) => h1(\`Results for \${query.get('q') ?? ''}\`) },
  ],
});

mount(
  '#app',
  p(() => \`You are at \${router.location.value.path}\`),
  router.outlet({ class: 'view' }),
);

await router.navigate('/search?q=signals');
`,
      'src/main.ts',
    ),
    p('The paragraph reads `You are at /search` and the heading reads `Results for signals`.'),
    h2('Nested routes'),
    p(
      'A route with `children` is a layout. Its path is a prefix and the paths of its children are relative. A layout never matches alone, so a child with an empty path serves as the index. The view of the layout places the child with `router.outlet()`.',
    ),
    p('A `/users` layout with an index route and a route with a parameter:'),
    code(
      'ts',
      `
import { createRouter, mount, tags } from 'ecmact';

const { h1, p, section } = tags;

const router = createRouter({
  routes: [
    {
      path: '/users',
      view: () => section(h1('Users'), router.outlet()),
      children: [
        { path: '', view: () => p('Pick a user') },
        { path: ':id', view: ({ params }) => p(\`User \${params.id}\`) },
      ],
    },
  ],
});

mount('#app', router.outlet());
`,
      'src/main.ts',
    ),
    p(
      'A layout is kept while only its child changes. It is rebuilt when the route outside it changes or a parameter in its own part of the path does.',
    ),
    h2('Guards'),
    p(
      'A guard runs before a navigation commits. It receives where the navigation goes and where it comes from. It returns `true` or nothing to proceed, `false` to cancel, or a path to redirect there, and it may be asynchronous.',
    ),
    p(
      'A session signal, a `beforeEach` guard that sends `/admin` to `/login` while nobody is signed in, and a `beforeEnter` guard on `/admin`:',
    ),
    code(
      'ts',
      `
import { createRouter, mount, signal, tags } from 'ecmact';

const { h1 } = tags;

const session = signal<{ admin: boolean } | null>(null);

const router = createRouter({
  beforeEach: (to) => (to.path.startsWith('/admin') && !session.value ? '/login' : true),
  routes: [
    { path: '/', view: () => h1('Home') },
    { path: '/admin', view: () => h1('Admin'), beforeEnter: () => session.value?.admin || '/' },
    { path: '/login', view: () => h1('Sign in') },
  ],
});

mount('#app', router.outlet());

if (await router.navigate('/admin')) console.log('navigated');
`,
      'src/main.ts',
    ),
    p(
      'Nobody is signed in, so the visit to `/admin` is redirected and the page shows `Sign in`. `navigate` still resolves to `true`, because the redirect itself happened, and the console shows `navigated`. With `session.value = { admin: true }` set before the call, `/admin` opens.',
    ),
    ul(
      '`beforeEach` runs first, then the `beforeEnter` of every route in the chain, outermost first.',
      'Guards also run for the first location and for back and forward. A guard that cancels on back puts the old URL back; one that redirects replaces the entry.',
      'Guards run only for a URL on the page origin. A URL whose origin is not the page origin, such as another site or a `javascript:` URL, goes to the browser at once and no guard runs. To block it, check the URL before calling `navigate`.',
      'More than ten redirects in a row throw an error.',
    ),
    callout(
      'warning',
      'Guards are a user-interface convenience, not security: the client can always bypass them. Check permissions on the server.',
    ),
    h2('A whole app with ECMact'),
    p(
      'The router, a store and the HTTP client come from `ecmact` and run on the same signals. This whole file shows them together: a cart button that reads the store, and a route that reads a resource from the client.',
    ),
    code(
      'ts',
      `
import { createHttp, createRouter, createStore, mount, tags } from 'ecmact';

const api = createHttp({ baseURL: '/api', retry: 2 });
const cart = createStore({ count: 0 }, (set) => ({
  add: () => set((state) => ({ count: state.count + 1 })),
}));

const router = createRouter({
  routes: [
    { path: '/', view: () => tags.h1('Shop') },
    {
      path: '/products',
      view: () => {
        const products = api.resource('/products');
        return tags.p(() => (products.loading ? 'Loading...' : 'Loaded'));
      },
    },
  ],
});

mount(
  '#app',
  tags.button({ onclick: cart.add }, () => \`Cart (\${cart.count})\`),
  router.outlet(),
);
`,
      'src/main.ts',
    ),
    p(
      'The button counts the clicks, `/` shows `Shop`, and `/products` shows `Loading...` and then `Loaded` when the request to `/api/products` ends. See [State](/docs/state) and [HTTP client](/docs/http).',
    ),
    h2('Next step'),
    p(
      'The [pocket atlas](/examples#atlas) is an island with a page per place, built with nested routes, a guard and a lazy view. [Components](/docs/components) covers the views that routes show.',
    ),
  ],
};
