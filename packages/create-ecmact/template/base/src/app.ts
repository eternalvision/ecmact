import { em, tags } from 'ecmact';
import { Counter } from './components/counter';
import { Logo } from './components/logo';

const { a, code, div, h1, nav, p, span } = tags;

const appCss = `
  :host {
    display: block;
    min-height: 100vh;
    padding: clamp(1.4rem, 5vw, 2.75rem);
  }
  main {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    min-height: calc(100vh - 2 * clamp(1.4rem, 5vw, 2.75rem));
    max-width: 44rem;
    margin: 0 auto;
  }
  h1 {
    margin-top: 2.1rem;
    max-width: 11ch;
    font-size: clamp(2.6rem, 8vw, 5rem);
    font-weight: 690;
    line-height: 0.98;
    letter-spacing: -0.06em;
  }
  .hint {
    margin: 1rem 0 1.4rem;
    max-width: 36ch;
    color: var(--muted);
    font-size: 1rem;
  }
  .panel {
    width: 100%;
    border: 1px solid var(--border);
    border-radius: var(--radius);
    overflow: hidden;
    background: var(--bg);
    box-shadow: 0 20px 42px -24px #000b;
  }
  .panel-title {
    padding: 0.55rem 0.8rem;
    border-bottom: 1px solid var(--border);
    color: var(--muted);
    font: 0.75rem/1.5 var(--mono);
  }
  .panel-body {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.9rem;
    padding: 1.15rem 1rem;
    background: var(--surface);
  }
  .panel-body span {
    color: var(--muted);
    font: 0.75rem/1.5 var(--mono);
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.4rem;
    margin-top: 1.5rem;
    font-size: 0.95rem;
  }
  a {
    color: var(--text);
    text-decoration: underline;
    text-underline-offset: 0.2em;
  }
  a:hover {
    text-decoration-thickness: 2px;
  }
  a:focus-visible {
    outline: 2px solid var(--focus);
    outline-offset: 3px;
    border-radius: 2px;
  }
  .cmd {
    margin-top: 1.4rem;
    padding: 0.45rem 0.65rem;
    border: 1px solid var(--border);
    color: var(--muted);
    font: 0.75rem/1.5 var(--mono);
  }
`;

const site = 'https://eternalvision.github.io/ecmact';
const links = [
  { label: 'Documentation', href: `${site}/docs` },
  { label: 'Examples', href: `${site}/examples` },
  { label: 'Widgets', href: `${site}/widgets` },
  { label: 'GitHub', href: 'https://github.com/eternalvision/ecmact' },
];

/**
 * The welcome page: the logo, a hint about where to start, a counter in a panel and a few links.
 *
 * @returns The app component.
 */
export const App = () =>
  em.App(
    { css: appCss },
    tags.main(
      Logo(),
      h1('Your app is running.'),
      p({ class: 'hint' }, 'Edit ', code('src/app.ts'), ' and save to see your changes.'),
      div(
        { class: 'panel' },
        div({ class: 'panel-title' }, 'src/components/counter.ts'),
        div({ class: 'panel-body' }, Counter(), span('a signal and one text that follows it')),
      ),
      nav(
        { 'aria-label': 'Where to go next' },
        links.map(({ label, href }) => a({ href, target: '_blank', rel: 'noreferrer' }, label)),
      ),
      div({ class: 'cmd' }, 'npm test · npm run check · npm run build'),
    ),
  );
