# US3.1 record: the QR encoder (2026-12-25)

Model: Sonnet 5.6 (the session, implementation). Review: `sdd-reviewer` on claude-opus-5-6. Node 22.21.1, darwin arm64. Branch `feature/259-qr-encoder`. No card: that is US3.2.

## The reference codes

- Reference encoder: Nayuki's `qrcodegen` 1.8.0 (PyPI), byte mode only, level HIGH, sizes 1 to 10, level boost off. Each of the seven addresses, and one full address of each of the sizes 3, 5, 7 and 9, is under the mask it chose; one usual address is also under each of the eight masks.
- Cross-check: `qrcode` 8.3.1 (PyPI) with the same size and mask gave every fixture module for module; the generator stops if the two differ.
- Rejected as a reference: `segno` 1.6.6. Where the bit stream already ends on a byte, which is every byte-mode code of sizes 1 to 10 that is not full, it appends one more zero byte before the pad codewords (`write_padding_bits`, `8 - (length % 8)`); the standard pads only up to the boundary. It differed from both others in 138 modules of `http://a`.
- Both ran in a virtual environment of Python 3.15.2 outside the repository. Neither is a dependency. `tests/widgets/qrFixtures.ts` is the output of the script below, then `prettier`.

```python
import sys, qrcode
from importlib.metadata import version as dist
from qrcodegen import QrCode, QrSegment, DataTooLongError
from qrcode.util import QRData, MODE_8BIT_BYTE

ADDRESSES = [
    ('smallest', 'tel:112'),
    ('shortest', 'http://a'),
    ('usual', 'https://ecmact.dev/widgets/'),
    ('plated', 'https://ecmact.dev/widgets/?from=qr-share#section-03'),
    ('versioned', 'https://ecmact.dev/widgets/?from=qr-share&lang=en#code-of-the-card'),
    ('outsideAscii', 'https://ecmact.dev/ru/виджеты/žluť-kůň'),
    ('longest', 'https://ecmact.dev/widgets/?q=' + 'a1b2c3d4e5' * 8 + 'f6g7h8i9j'),
]

def make(text, mask=-1, version=None):
    segment = QrSegment.make_bytes(text.encode('utf-8'))
    q = QrCode.encode_segments([segment], QrCode.Ecc.HIGH, version or 1, version or 10, mask, False)
    size = q.get_size()
    rows = [''.join('1' if q.get_module(x, y) else '0' for x in range(size)) for y in range(size)]
    return q.get_version(), q.get_mask(), rows

def other(text, version, mask):
    q = qrcode.QRCode(version=version, error_correction=qrcode.constants.ERROR_CORRECT_H, mask_pattern=mask, border=0)
    q.add_data(QRData(text.encode('utf-8'), mode=MODE_8BIT_BYTE), optimize=0)
    q.make(fit=False)
    return [''.join('1' if m else '0' for m in row) for row in q.modules]

def entry(name, text, version, mask, rows):
    assert rows == other(text, version, mask), (name, mask, 'the two encoders differ')
    body = ''.join(f"      '{r}',\n" for r in rows)
    return f"  {{\n    name: '{name}',\n    address: '{text}',\n    size: {version},\n    mask: {mask},\n    rows: [\n{body}    ],\n  }},\n"

out = []
for name, text in ADDRESSES:
    v, m, rows = make(text)
    print(name, len(text.encode()), v, m, file=sys.stderr)
    out.append(entry(name, text, v, m, rows))

sized = []
for size, length in ((3, 24), (5, 44), (7, 64), (9, 98)):
    text = ('https://ecmact.dev/widgets/?q=' + 'a1b2c3d4e5' * 8)[:length]
    v, m, rows = make(text)
    assert v == size, (size, v)
    print('size', size, len(text), v, m, file=sys.stderr)
    sized.append(entry(f'full{size}', text, v, m, rows))

masked = []
text = dict(ADDRESSES)['usual']
for mask in range(8):
    v, m, rows = make(text, mask=mask)
    masked.append(entry(f'mask{mask}', text, v, m, rows))

caps = []
for version in range(1, 11):
    n = 0
    while True:
        try:
            make('a' * (n + 1), version=version)
            n += 1
        except DataTooLongError:
            break
    caps.append(n)
print('capacities', caps, file=sys.stderr)

print('''/**
 * Reference codes of QR Code Model 2 at level H in byte mode, made outside the repository with Nayuki's `qrcodegen` %s and compared
 * there module for module with `qrcode` %s (`measure/us3.1-record.md` of the session folder says how). Not written by
 * hand, and not made by the encoder under test.
 */
export interface QrFixture {
  /** What the address stands for. */
  name: string;
  /** The text the code holds. */
  address: string;
  /** The size of the code, from 1 to 10. */
  size: number;
  /** The mask the reference encoder used. */
  mask: number;
  /** The modules row by row, `1` dark. */
  rows: string[];
}

/** The addresses of R01, each under the mask the reference encoder chose for it. */
export const references: QrFixture[] = [
%s];

/** A full address for each size that none of the others has: every row of the correction tables is read. */
export const sizeReferences: QrFixture[] = [
%s];

/** One usual address under each of the eight masks. */
export const maskReferences: QrFixture[] = [
%s];''' % (dist('qrcodegen'), dist('qrcode'), ''.join(out), ''.join(sized), ''.join(masked)))
```

