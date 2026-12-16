import './tailwind.css';
import { configure } from 'ecmact';

/**
 * Applies the application-wide ECMact configuration. Components render into the light DOM, so Tailwind is
 * an ordinary page stylesheet and its utility classes work in every component, with nothing adopted into
 * shadow roots.
 */
export const setup = () => {
  configure({ shadow: false });
};
