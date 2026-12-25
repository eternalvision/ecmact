import jsQR from 'jsqr';
import { describe, expect, it } from 'vitest';
import { penalties, plateOf, qrCode, type QrCode } from '@site/widgets/qrCode';
import { maskReferences, references, sizeReferences } from '@tests/widgets/qrFixtures';

/** The sizes the encoder writes. */
const sizes = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** The bytes a size holds at level H, as `qrcodegen` 1.8.0 takes them (`measure/us3.1-record.md`). */
const capacities = [7, 14, 24, 34, 44, 58, 64, 84, 98, 119];

/** The side of the plate by size, derived apart from the encoder from the tables of `qrcodegen` (same record). */
const plates = [3, 5, 5, 7, 7, 9, 0, 0, 0, 0];

/** The codewords of each size, and the modules left over after them, by the standard. */
const codewords = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346];
const leftOver = [0, 7, 7, 7, 7, 7, 0, 0, 0, 0];

/** The centres of the alignment patterns by size. */
const centres = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

/** The 15 bits of format information of level H for the masks 0 to 7, by the standard. */
const formats = [0x1689, 0x13be, 0x1ce7, 0x19d0, 0x0762, 0x0255, 0x0d0c, 0x083b];

/** The 18 bits of version information of the sizes 7 to 10, by the standard. */
const versions: Record<number, number> = { 7: 0x07c94, 8: 0x085bc, 9: 0x09a99, 10: 0x0a4d3 };

/** Encodes an address that has a code. */
const codeOf = (address: string, mask?: number): QrCode => {
  const result = qrCode(address, mask);
  if ('reason' in result) throw new Error(`no code: ${result.reason}`);
  return result;
};

/** A matrix written as the fixtures write one. */
const rowsOf = (modules: boolean[][]) =>
  modules.map((row) => row.map((dark) => (dark ? '1' : '0')).join(''));

/** A matrix from rows of `1` dark and `0` light. */
const matrix = (rows: string[]) => rows.map((row) => [...row].map((module) => module === '1'));

/** The whole numbers from 0 up to a length. */
const range = (length: number) => Array.from({ length }, (_, index) => index);

/**
 * Lists the runs of one colour along a line.
 *
 * @param line - The modules of the line.
 * @returns The lengths of the runs.
 */
const runs = (line: boolean[]) =>
  line.reduce<number[]>(
    (found, dark, index) =>
      index > 0 && line[index - 1] === dark
        ? [...found.slice(0, -1), found[found.length - 1]! + 1]
        : [...found, 1],
    [],
  );

/** Reads bits from the places given, the first place the lowest bit. */
const bitsAt = (code: QrCode, places: [number, number][]) =>
  places.reduce((value, [x, y], bit) => value | (Number(code.modules[y]![x]) << bit), 0);

describe('the reference codes (R01, AC-02)', () => {
  it.each(references)('writes $name module for module', ({ address, size, mask, rows }) => {
    const code = codeOf(address, mask);
    expect([code.size, code.maskPattern]).toEqual([size, mask]);
    expect(rowsOf(code.modules)).toEqual(rows);
  });

  it.each(sizeReferences)('writes $name module for module', ({ address, size, mask, rows }) => {
    const code = codeOf(address, mask);
    expect([code.size, code.maskPattern]).toEqual([size, mask]);
    expect(rowsOf(code.modules)).toEqual(rows);
  });

  it('has a reference of every size', () => {
    const covered = [...references, ...sizeReferences].map(({ size }) => size);
    expect([...new Set(covered)].sort((a, b) => a - b)).toEqual(sizes);
  });

  it.each(maskReferences)('writes a usual address under $name', ({ address, mask, rows }) => {
    expect(rowsOf(codeOf(address, mask).modules)).toEqual(rows);
  });

  it('holds the shortest, a usual, the longest and an address outside ASCII', () => {
    const bytes = references.map(({ address }) => new TextEncoder().encode(address).length);
    expect(Math.min(...bytes)).toBeLessThanOrEqual(8);
    expect(Math.max(...bytes)).toBe(119);
    expect(references.some(({ address }) => /[^\x20-\x7e]/.test(address))).toBe(true);
  });
});

