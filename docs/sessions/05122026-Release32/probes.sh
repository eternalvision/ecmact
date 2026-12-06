#!/bin/sh
# Probes behind docs/plans/2026-12-05-3-2-spec.md, sections 2.2 and 2.3. Run from the repository root, on Node 22,
# after `npm ci` and `npm run browsers:install`. Needs the network for the two extra compilers.
# Everything is written to a temporary directory; the repository is not changed.
set -eu
repo=$(pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# 1. Three shapes of typed route data (2.2): G no helper, H an identity helper, M a mapped tuple.
#    Expected: one error, in shape M (the context-sensitive load is not inferred).
cat > "$work/shapes.ts" <<'EOF'
interface Resource<T> { readonly data: T | undefined; readonly loading: boolean; readonly error: unknown }
interface RouterLocation { path: string; query: URLSearchParams; hash: string }
interface RouteContext extends RouterLocation { params: Record<string, string> }
interface LoadContext extends RouteContext { signal: AbortSignal }
interface ViewContext<T> extends RouteContext { data: Resource<T> }
interface User { name: string }
declare const fetchUser: (id: string, signal: AbortSignal) => Promise<User>;
declare const h: (text: string) => Node;

// Shape G: a generic Route<T = unknown>, routes: Route[]
namespace G {
  interface Route<T = unknown> {
    path: string;
    load?: (context: LoadContext) => T | Promise<T>;
    view: (context: ViewContext<T>) => Node | Promise<Node>;
    children?: Route[];
  }
  declare const createRouter: (options: { routes: Route[] }) => void;
  createRouter({ routes: [
    { path: '/', view: () => h('home') },
    { path: '/u/:id', load: ({ params, signal }) => fetchUser(params.id, signal),
      // data is Resource<unknown> here: no inference from load
      view: ({ data }) => h(String((data.data as User | undefined)?.name)) },
  ] });
  // annotated view: is it assignable?
  const typed: Route = { path: '/u/:id', load: ({ params, signal }) => fetchUser(params.id, signal),
    // @ts-expect-error G1 an annotated view is not assignable to Route<unknown>
    view: ({ data }: ViewContext<User>) => h(data.data?.name ?? '') };
  // a 3.1 view typed with RouteContext still fits
  const old: Route = { path: '/', view: (context: RouteContext) => h(context.path) };
  void typed; void old;
}

// Shape H: an identity helper per route
namespace H {
  interface Route<T = unknown> {
    path: string;
    load?: (context: LoadContext) => T | Promise<T>;
    view: (context: ViewContext<T>) => Node | Promise<Node>;
    children?: AnyRoute[];
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type AnyRoute = Route<any>;
  declare const route: <T>(route: Route<T>) => AnyRoute;
  declare const createRouter: (options: { routes: AnyRoute[] }) => void;
  createRouter({ routes: [
    { path: '/', view: () => h('home') },
    route({ path: '/u/:id', load: ({ params, signal }) => fetchUser(params.id, signal),
      view: ({ data }) => { const name: string | undefined = data.data?.name;
        // @ts-expect-error H1 data is typed: no such member
        void data.data?.nope; return h(name ?? ''); } }),
    route({ path: '/layout', load: () => 5, view: ({ data }) => h((data.data ?? 0).toFixed()), children: [
      route({ path: 'x', load: async () => 'text', view: ({ data }) => h((data.data ?? '').toUpperCase()) }),
    ] }),
  ] });
}

// Shape M: createRouter infers a tuple of data types through a mapped type, no helper
namespace M {
  interface Route<T = unknown> {
    path: string;
    load?: (context: LoadContext) => T | Promise<T>;
    view: (context: ViewContext<T>) => Node | Promise<Node>;
  }
  declare const createRouter: <const T extends readonly unknown[]>(options: { routes: { [K in keyof T]: Route<T[K]> } }) => void;
  createRouter({ routes: [
    { path: '/', view: () => h('home') },
    { path: '/u/:id', load: ({ params, signal }) => fetchUser(params.id, signal),
      view: ({ data }) => { const name: string | undefined = data.data?.name; return h(name ?? ''); } },
    { path: '/n', load: () => 5, view: ({ data }) => h((data.data ?? 0).toFixed()) },
  ] });
  // a routes array built elsewhere
  const list: Route[] = [{ path: '/', view: () => h('home') }];
  createRouter({ routes: list });
}
EOF

# 2. The proposed signatures (6.1), against simplified copies of the existing types.
#    Expected: no error on the three compilers.
cat > "$work/final.ts" <<'EOF'
export {};
type Child = Node | string | number | boolean | null | undefined | Child[] | (() => Child);
interface ReadonlySignal<T> { readonly value: T }
type Getter<T> = (() => T) | ReadonlySignal<T>;
interface Resource<T> { readonly data: T | undefined; readonly loading: boolean; readonly error: unknown; refetch(): void }
interface RouterLocation { path: string; query: URLSearchParams; hash: string }
interface RouteContext extends RouterLocation { params: Record<string, string> }
interface LoadContext extends RouteContext { signal: AbortSignal }
interface DataContext<T> extends RouteContext { data: Resource<T> }
type View = (context: RouteContext) => Node | Promise<Node>;
type Guard = (to: RouteContext, from: RouterLocation) => boolean | string | void;
interface Route { path: string; view: View; children?: Route[]; beforeEnter?: Guard; load?: (context: LoadContext) => unknown }
interface DataRoute<T> extends Omit<Route, 'view' | 'load'> {
  load: (context: LoadContext) => T | Promise<T>;
  view: (context: DataContext<T>) => Node | Promise<Node>;
}
declare const defineRoute: <T>(route: DataRoute<T>) => Route;
declare const createRouter: (options: { routes: Route[] }) => void;
interface User { name: string }
declare const fetchUser: (id: string, signal: AbortSignal) => Promise<User>;
declare const h: (text: string) => Node;
declare const signal: <T>(value: T) => ReadonlySignal<T> & { value: T };

createRouter({ routes: [
  { path: '/', view: () => h('home') },
  // 3.1 code: a view typed with RouteContext, a hand-built context
  { path: '/old', view: (context: RouteContext) => h(context.path) },
  // load without the helper: the view has no typed data
  { path: '/raw', load: ({ params }) => params.id, view: (context) => h(String((context as DataContext<string>).data.data)) },
  // @ts-expect-error F0 data is not a member of RouteContext
  { path: '/raw2', load: () => 1, view: ({ data }) => h(String(data)) },
  defineRoute({ path: '/u/:id', load: ({ params, signal }) => fetchUser(params.id, signal),
    view: ({ data, params }) => { const name: string | undefined = data.data?.name; void params.id;
      // @ts-expect-error F1 no such member on User
      void data.data?.nope; return h(name ?? ''); } }),
  defineRoute({ path: '/layout', load: () => 5, view: ({ data }) => h((data.data ?? 0).toFixed()), beforeEnter: () => true, children: [
    defineRoute({ path: 'x', load: async () => 'text', view: async ({ data }) => h((data.data ?? '').toUpperCase()) }),
    { path: 'y', view: () => h('y') },
  ] }),
  // @ts-expect-error F2 defineRoute needs load
  defineRoute({ path: '/no-load', view: () => h('x') }),
] });
const handBuilt: RouteContext = { path: '/', query: new URLSearchParams(), hash: '', params: {} };
void handBuilt;
// 3.1 code that extends the context with its own data member still compiles
interface PageContext extends RouteContext { data: { title: string } }
const page: PageContext = { ...handBuilt, data: { title: 't' } }; void page;
// a route object that is not a fresh literal and has its own load member
const about = { path: '/a', view: () => h('a'), load: () => 1 }; const list: Route[] = [about]; void list;

type Truthy<T> = Exclude<T, false | 0 | '' | 0n | null | undefined>;
declare const show: <T>(when: Getter<T>, render: (value: () => Truthy<T>) => Child, fallback?: () => Child) => DocumentFragment;
const user = signal<User | null>(null);
show(user, (current) => h(current().name), () => h('nobody'));
show(() => user.value?.name, (name) => h(name().toUpperCase()));
const open = signal(false);
show(open, (value) => { const yes: true = value(); void yes; return 'open'; });
// @ts-expect-error F3 a plain value is not reactive
show(true, () => 'x');

declare function match<K extends string | number>(value: Getter<K>, cases: { readonly [P in NoInfer<K>]: () => Child }): DocumentFragment;
declare function match<K extends string | number>(value: Getter<K>, cases: { readonly [P in NoInfer<K>]?: () => Child }, fallback: () => Child): DocumentFragment;
const status = signal<'idle' | 'loading' | 'ready'>('idle');
match(status, { idle: () => 'idle', loading: () => 'loading', ready: () => h('ready') });
match(status, { loading: () => 'loading' }, () => 'other');
// @ts-expect-error F4 a case is missing and there is no fallback
match(status, { idle: () => 'idle', loading: () => 'loading' });
// @ts-expect-error F5 an unknown case
match(status, { idle: () => 'idle', loading: () => 'loading', ready: () => 'r', gone: () => 'x' });
const step = signal<1 | 2>(1);
match(step, { 1: () => 'one', 2: () => 'two' });
const free = signal('a');
match(free, { a: () => 'a' });
match(() => (open.value ? 'on' : 'off'), { on: () => 'on', off: () => 'off' });

interface VirtualListOptions<T> { rowHeight: number; overscan?: number; by?: (item: T, index: number) => string | number; empty?: Child }
declare const virtualList: <T>(items: readonly T[] | Getter<readonly T[]>, render: (item: T, index: number) => HTMLElement, options: VirtualListOptions<T>) => DocumentFragment;
const rows = signal<User[]>([]);
declare const li: (text: string) => HTMLLIElement;
virtualList(rows, (row, index) => li(`${index} ${row.name}`), { rowHeight: 32, by: (row) => row.name });
// @ts-expect-error F6 rowHeight is required
virtualList(rows, (row) => li(row.name), {});
// @ts-expect-error F7 a row is an element
virtualList(rows, (row) => document.createTextNode(row.name), { rowHeight: 32 });
EOF

# 3. View transitions, scroll restoration and observers in the pinned engines (2.3).
cat > "$work/probe.mjs" <<'EOF'
import { createRequire } from 'node:module';
const require = createRequire(process.env.REPO + '/package.json');
const { chromium, firefox, webkit } = require('playwright');
for (const [name, type] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]]) {
  const browser = await type.launch();
  const page = await browser.newPage();
  await page.goto('about:blank');
  await page.setContent('<!doctype html><body style="margin:0"><div id="a" style="height:3000px">a</div>');
  const result = await page.evaluate(async () => {
    const out = {};
    out.startViewTransition = typeof document.startViewTransition;
    out.scrollRestoration = history.scrollRestoration;
    out.IntersectionObserver = typeof IntersectionObserver;
    out.ResizeObserver = typeof ResizeObserver;
    out.scrollend = 'onscrollend' in window;
    out.navigation = 'navigation' in window;
    out.visibility = document.visibilityState;
    if (document.startViewTransition) {
      const order = [];
      let transition;
      try {
        transition = document.startViewTransition(() => { order.push('callback'); document.getElementById('a').textContent = 'b'; });
        order.push('after-call');
        await transition.updateCallbackDone; order.push('updateCallbackDone');
        const ready = await transition.ready.then(() => 'ready', (e) => 'ready rejected: ' + e.name);
        order.push(ready);
        await transition.finished; order.push('finished');
      } catch (e) { order.push('threw ' + e.name + ': ' + e.message); }
      out.order = order.join(' > ');
      // two transitions in one task: the first is skipped?
      const first = document.startViewTransition(() => {});
      const second = document.startViewTransition(() => {});
      out.firstReady = await first.ready.then(() => 'ready', (e) => 'rejected ' + e.name);
      out.secondReady = await second.ready.then(() => 'ready', (e) => 'rejected ' + e.name);
      await second.finished;
      // types form
      try { const t = document.startViewTransition({ update: () => {}, types: ['x'] }); await t.finished; out.typesForm = 'ok'; } catch (e) { out.typesForm = 'threw ' + e.name; }
      // a callback that throws
      const bad = document.startViewTransition(() => { throw new Error('boom'); });
      out.badCallback = await bad.updateCallbackDone.then(() => 'fulfilled', (e) => 'rejected ' + e.message);
      await bad.finished.catch(() => {});
      // scroll inside the callback
      const s = document.startViewTransition(() => { window.scrollTo(0, 500); });
      await s.finished; out.scrollInCallback = window.scrollY;
    }
    // manual scroll restoration and history.state round trip
    history.scrollRestoration = 'manual';
    history.replaceState({ key: 'k1' }, '');
    out.state = JSON.stringify(history.state);
    return out;
  });
  console.log(name, browser.version(), JSON.stringify(result, null, 1));
  await browser.close();
}
EOF

