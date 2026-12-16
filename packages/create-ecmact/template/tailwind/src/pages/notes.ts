import { defineRoute, type LoadContext, match, tags } from 'ecmact';

const { button, h1, li, p, section, span, time, ul } = tags;

const heading = 'text-[clamp(1.8rem,5.5vw,2.6rem)] leading-[1.05] font-bold tracking-[-0.05em]';
const buttonClass =
  'cursor-pointer rounded-[4px] bg-[var(--primary)] px-[1.1rem] py-[0.65rem] font-medium leading-[1.2] text-[var(--on-primary)] hover:bg-[var(--primary-hover)] active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus)]';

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
      { class: 'grid gap-4' },
      h1({ class: heading }, 'Notes'),
      match(state, {
        loading: () => p({ role: 'status' }, 'Loading...'),
        error: () =>
          p(
            { role: 'alert' },
            'The notes could not be loaded. ',
            button(
              { type: 'button', class: buttonClass, onclick: () => data.refetch() },
              'Try again',
            ),
          ),
        ready: () =>
          ul(
            { class: 'm-0 list-none p-0' },
            (data.data ?? []).map((note) =>
              li(
                { class: 'flex justify-between gap-4 border-b border-[var(--border)] py-[0.6rem]' },
                span(note.title),
                time(
                  { datetime: note.date, class: 'font-mono text-[0.8rem] text-[var(--muted)]' },
                  formatDate(note.date),
                ),
              ),
            ),
          ),
      }),
    );
  },
});
