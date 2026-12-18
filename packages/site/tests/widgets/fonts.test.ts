import { describe, expect, it } from 'vitest';
import { widgetFonts } from '@site/widgets/fonts';

/** The files committed beside the bundle, by name. */
const committed = Object.keys(
  import.meta.glob('/widget-public/fonts/*', { query: '?url', import: 'default', eager: true }),
).map((path) => path.slice(path.lastIndexOf('/') + 1));

describe('the manifest of the fonts of the looks (D108, V06)', () => {
  it('names each family by a lower-case key and each file by a plain woff2 name, with its range', () => {
    Object.entries(widgetFonts).forEach(([key, family]) => {
      expect(key, key).toMatch(/^[a-z0-9-]+$/);
      expect(family.files.length, key).toBeGreaterThan(0);
      family.files.forEach((file) => {
        expect(file.file, key).toMatch(/^[a-z0-9-]+\.woff2$/);
        expect(file.range, key).toMatch(/^U\+/);
        expect(file.weight, key).toMatch(/^\d{3}( \d{3})?$/);
        expect(['normal', 'italic'], key).toContain(file.style);
      });
    });
  });

  it('lists exactly the woff2 files that are committed, and no file twice', () => {
    const listed = Object.values(widgetFonts).flatMap((family) =>
      family.files.map((file) => file.file),
    );
    expect(new Set(listed).size).toBe(listed.length);
    expect(listed.sort()).toEqual(committed.filter((name) => name.endsWith('.woff2')).sort());
  });

  it('keeps the licence of each family beside its files, and no licence of a family that is not there', () => {
    expect(committed.filter((name) => name.startsWith('OFL-')).sort()).toEqual(
      Object.keys(widgetFonts)
        .map((key) => `OFL-${key}.txt`)
        .sort(),
    );
  });
});
