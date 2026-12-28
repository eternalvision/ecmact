import { describe, expect, it } from 'vitest';
import {
  editorialCss,
  editorialDisplay,
  editorialFace,
  editorialFonts,
  editorialGround,
  editorialInk,
  editorialMuted,
  useEditorial,
} from '@site/widgets/editorial';
import { fontFamily } from '@site/widgets/kit';
import { masksOutsideSupports, movesOutsideMotionBlock } from '@tests/widgetGuards';

describe('the editorial rule (E10, AC-01)', () => {
  it('names cream on near-black, and the muted colour of the notes', () => {
    expect([editorialGround, editorialInk, editorialMuted]).toEqual([
      '#0C0B0A',
      '#EDE6DA',
      '#8C857A',
    ]);
  });

  it('puts Forum after Italiana and Unbounded after Syne (F04, AC-02)', () => {
    expect(editorialDisplay.indexOf(fontFamily('forum'))).toBeGreaterThan(
      editorialDisplay.indexOf(fontFamily('italiana')),
    );
    expect(editorialFace.indexOf(fontFamily('unbounded'))).toBeGreaterThan(
      editorialFace.indexOf(fontFamily('syne')),
    );
    expect(editorialFonts).toEqual(['italiana', 'forum', 'syne', 'unbounded']);
  });

  it('draws the ground unless the page gives one, the capitals, the ghost button and the note', () => {
    expect(editorialCss).toContain(`background: var(--w-bg, ${editorialGround});`);
    expect(editorialCss).toContain(`color: var(--w-fg, ${editorialInk});`);
    expect(editorialCss).toContain('text-transform: uppercase;');
    expect(editorialCss).toContain('font-weight: 800;');
    expect(editorialCss).toContain('.ed-button:is(:hover, :focus-visible) {');
    expect(editorialCss).toContain('.ed-note {');
  });

  it('gives the page its fonts without throwing, and moves and masks nothing', () => {
    expect(() => useEditorial()).not.toThrow();
    expect(movesOutsideMotionBlock(editorialCss)).toBe(false);
    expect(masksOutsideSupports(editorialCss)).toBe(false);
  });
});
