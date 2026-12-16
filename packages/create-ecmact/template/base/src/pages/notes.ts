import { defineRoute, type LoadContext, match, tags } from 'ecmact';

const { button, h1, li, p, section, span, time, ul } = tags;

/** A note of `public/notes.json`. */
export interface Note {
  id: number;
  title: string;
  date: string;
}

/**
 * Loads the notes from `public/notes.json`, so the starter needs no server. Replace the address with the one
 * of your API. A response that is not successful is an error, which the page shows with a way to try again.
 *
 * @param context - The context of the navigation; its `signal` aborts the request when the page is left.
 * @returns The notes.
 */
export const loadNotes = async ({ signal }: LoadContext): Promise<Note[]> => {
  const response = await fetch(`${import.meta.env.BASE_URL}notes.json`, { signal });
  if (!response.ok) {
    throw new Error(`The notes could not be loaded (HTTP ${String(response.status)}).`);
  }
  return (await response.json()) as Note[];
};

/**
 * Formats the date of a note as a day and a short month, in English.
 *
 * @param iso - A date as `YYYY-MM-DD`.
 * @returns For example `12 Mar`.
 */
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** The notes page: `load` starts the request when the route is shown, and the view reads it as `data`. */
export const notesRoute = defineRoute({
  path: 'notes',
  load: loadNotes,
  view: ({ data }) => {
    const state = (): 'loading' | 'error' | 'ready' => {
      if (data.loading) {
        return 'loading';
      }
      return data.error === undefined ? 'ready' : 'error';
    };

    return section(
      { class: 'page' },
      h1('Notes'),
      match(state, {
        loading: () => p({ role: 'status' }, 'Loading...'),
        error: () =>
          p(
            { role: 'alert' },
            'The notes could not be loaded. ',
            button({ type: 'button', class: 'button', onclick: () => data.refetch() }, 'Try again'),
          ),
        ready: () =>
          ul(
            { class: 'rows' },
            (data.data ?? []).map((note) =>
              li(span(note.title), time({ datetime: note.date }, formatDate(note.date))),
            ),
          ),
      }),
    );
  },
});