describe('the choice of the mask (AC-02)', () => {
  it('counts runs of five and more in a row and in a column', () => {
    expect(penalties(matrix(['11111']))[0]).toBe(3);
    expect(penalties(matrix(['0000000']))[0]).toBe(5);
    expect(penalties(matrix(['1', '1', '1', '1', '1', '1']))[0]).toBe(4);
    expect(penalties(matrix(['11110000']))[0]).toBe(0);
    expect(penalties(matrix(['1111100000']))[0]).toBe(6);
  });

  it('counts every square of two by two of one colour, overlapping ones too', () => {
    expect(penalties(matrix(['11', '11']))[1]).toBe(3);
    expect(penalties(matrix(['000', '000']))[1]).toBe(6);
    expect(penalties(matrix(['10', '11']))[1]).toBe(0);
  });

  it('counts a line that reads as a finder, with four light modules before or after it', () => {
    const found = ['10111010000', '00001011101', '000010111010000', '1011101', '0101110100'];
    found.forEach((row) => expect(penalties(matrix([row]))[2], row).toBe(40));
    expect(penalties(matrix([...'10111010000']))[2]).toBe(40);
    const none = ['11011101011', '1111111', '1010101'];
    none.forEach((row) => expect(penalties(matrix([row]))[2], row).toBe(0));
    expect(penalties(matrix(['101110100001011101']))[2]).toBe(80);
    // light on one side is enough: only before, only after, and on neither.
    expect(penalties(matrix(['0000101110101']))[2]).toBe(40);
    expect(penalties(matrix(['1010111010000']))[2]).toBe(40);
    expect(penalties(matrix(['10101110101']))[2]).toBe(0);
  });

  it('counts every whole step of five percent between the dark share and a half', () => {
    const shares: [number, number][] = [
      [50, 0],
      [54, 0],
      [55, 10],
      [46, 0],
      [45, 10],
      [0, 100],
      [100, 100],
    ];
    shares.forEach(([dark, points]) => {
      const rows = range(10).map((y) =>
        range(10)
          .map((x) => (y * 10 + x < dark ? '1' : '0'))
          .join(''),
      );
      expect(penalties(matrix(rows))[3], `${dark}%`).toBe(points);
    });
  });

  it('takes the lower of two masks with the same points', () => {
    // masks 2 and 3 tie for the first, masks 5 and 6 for the second.
    expect(codeOf('tel:30').maskPattern).toBe(2);
    expect(codeOf('tel:165').maskPattern).toBe(5);
  });

  it('takes the mask with the fewest points', () => {
    references.forEach(({ address }) => {
      const points = range(8).map((mask) =>
        penalties(codeOf(address, mask).modules).reduce((sum, part) => sum + part),
      );
      expect(codeOf(address).maskPattern, address).toBe(points.indexOf(Math.min(...points)));
    });
  });
});

