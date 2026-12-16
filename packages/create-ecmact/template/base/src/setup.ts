import { configure } from 'ecmact';

/**
 * Applies the application-wide ECMact configuration. Components render into the light DOM, so the page
 * stylesheets (`styles.css`, `reset.css`, `app.css`) style every component and no shadow root hides them.
 */
export const setup = () => {
  configure({ shadow: false });
};