## Byte capacities (AC-05)

Checked against the reference encoder, not against the text of the standard, which was not read: for each size the longest input `qrcodegen` takes at HIGH. Result: 7, 14, 24, 34, 44, 58, 64, 84, 98, 119, equal to the table of PL10.

## The plate (PL10)

The square is the largest one of whole modules with an odd side, centred, at most five twenty-firsts of the width, over no function pattern, and with twice the touched codewords of every block at most what the block corrects (half of its correction codewords). Derived apart from the encoder, from the function map, the zigzag and the block tables of `qrcodegen`:

| Size | Width | Side | Codewords touched by block | A block corrects |
| ---- | ----- | ---- | -------------------------- | ---------------- |
| 1    | 21    | 3    | 2                          | 8                |
| 2    | 25    | 5    | 6                          | 14               |
| 3    | 29    | 5    | 3, 4                       | 11               |
| 4    | 33    | 7    | 4, 4, 0, 2                 | 8                |
| 5    | 37    | 7    | 3, 3, 3, 3                 | 11               |
| 6    | 41    | 9    | 5, 3, 5, 4                 | 14               |
| 7-10 | 45-57 | none | -                          | -                |

In sizes 1 to 6 the codeword rule never makes the square smaller: only the function patterns do (size 1, where five modules would reach the format information). So its refusing side is tested on planted codewords (`plateOf`), not on a real size: four codewords of a block that corrects 8 pass and a fifth does not, and one block of several refuses the square. US3.2 counts the codewords under its plate itself (its AC-02) and applies the 16 pixels of the mark.

## The masks

The automatic choice follows the four rules as written in `penalties`: the ground counts as light for the finder-like rule, and each match of `1011101` counts once. `qrcodegen` scores that rule differently, so for three of the seven addresses the two choose another mask (`smallest` 5 and 7, `versioned` 2 and 1, `outsideAscii` 7 and 1). Every mask is a valid code; the fixtures are compared under their own mask (PL10), and `jsqr` reads the codes the encoder chose.

## Acceptance criteria

| AC    | How it was verified                                                                                                                                                                                                                                                                                                   |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | `qrCode.test.ts`: the size, the mask, the side of the square and `isFunction`; the count of free modules equals the codewords and remainder of each size.                                                                                                                                                             |
| AC-02 | The seven references, the four of sizes 3, 5, 7 and 9 and the eight masks, module for module; the four rules on hand-made matrices; the chosen mask has the fewest points, the lower of two that tie (`tel:30`, `tel:165`).                                                                                           |
| AC-03 | Finders with separators and 1:1:3:1:1 along row, column and both diagonals; timing; alignment centres of sizes 2 to 10; both copies of the format for all masks; the version bits of sizes 7 to 10.                                                                                                                   |
| AC-04 | `jsqr` reads every reference back as painted and with the square all dark, all light and inverted (ground of four modules, four pixels a module), with the same bytes and size; every size is also read at its capacity with the square inverted.                                                                     |
| AC-05 | One under, at and one over each capacity, sizes 1 to 10; UTF-8 bytes counted, not characters.                                                                                                                                                                                                                         |
| AC-06 | `{ reason: 'empty' }` and `{ reason: 'long' }`, nothing thrown.                                                                                                                                                                                                                                                       |
| AC-07 | `jsqr` is imported by `qrCode.test.ts` alone; `git diff main -- src package.json packages/site/package.json packages/create-ecmact/template` is the one line in `package.json`; after `build:all` no file of `dist` or `packages/site/dist` holds `jsqr`, and nothing in `packages/site/src` imports the encoder yet. |

The library sources are untouched, so its size rows are those of `main`; `npm run size` was not run. The bundle of the site is unchanged: nothing imports the new file. The encoder alone, built and minified with Vite on Node 22.21.1, darwin arm64: 3 730 bytes, 1 851 gzip; what it adds to the bundle against 80 kB is measured with the card (US3.2).

## Review

`sdd-reviewer` (claude-opus-5-6) found no defect in `qrCode.ts`: 357 addresses under all eight masks gave the matrices of `qrcodegen`, and `jsqr` read each address back under the mask the encoder chose. It found gaps in the tests (11 of 22 mutations survived) and three faults in the record and the handoff; all seven findings were accepted and fixed.

## Not verified

- No phone or camera scan and no rendered card: US3.2.
- The capacities and the tables against the printed standard.

## Departures

- The field of the mask is `maskPattern`, not `mask`: the guard over the stylesheets of `src/widgets` reads `mask:` as a CSS mask.
- `plateOf` and `penalties` are exported for their tests.
