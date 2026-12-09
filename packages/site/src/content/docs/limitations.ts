import { h2, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** When ECMact is the right tool, and what it does not do. */
export const page: DocPage = {
  slug: 'limitations',
  title: 'Limitations',
  summary: 'Where ECMact fits, what it does not do, and the known issues with their fix versions.',
  group: 'Reference',
  blocks: [
    h2('Where it fits'),
    p(
      'ECMact suits an interface that has to live inside something else: a page you do not control, an existing application, a browser extension.',
    ),
    p(
      'Elements are real DOM elements. Components and widgets are custom elements with an isolated Shadow DOM. There are no runtime dependencies, and the host page needs no framework. Typical uses:',
    ),
    ul(
      '**Widgets for other sites:** price calculators, request forms, service pickers, configurators.',
      '**Interactive blocks in a CMS:** extra functionality for Webflow, WordPress or any existing site.',
      '**Browser utilities:** file converters, JSON editors, document generators, data viewers.',
      '**Internal tools:** small admin panels, service monitors, API front ends.',
      '**Browser extensions:** popups, options pages, side panels.',
      '**Modules of an older application:** screens added one at a time, without a rewrite.',
    ),
    h2('When it is not the right tool'),
    ul(
      '**No server-side rendering or hydration.** If the server has to deliver ready content for search engines or first paint, use something else. There is no server-side serialization.',
      '**Import without a DOM.** Importing the library is safe without a DOM (Node, SSR bundlers, tooling): no browser globals are touched at import time.',
      '**Creating elements needs a DOM.** Elements require `document`, and components and widgets require `customElements`. Call `tags.*`, `em.*` and `mount` only in the browser, or in a DOM environment such as happy-dom or jsdom.',
      '**A small router.** Nested routes and guards exist, but there is no route-level data loading, transitions or scroll restoration.',
      '**No virtualization.** Every item of a list is a real node. For long lists, paginate or render only the rows in view.',
      '**Shadow DOM needs care with forms.** `field: true` connects a control inside a component to the form around it. Labels with `for` and `id` and the stylesheets of the page still do not cross the boundary. Plain elements and `shadow: false` have no such problem.',
    ),
    h2('Design limits'),
    ul(
      '**Props are applied once.** There is no re-render and no way to pass new props to an element. What has to change reads a signal, or you change the DOM element yourself.',
      '**Listeners are fixed.** An `on<event>` prop is attached when the element is created and is never reactive.',
      '**Configuration is read when an element is created.** `shadow`, `prefix` and `styles` do not change what already exists, so call `configure` first. `onError` and `warnings` are read each time an error or a warning happens.',
      '**The Shadow DOM choice is final.** `shadow` is read when a component is created and cannot be changed afterwards.',
      '**Hooks belong to components.** Plain elements have no `mounted` and `unmounted`.',
      '**A widget name is defined once.** `defineWidget` throws if the name is already registered, and the attributes it observes are fixed by that call. Define each widget once, at the top of its script.',
      '**Browser floor.** The floor of 3.x is the set of Baseline widely available features at the release of 3.0.0. Calls made by the library itself use only that floor.',
      '**Later browser features.** Features that browsers added after that floor, such as scoped custom element registries and Trusted Types, are used only where the browser has them. The minimum browser therefore does not rise within 3.x.',
      '**Required platform features.** Components and widgets need Custom Elements v1 and Shadow DOM. Constructable stylesheets are used when available. No polyfills are included.',
      '**Attributes you write.** The minimums of the invoker attributes and `closedby` are in the table of [Invoker attributes and `closedby`](/docs/limitations#invoker-attributes-and-closedby).',
      '**What is tested.** In CI the tests run in Chromium, Firefox and WebKit through Playwright, with the engine versions of the pinned Playwright version. Older versions are not checked by these tests, including the CSS nesting minimums on the [Styled components](/docs/styled) page.',
    ),
    h2('Limits described on other pages, and known issues', [
      'limits-described-on-other-pages',
      'section-4',
    ]),
    p('These limits have their own pages:'),
    table(
      ['Limit', 'Where'],
      [
        'The top of the tree goes through `mount`, not `append`',
        '[Elements and components](/docs/components)',
      ],
      [
        'A row of `each` is rendered again when its item changes under the same key',
        '[Elements and components](/docs/components)',
      ],
      ['`html` and children do not mix', '[Elements and components](/docs/components)'],
      ['What an `effect` function may return', '[Signals](/docs/signals)'],
      ['Plain elements removed by hand stay subscribed to signals', '[Lifecycle](/docs/lifecycle)'],
      ['Which errors reach the error handler', '[Lifecycle](/docs/lifecycle)'],
      ['Isolation and growth of styled rules', '[Styled components](/docs/styled)'],
      ['Fields of a store are fixed at creation', '[State management](/docs/state)'],
      [
        'Labels and page styles do not cross a shadow boundary',
        '[Forms](/docs/forms#fields-inside-a-component)',
      ],
    ),
    p(
      'Fixed in 3.0.2: #50, #61, #63 and #64. Fixed in 3.1.1: #74 and #108. Fixed in 3.1.2: #116 and #121. Each entry also describes the behavior of the earlier versions, for readers who have not updated.',
    ),
    ul(
      '[#50](https://github.com/eternalvision/ecmact/issues/50): two copies of the library on one page define a component with the same name. In 3.0.1 and earlier the second copy throws a `TypeError` when it creates the component. This matters for widgets embedded by independent hosts.',
      '**#50, before 3.0.2.** Give each copy its own `prefix` with `configure`, for names of one word (see [Elements and components](/docs/components)). It does not help for a name of two words, such as the internal `router-outlet`.',
      '**#50, from 3.0.2.** A component of the second copy renders in a scoped custom element registry where the browser has one. Where it has none, the copy throws an error that names the tag and the cause. `defineWidget` always throws that error for a name another copy holds, because the HTML parser creates a widget from the page registry.',
      '**#50, what stays.** The fix needs 3.0.2 in each copy. In the second copy, markup from `innerHTML` or the `html` prop, `tags["two-card"]` and `document.createElement` still give the element of the first copy, which renders empty. `customElements.get(name)` returns the class of the first copy.',
      '[#61](https://github.com/eternalvision/ecmact/issues/61): in 3.0.1 and earlier, in Firefox, `reportValidity()` on a form with an invalid `field: true` component with a shadow root logs that the control is not focusable. In Firefox 159 the focus still moved to the inner input. From 3.0.2 such a field delegates focus (see [Forms](/docs/forms#fields-inside-a-component)).',
      '[#63](https://github.com/eternalvision/ecmact/issues/63): in 3.0.1 and earlier `resource` aborts the previous request inside the tracked run. An abort listener that reads and writes a signal can then make the resource loop. In 3.0.1 or earlier, read with `peek()` inside such a listener.',
      '[#64](https://github.com/eternalvision/ecmact/issues/64): in 3.0.1 and earlier an error in `cleanup` or `unmounted` after `remove()` does not reach an `error` handler on an ancestor. It goes to `onError`, or it is thrown. In 3.0.1 or earlier put the `error` handler on the element itself. In those versions a move to another parent sends both phases to the handler of the new place.',
      '[#74](https://github.com/eternalvision/ecmact/issues/74): in 3.1.0 and earlier the pause between retries of `createHttp` ignores the abort signal. After an abort, one more attempt starts when the pause ends and is refused at once. From 3.1.1 an abort ends the pause at once with `ERR_CANCELED`.',
      "[#108](https://github.com/eternalvision/ecmact/issues/108): in 3.1.0 and earlier `tags.iframe({ srcdoc })` throws a `TypeError` for every string, `''` included, on a page that enforces Trusted Types. It drops a `TrustedHTML` value with a warning. From 3.1.1 `srcdoc` takes a `TrustedHTML` value, and `''` is written as `trustedTypes.emptyHTML`. A non-empty string still throws on such a page.",
      '[#116](https://github.com/eternalvision/ecmact/issues/116): in 3.1.1 and earlier a signal read while a reactive `html` writes `innerHTML` joins the dependencies of the binding, so the binding runs again when that signal changes. From 3.1.2 the write runs untracked, and only the signals that the `html` function reads are tracked.',
      '[#121](https://github.com/eternalvision/ecmact/issues/121): in 3.1.1 and earlier a `computed` stays subscribed to its sources after its last reader is gone. With `equals`, its function keeps running on every change of a source while nobody reads it. From 3.1.2 a `computed` with no readers unsubscribes and runs its function again on the next read. The guarantee of `equals` stays: an equal result keeps the old value.',
    ),
    h2('Invoker attributes and `closedby`'),
    p(
      '`command`, `commandfor` and `closedby` are written as plain attributes: ECMact adds no check, no warning and no fallback for them. A browser that does not know an attribute ignores it, so a button with `commandfor` does nothing there. The checks and the fallback are in [Elements and components](/docs/components#invoker-commands).',
    ),
    table(
      ['Feature', 'Chrome', 'Firefox', 'Safari', 'Source'],
      [
        '`command`, `commandfor`',
        '135',
        '144',
        '26.2',
        'Compat data; Baseline newly available since 2025-12-12 (web-features)',
      ],
      ['The `request-close` command', '139', '144', '26.2', 'Compat data'],
      [
        '`closedby`',
        '134',
        '141',
        '27.3',
        'Compat data; web-features lists no Safari for it, so it is not Baseline',
      ],
    ),
    ul(
      '**Sources.** The version numbers come from `mdn/browser-compat-data` 8.1.12 and `web-platform-dx/web-features` (both branch `main`), read on 2026-12-03. The MDN reference pages were not read.',
      '**Safari and `closedby`.** The compat data names Safari 27.3 for `closedby`, and web-features lists no Safari for it. Whether Safari 27.3 is released is not verified. The WebKit build of Playwright has features that a released Safari may lack, so a green WebKit run says nothing about Safari.',
      '**What was measured.** On 2026-12-03 the attributes were probed in the engines of Playwright 1.65.1, headless on macOS: Chromium 159.0.8154.6, Firefox 159.0 and WebKit 27.2. All three run the six commands, a custom command, `oncommand` and `closedby` through `tags`. The `composed` flag of the `command` event is `true` in Chromium and `false` in Firefox and WebKit, so ECMact does not promise it.',
      '**Not verified.** Released browsers, iOS and Android: the probe ran only in the three engines of Playwright 1.65.1.',
    ),
    h2('Next step'),
    p(
      'To start with ECMact, go to [Getting started](/docs/getting-started). To compare it with other libraries, read the [comparison](/docs/comparison).',
    ),
  ],
};
