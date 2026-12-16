// The new names of 3.2, compiled as a consumer compiles them. Each story of 3.2 adds the names it exports.
import {
  createRouter,
  defineRoute,
  match,
  show,
  signal,
  tags,
  virtualList,
  type DataContext,
  type DataRoute,
  type LoadContext,
  type Resource,
  type Route,
  type RouteContext,
  type RouterOptions,
  type VirtualListOptions,
} from 'ecmact';

interface User {
  name: string;
}
const fetchUser = (id: string, signal: AbortSignal): Promise<User> =>
  fetch(`/api/users/${id}`, { signal }).then((response) => response.json() as Promise<User>);

// Route data: the type of `data` comes from `load`, in a route and in a child.
const user = defineRoute({
  path: '/users/:id',
  load: ({ params, signal }: LoadContext) => fetchUser(params.id, signal),
  view: ({ data }) => {
    const resource: Resource<User> = data;
    return tags.p(() => resource.data?.name ?? 'loading');
  },
  children: [
    defineRoute({
      path: 'tags',
      load: () => ['a', 'b'],
      view: ({ data }) => tags.p(() => data.data?.join(', ')),
    }),
  ],
});

// A route without the helper, with and without a `load` of its own.
const plain: Route = {
  path: '/',
  load: () => 1,
  view: (context: RouteContext) => tags.p(context.path),
};

// The 3.1 shapes keep compiling.
interface PageData {
  id: number;
}
interface PageContext extends RouteContext {
  data: PageData;
}
const held = {
  path: '/held',
  view: (context: RouteContext) => tags.p(context.path),
  load: () => 0,
};

const built: RouteContext = {
  path: '/',
  query: new URLSearchParams(),
  hash: '',
  params: {},
  router: createRouter({ routes: [] }),
};

export const typed: DataRoute<User>['view'] = (context: DataContext<User>) =>
  tags.p(context.data.data?.name);
export const router = createRouter({ routes: [user, plain, held] });
// Scroll restoration is an option of the router; the 3.1 call without it still compiles.
export const restoring = createRouter({ routes: [plain], scrollRestoration: true });
export const notRestoring = createRouter({ routes: [plain], scrollRestoration: false });
// View transitions are an option of the router, of a navigation and of a link.
export const animating = createRouter({ routes: [plain], viewTransition: true });
export const notAnimating = createRouter({ routes: [plain], viewTransition: false });
export const navigated: Promise<boolean> = animating.navigate('/', { viewTransition: false });
export const linked: HTMLAnchorElement = animating.link({ to: '/', viewTransition: true }, 'home');
// The history mode is one option of the router, three string literals; the 3.1 call without it still compiles.
export const hashed = createRouter({ routes: [plain], history: 'hash' });
export const inMemory = createRouter({ routes: [plain], history: 'memory' });
export const browsing = createRouter({ routes: [plain], history: 'browser' });
export const mode: NonNullable<RouterOptions['history']> = 'hash';
export { built };
export type { PageContext };
// Conditions: `show` types the getter without the falsy members, `match` needs a case for every key.
const account = signal<User | null>(null);
export const shown: DocumentFragment = show(
  account,
  (current) => tags.p(() => current().name),
  () => tags.p('nobody'),
);
export const shownBare: DocumentFragment = show(
  () => account.value,
  (current) => tags.p(current().name),
);
const phase = signal<'idle' | 'loading' | 'ready'>('idle');
export const matched: DocumentFragment = match(phase, {
  idle: () => tags.p('idle'),
  loading: () => 'loading',
  ready: () => null,
});
export const matchedPartial: DocumentFragment = match(
  () => phase.value,
  { idle: () => tags.p('idle') },
  () => tags.p('other'),
);
export const matchedNumbers: DocumentFragment = match(signal(1), { 1: () => 'one' }, () => 'many');
// A virtual list: the row height is required, `render` returns an element, `by` and `empty` are the options of `each`.
interface Row {
  id: number;
  name: string;
}
const rows: Row[] = [{ id: 1, name: 'one' }];
const rowOptions: VirtualListOptions<Row> = {
  rowHeight: 32,
  overscan: 3,
  by: (row) => row.id,
  empty: tags.p('No rows'),
};
export const listed: DocumentFragment = virtualList(
  rows,
  (row, index) => tags.li(`${index} ${row.name}`),
  rowOptions,
);
export const listedSignal: DocumentFragment = virtualList(
  signal(rows),
  (row) => tags.li(row.name),
  { rowHeight: 32 },
);
export const listedFunction: DocumentFragment = virtualList(
  () => rows,
  (row) => tags.li(row.name),
  {
    rowHeight: 32,
  },
);
// @ts-expect-error -- rowHeight is required
virtualList(rows, (row) => tags.li(row.name), {});
// @ts-expect-error -- a row is an element, not a text node
virtualList(rows, (row) => document.createTextNode(row.name), { rowHeight: 32 });
