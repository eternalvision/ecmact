import { createRouter, type Router } from 'ecmact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setup } from '../setup';
import { notesRoute } from './notes';

const notes = [
  { id: 1, title: 'Sample note 1', date: '2026-03-12' },
  { id: 2, title: 'Sample note 2', date: '2026-03-10' },
];

let router: Router;

/**
 * Shows the notes page in a router that keeps its location in memory.
 *
 * @returns The element that holds the page.
 */
const open = async () => {
  router = createRouter({ routes: [notesRoute], history: 'memory' });
  const outlet = router.outlet();
  document.body.append(outlet);
  await router.navigate('/notes');
  return outlet;
};

beforeEach(setup);

afterEach(() => {
  router.dispose();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

describe('the notes page', () => {
  it('shows loading, then the notes', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json(notes))),
    );
    const page = await open();
    expect(page.textContent).toContain('Loading...');

    await vi.waitFor(() => {
      expect(page.querySelectorAll('li')).toHaveLength(2);
    });
    expect(page.textContent).toContain('Sample note 1');
    expect(page.textContent).toContain('12 Mar');
    expect(page.textContent).not.toContain('Loading...');
  });

  it('shows an error when the file is missing, and Try again loads it once more', async () => {
    const fetchNotes = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('', { status: 404 }))
      .mockResolvedValueOnce(Response.json(notes));
    vi.stubGlobal('fetch', fetchNotes);
    const page = await open();

    await vi.waitFor(() => {
      expect(page.textContent).toContain('The notes could not be loaded.');
    });
    page.querySelector('button')?.click();

    await vi.waitFor(() => {
      expect(page.querySelectorAll('li')).toHaveLength(2);
    });
    expect(fetchNotes).toHaveBeenCalledTimes(2);
  });
});