describe('the function patterns (R02, AC-03)', () => {
  const codes = sizes.map((size) => codeOf('a'.repeat(capacities[size - 1]!)));

  it('names the size, the mask and a square of 17 plus four times the size', () => {
    codes.forEach((code, index) => {
      expect(code.size).toBe(sizes[index]);
      expect(code.maskPattern).toBeGreaterThanOrEqual(0);
      expect(code.maskPattern).toBeLessThan(8);
      const width = 17 + 4 * code.size;
      expect(code.modules.map((row) => row.length)).toEqual(Array(width).fill(width));
      expect(code.isFunction.map((row) => row.length)).toEqual(Array(width).fill(width));
    });
  });

  it('marks as function patterns every module that holds no codeword', () => {
    codes.forEach((code, index) => {
      const free = code.isFunction.flat().filter((taken) => !taken).length;
      expect(free, `size ${code.size}`).toBe(codewords[index]! * 8 + leftOver[index]!);
    });
  });

  it('puts three finders of seven modules with their separators, each line reading 1:1:3:1:1', () => {
    codes.forEach((code) => {
      const far = code.modules.length - 7;
      const corners: [number, number][] = [
        [0, 0],
        [far, 0],
        [0, far],
      ];
      corners.forEach(([left, top]) => {
        for (let y = -1; y <= 7; y++)
          for (let x = -1; x <= 7; x++) {
            const at = code.modules[top + y]?.[left + x];
            if (at === undefined) continue;
            const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3));
            expect(at, `size ${code.size}, ${left + x},${top + y}`).toBe(ring !== 2 && ring !== 4);
            expect(code.isFunction[top + y]![left + x]).toBe(true);
          }
        const lines = [
          (step: number) => code.modules[top + 3]![left + step]!,
          (step: number) => code.modules[top + step]![left + 3]!,
          (step: number) => code.modules[top + step]![left + step]!,
          (step: number) => code.modules[top + step]![left + 6 - step]!,
        ];
        lines.forEach((line) => expect(runs(range(7).map(line))).toEqual([1, 1, 3, 1, 1]));
      });
    });
  });

  it('puts the timing and the alignment patterns where the standard has them', () => {
    codes.forEach((code) => {
      const width = code.modules.length;
      for (let at = 8; at < width - 8; at++) {
        expect(code.modules[6]![at]).toBe(at % 2 === 0);
        expect(code.modules[at]![6]).toBe(at % 2 === 0);
        expect(code.isFunction[6]![at] && code.isFunction[at]![6]).toBe(true);
      }
      const places = centres[code.size - 1]!;
      const last = places[places.length - 1];
      places.forEach((cx) =>
        places.forEach((cy) => {
          // the three corners belong to the finders.
          if ((cx === 6 && (cy === 6 || cy === last)) || (cy === 6 && cx === last)) return;
          for (let y = -2; y <= 2; y++)
            for (let x = -2; x <= 2; x++) {
              const ring = Math.max(Math.abs(x), Math.abs(y));
              expect(code.modules[cy + y]![cx + x], `size ${code.size}, ${cx},${cy}`).toBe(
                ring !== 1,
              );
              expect(code.isFunction[cy + y]![cx + x]).toBe(true);
            }
        }),
      );
    });
  });

  it('writes the format information twice, with the dark module', () => {
    const address = 'https://ecmact.dev/';
    formats.forEach((format, mask) => {
      const code = codeOf(address, mask);
      const width = code.modules.length;
      const first: [number, number][] = [
        ...range(6).map((i): [number, number] => [8, i]),
        [8, 7],
        [8, 8],
        [7, 8],
        ...range(6).map((i): [number, number] => [5 - i, 8]),
      ];
      const second: [number, number][] = [
        ...range(8).map((i): [number, number] => [width - 1 - i, 8]),
        ...range(7).map((i): [number, number] => [8, width - 7 + i]),
      ];
      expect([bitsAt(code, first), bitsAt(code, second)], `mask ${mask}`).toEqual([format, format]);
      expect(code.modules[width - 8]![8]).toBe(true);
      [...first, ...second, [8, width - 8] as const].forEach(([x, y]) =>
        expect(code.isFunction[y]![x]).toBe(true),
      );
    });
  });

  it('writes the version information twice from size 7 on, and none below', () => {
    codes.forEach((code) => {
      const width = code.modules.length;
      const block = range(18).map((i): [number, number] => [
        width - 11 + (i % 3),
        Math.floor(i / 3),
      ]);
      const mirrored = block.map(([x, y]): [number, number] => [y, x]);
      const bits = versions[code.size];
      if (bits === undefined) {
        expect(code.size).toBeLessThan(7);
        expect(block.every(([x, y]) => !code.isFunction[y]![x])).toBe(true);
        return;
      }
      expect([bitsAt(code, block), bitsAt(code, mirrored)]).toEqual([bits, bits]);
      [...block, ...mirrored].forEach(([x, y]) => expect(code.isFunction[y]![x]).toBe(true));
    });
  });
});

describe('the area of the plate (PL10, AC-04)', () => {
  it('is the side that the correction of every block allows, and none from size 7 on', () => {
    expect(sizes.map((size) => codeOf('a'.repeat(capacities[size - 1]!)).plate)).toEqual(plates);
  });

  it('shrinks until no block loses more than half of what it corrects, on planted codewords', () => {
    // a square of size 1 where every module holds a codeword of its own, all of one block that corrects 8.
    const holds = range(21).map((y) => range(21).map((x) => y * 21 + x));
    const free = holds.map((row) => row.map(() => false));
    const oneBlock = Array<number>(21 * 21).fill(0);
    // 25 and 9 codewords are too many, 1 is not.
    expect(plateOf(holds, free, oneBlock, 1)).toBe(1);
    // four modules to a codeword: the square of three touches at most four of them.
    const shared = range(21).map((y) => range(21).map((x) => (y >> 1) * 11 + (x >> 1)));
    expect(plateOf(shared, free, oneBlock, 1)).toBe(3);
    const taken = holds.map((row) => row.map(() => true));
    expect(plateOf(holds, taken, oneBlock, 1)).toBe(0);
  });

  it('allows four codewords of a block that corrects eight, and no fifth', () => {
    const free = range(21).map(() => range(21).map(() => false));
    /** A square that holds codeword 0 but for a codeword of its own on each corner of the square of three given. */
    const cornered = (corners: [number, number][]) => {
      const holds = range(21).map(() => range(21).map(() => 0));
      corners.forEach(([x, y], index) => (holds[y]![x] = index + 1));
      return holds;
    };
    const corners: [number, number][] = [
      [9, 9],
      [11, 9],
      [9, 11],
      [11, 11],
    ];
    const oneBlock = Array<number>(5).fill(0);
    expect(plateOf(cornered(corners.slice(0, 3)), free, oneBlock, 1)).toBe(5);
    expect(plateOf(cornered(corners), free, oneBlock, 1)).toBe(1);
  });

  it('refuses a square as soon as one block of several loses too much', () => {
    const holds = range(29).map((y) => range(29).map((x) => y * 29 + x));
    const free = holds.map((row) => row.map(() => false));
    // every codeword is of the first block but the one in the middle.
    const blockOf = Array<number>(29 * 29).fill(0);
    blockOf[14 * 29 + 14] = 1;
    expect(plateOf(holds, free, blockOf, 3)).toBe(1);
  });

  it('takes at most five modules of twenty-one and touches no function pattern', () => {
    sizes.forEach((size) => {
      const { plate, modules, isFunction } = codeOf('a'.repeat(capacities[size - 1]!));
      expect(plate).toBeLessThanOrEqual((modules.length * 5) / 21);
      const start = (modules.length - plate) / 2;
      range(plate).forEach((y) =>
        range(plate).forEach((x) => expect(isFunction[start + y]![start + x]).toBe(false)),
      );
    });
  });
});

