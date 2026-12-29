// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadFonts } from '@dev/panel/fonts';

afterEach(() => {
  vi.unstubAllGlobals();
});

const address = 'http://localhost:5173/app/__ecmact-devtools/panel.js';

/** A document of its own, so no test finds the faces of another as added. */
const page = () => {
  const add = vi.fn();
  return { document: { fonts: { add } } as unknown as Document, add };
};

/** A stand-in for `FontFace` whose load settles as given. */
const faces = (load: () => Promise<unknown>) => {
  const made: { family: string; source: string; descriptors: FontFaceDescriptors }[] = [];
  vi.stubGlobal(
    'FontFace',
    class {
      load = load;
      constructor(family: string, source: string, descriptors: FontFaceDescriptors) {
        made.push({ family, source, descriptors });
      }
    },
  );
  return made;
};

describe('the fonts', () => {
  it('registers the two Latin files beside the panel under names of its own', () => {
    const made = faces(async () => undefined);
    const { document, add } = page();
    loadFonts(document, address);
    expect(made.map(({ family, source }) => [family, source])).toEqual([
      [
        'ecmact-devtools-sans',
        'url("http://localhost:5173/app/__ecmact-devtools/geist-latin.woff2")',
      ],
      [
        'ecmact-devtools-mono',
        'url("http://localhost:5173/app/__ecmact-devtools/geist-mono-latin.woff2")',
      ],
    ]);
    expect(made[0]!.descriptors).toMatchObject({ weight: '400 700', display: 'swap' });
    expect(made[0]!.descriptors.unicodeRange).toContain('U+0000-00FF');
    expect(add).toHaveBeenCalledTimes(2);
  });

  it('adds them once to a document', () => {
    const made = faces(async () => undefined);
    const { document, add } = page();
    loadFonts(document, address);
    loadFonts(document, address);
    expect(made).toHaveLength(2);
    expect(add).toHaveBeenCalledTimes(2);
  });

  it('leaves the fonts of the system when the policy of the page refuses a file', async () => {
    let loads = 0;
    // a plain function: a mock takes the rejection of what it returns by itself
    faces(async () => {
      loads += 1;
      throw new DOMException('refused', 'NetworkError');
    });
    loadFonts(page().document, address);
    // the rejection is taken: the run fails on an unhandled one
    await new Promise((resolve) => setTimeout(resolve));
    expect(loads).toBe(2);
  });

  it('throws nothing where the browser has no way to add a face', () => {
    vi.stubGlobal('FontFace', undefined);
    expect(() => loadFonts(page().document, address)).not.toThrow();
  });
});