# 4. An anchor of the page, a skipped and a throwing transition, spacer elements (2.3).
cat > "$work/probe2.mjs" <<'EOF'
import { createRequire } from 'node:module';
const require = createRequire(process.env.REPO + '/package.json');
const { chromium, firefox, webkit } = require('playwright');
import { createServer } from 'node:http';
const html = '<!doctype html><body style="margin:0"><a id="link" href="#target">go</a><div style="height:3000px"></div><h2 id="target">t</h2><div style="height:3000px"></div><table><tbody id="tb"></tbody></table><ol id="ol"></ol>';
const server = createServer((request, response) => { response.setHeader('content-type', 'text/html'); response.end(html); }).listen(0);
const port = server.address().port;
for (const [name, type] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]]) {
  const browser = await type.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:' + port + '/page');
  const result = await page.evaluate(async () => {
    const out = {};
    const frame = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    history.scrollRestoration = 'manual';
    history.replaceState({ key: 'k1' }, '');
    const events = [];
    addEventListener('popstate', (e) => events.push('popstate state=' + JSON.stringify(e.state)));
    addEventListener('hashchange', () => events.push('hashchange'));
    document.getElementById('link').click();
    await frame(); await frame();
    out.anchorClick = events.join(', ') + ' | state now ' + JSON.stringify(history.state) + ' scrollY ' + Math.round(scrollY) + ' mode ' + history.scrollRestoration;
    events.length = 0;
    history.back();
    await new Promise((done) => setTimeout(done, 200));
    out.backFromAnchor = events.join(', ') + ' | state now ' + JSON.stringify(history.state) + ' scrollY ' + Math.round(scrollY) + ' mode ' + history.scrollRestoration;
    // a skipped transition still runs its callback
    const box = document.createElement('p'); document.body.prepend(box);
    const first = document.startViewTransition(() => { box.textContent = 'first'; });
    const second = document.startViewTransition(() => { box.textContent += '+second'; });
    const names = [];
    for (const [label, promise] of [['first.updateCallbackDone', first.updateCallbackDone], ['first.ready', first.ready], ['first.finished', first.finished]]) {
      names.push(label + ':' + (await promise.then(() => 'ok', (e) => 'rejected ' + e.name)));
    }
    await second.finished;
    out.skipped = names.join(', ') + ' | text ' + box.textContent;
    const bad = document.startViewTransition(() => { throw new Error('boom'); });
    const badNames = [];
    for (const [label, promise] of [['updateCallbackDone', bad.updateCallbackDone], ['ready', bad.ready], ['finished', bad.finished]]) {
      badNames.push(label + ':' + (await promise.then(() => 'ok', (e) => 'rejected ' + (e.name || e))));
    }
    out.throwing = badNames.join(', ');
    out.reportError = typeof reportError;
    // spacers
    const tb = document.getElementById('tb');
    tb.innerHTML = '<tr id="s1" style="height:500px"></tr><tr><td>a</td><td>b</td></tr><tr id="s2" style="height:500px"><td colspan="999" style="padding:0;border:0"></td></tr>';
    out.trNoCells = Math.round(document.getElementById('s1').getBoundingClientRect().height);
    out.trOneCell = Math.round(document.getElementById('s2').getBoundingClientRect().height);
    const ol = document.getElementById('ol');
    ol.innerHTML = '<li id="s3" aria-hidden="true" style="height:500px;list-style:none"></li><li id="r">row</li>';
    out.liSpacer = Math.round(document.getElementById('s3').getBoundingClientRect().height);
    const unknown = document.createElement('em-row-probe'); unknown.style.height = '500px'; document.body.append(unknown);
    out.unknownInline = Math.round(unknown.getBoundingClientRect().height);
    unknown.style.display = 'block';
    out.unknownBlock = Math.round(unknown.getBoundingClientRect().height);
    return out;
  });
  console.log(name, JSON.stringify(result, null, 1));
  await browser.close();
}
server.close();
EOF