/** What stands on the plate while the code is read: the decoder may count on none of it. */
const covers = {
  plain: (dark: boolean) => dark,
  dark: () => true,
  light: () => false,
  inverted: (dark: boolean) => !dark,
};

/**
 * Paints a code into pixels, on a light ground of four modules, and reads it with `jsqr`.
 *
 * @param code - The code.
 * @param cover - What the area of the plate shows.
 * @returns What the decoder read.
 */
const decode = ({ modules, plate }: QrCode, cover: (dark: boolean) => boolean) => {
  const scale = 4;
  const ground = 4;
  const width = modules.length;
  const side = (width + 2 * ground) * scale;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  const start = (width - plate) / 2;
  const under = (at: number) => at >= start && at < start + plate;
  modules.forEach((row, y) =>
    row.forEach((module, x) => {
      if (!(under(x) && under(y) ? cover(module) : module)) return;
      for (let dy = 0; dy < scale; dy++)
        for (let dx = 0; dx < scale; dx++) {
          const at = (((y + ground) * scale + dy) * side + (x + ground) * scale + dx) * 4;
          pixels.fill(0, at, at + 3);
        }
    }),
  );
  return jsQR(pixels, side, side);
};

describe('a decoder reads the code (R04, AC-04)', () => {
  it.each(references)('reads $name back, whatever covers its plate', ({ address }) => {
    const code = codeOf(address);
    const bytes = [...new TextEncoder().encode(address)];
    Object.entries(covers).forEach(([name, cover]) => {
      const read = decode(code, cover);
      expect(read?.binaryData, name).toEqual(bytes);
      expect(read?.version, name).toBe(code.size);
    });
  });

  it('has a plate to cover in every size up to 6 among the references', () => {
    const covered = references.filter(({ address }) => codeOf(address).plate > 0);
    expect(covered.map(({ size }) => size)).toEqual([1, 2, 4, 6, 6]);
  });
});

describe('every size is read by a decoder (AC-01, AC-04)', () => {
  it.each(sizes)('reads size %i at its capacity, the plate inverted', (size) => {
    const address = 'a'.repeat(capacities[size - 1]!);
    expect(decode(codeOf(address), covers.inverted)?.data).toBe(address);
  });
});

describe('the size of the code (R05, AC-05)', () => {
  it.each(sizes)('takes size %i up to its capacity and the next one above it', (size) => {
    const most = capacities[size - 1]!;
    expect(codeOf('a'.repeat(most - 1)).size).toBe(size);
    expect(codeOf('a'.repeat(most)).size).toBe(size);
    if (size < 10) expect(codeOf('a'.repeat(most + 1)).size).toBe(size + 1);
    else expect(qrCode('a'.repeat(most + 1))).toEqual({ reason: 'long' });
  });

  it('counts the bytes of UTF-8, not the characters', () => {
    expect(codeOf('ž'.repeat(3)).size).toBe(1);
    expect(codeOf('ž'.repeat(4)).size).toBe(2);
    expect(qrCode('ž'.repeat(60))).toEqual({ reason: 'long' });
  });
});

describe('an address without a code (R07, AC-06)', () => {
  it('gives a reason and no matrix, and throws nothing', () => {
    expect(qrCode('')).toEqual({ reason: 'empty' });
    expect(qrCode('a'.repeat(5000))).toEqual({ reason: 'long' });
    expect(qrCode('', 3)).toEqual({ reason: 'empty' });
  });
});