# 5. The scroll position inside popstate of an anchor click, and the one a scroll listener saw last (2.3).
cat > "$work/probe3.mjs" <<'EOF'
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
const require = createRequire(process.env.REPO + '/package.json');
const { chromium, firefox, webkit } = require('playwright');
const html = '<!doctype html><body style="margin:0"><div style="height:600px"></div><a id="link" href="#target">go</a><div style="height:3000px"></div><h2 id="target">t</h2><div style="height:3000px"></div>';
const server = createServer((request, response) => { response.setHeader('content-type', 'text/html'); response.end(html); }).listen(0);
for (const [name, type] of [['chromium', chromium], ['firefox', firefox], ['webkit', webkit]]) {
  const browser = await type.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:' + server.address().port + '/page');
  const result = await page.evaluate(async () => {
    const frame = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    let last = 0;
    addEventListener('scroll', () => { last = scrollY; }, { passive: true });
    scrollTo(0, 200);
    await frame(); await frame();
    const seen = [];
    addEventListener('popstate', () => seen.push('at popstate: scrollY ' + Math.round(scrollY) + ', last scroll event ' + Math.round(last)));
    document.getElementById('link').click();
    await frame(); await frame();
    return seen.join(' ; ') + ' | later scrollY ' + Math.round(scrollY);
  });
  console.log(name, result);
  await browser.close();
}
server.close();
EOF

cd "$work"
npm install --no-audit --no-fund --ignore-scripts --silent typescript-54@npm:typescript@5.4.5 typescript-70@npm:typescript@7.0.2
for file in shapes.ts final.ts; do
  printf '{ "compilerOptions": { "strict": true, "noEmit": true, "lib": ["ES2022", "DOM"], "skipLibCheck": false }, "files": ["%s"] }\n' "$file" > tsconfig.json
  for tsc in "$repo/node_modules/.bin/tsc" ./node_modules/typescript-54/bin/tsc ./node_modules/typescript-70/bin/tsc; do
    echo "== $file with $tsc"
    "$tsc" -p . || true
  done
done
for probe in probe.mjs probe2.mjs probe3.mjs; do
  echo "== $probe"
  REPO="$repo" node "$probe"
done
