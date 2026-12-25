/**
 * The encoder of the code of `qr-share`: QR Code Model 2 by ISO/IEC 18004, byte mode at level H, in the sizes 1 to 10
 * (PL10, R01). It draws nothing.
 */

/** A code that holds an address. */
export interface QrCode {
  /** The size (the version of the standard), from 1 to 10: a side of 17 plus four times the size. */
  size: number;
  /** The mask pattern, from 0 to 7. */
  maskPattern: number;
  /** The modules by row, then by column: `true` is dark. */
  modules: boolean[][];
  /** Which modules belong to a function pattern, the format and version information among them. */
  isFunction: boolean[][];
  /**
   * The side in modules of the largest square in the middle that may be covered: at most five twenty-firsts of the
   * width, over no function pattern, and in every block over at most half of the codewords it can correct (PL10). It is
   * 0 where there is no such square.
   */
  plate: number;
}

/** Why an address has no code. */
export interface QrRefusal {
  /** `empty` without an address, `long` for one that no size up to 10 holds. */
  reason: 'empty' | 'long';
}

/** The data codewords of the sizes 1 to 10 at level H. */
const dataCodewords = [9, 16, 26, 36, 46, 60, 66, 86, 100, 122];
/** The correction codewords of each block. */
const correctionCodewords = [17, 28, 22, 16, 22, 28, 26, 26, 24, 28];
/** The blocks of each size. */
const blockCounts = [1, 1, 2, 4, 4, 4, 5, 6, 8, 8];

/** Where each of the masks 0 to 7 inverts a module. */
const maskRules: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/**
 * Writes a number in bits, the highest first.
 *
 * @param value - The number.
 * @param length - How many bits.
 * @returns The bits.
 */
const bitsOf = (value: number, length: number) => value.toString(2).padStart(length, '0');

/**
 * Multiplies two elements of the field of 256 that the standard computes in.
 *
 * @param a - One element.
 * @param b - The other.
 * @returns The product.
 */
const multiply = (a: number, b: number) => {
  let product = 0;
  for (let bit = 7; bit >= 0; bit--) {
    product = (product << 1) ^ ((product >> 7) * 0x11d);
    product ^= ((b >> bit) & 1) * a;
  }
  return product;
};

/**
 * Computes the Reed-Solomon correction codewords of a block.
 *
 * @param data - The data codewords of the block.
 * @param length - How many correction codewords.
 * @returns The correction codewords.
 */
const correction = (data: number[], length: number) => {
  // the generator polynomial, without its leading 1.
  const divisor = [...Array<number>(length - 1).fill(0), 1];
  let root = 1;
  for (let i = 0; i < length; i++) {
    for (let j = 0; j < length; j++)
      divisor[j] = multiply(divisor[j] as number, root) ^ (divisor[j + 1] ?? 0);
    root = multiply(root, 2);
  }
  return data.reduce((rest, codeword) => {
    const factor = codeword ^ (rest[0] as number);
    return divisor.map((term, i) => (rest[i + 1] ?? 0) ^ multiply(term, factor));
  }, Array<number>(length).fill(0));
};

/**
 * Makes the codewords of a code in the order they are placed: the data with its padding, split into blocks, and the
 * correction of every block, both interleaved.
 *
 * @param bits - The mode, the length, the bytes and the terminator, whole bytes.
 * @param size - The size.
 * @returns The codewords, and for each the block it belongs to.
 */
const codewordsOf = (bits: string, size: number) => {
  const length = dataCodewords[size - 1] as number;
  const data = (bits.match(/.{8}/g) as string[]).map((byte) => parseInt(byte, 2));
  for (let pad = 0xec; data.length < length; pad ^= 0xec ^ 0x11) data.push(pad);
  const count = blockCounts[size - 1] as number;
  const short = Math.floor(length / count);
  let start = 0;
  // the last blocks hold one codeword more where the data does not divide evenly.
  const blocks = Array.from({ length: count }, (_, i) =>
    data.slice(start, (start += short + Number(i >= count - (length % count)))),
  );
  const checks = blocks.map((block) => correction(block, correctionCodewords[size - 1] as number));
  const codewords: number[] = [];
  const blockOf: number[] = [];
  [blocks, checks].forEach((parts) => {
    for (let i = 0; i < Math.max(...parts.map((part) => part.length)); i++)
      parts.forEach((part, block) => {
        if (i >= part.length) return;
        codewords.push(part[i] as number);
        blockOf.push(block);
      });
  });
  return { codewords, blockOf };
};

/**
 * Appends the remainder of a BCH code to its data.
 *
 * @param data - The data bits.
 * @param degree - The degree of the generator.
 * @param generator - The generator.
 * @returns The data followed by the remainder.
 */
const protect = (data: number, degree: number, generator: number) => {
  let rest = data;
  for (let i = 0; i < degree; i++) rest = (rest << 1) ^ ((rest >> (degree - 1)) * generator);
  return (data << degree) | rest;
};

/**
 * Draws the function patterns of a size on an empty square.
 *
 * @param size - The size.
 * @returns The square, which of its modules are function patterns, and how to write one of them.
 */
const frame = (size: number) => {
  const width = 17 + 4 * size;
  /**
   * Makes a light square of the side of the code.
   *
   * @returns The square, by row.
   */
  const grid = () => Array.from({ length: width }, () => Array<boolean>(width).fill(false));
  const modules = grid();
  const isFunction = grid();
  /**
   * Writes one module of a function pattern.
   *
   * @param x - The column.
   * @param y - The row.
   * @param dark - Whether it is dark.
   */
  const set = (x: number, y: number, dark: boolean) => {
    (modules[y] as boolean[])[x] = dark;
    (isFunction[y] as boolean[])[x] = true;
  };
  /**
   * Draws the rings around a centre, without what falls outside the square.
   *
   * @param cx - The column of the centre.
   * @param cy - The row of the centre.
   * @param radius - How far out the rings go.
   * @param dark - Whether the ring at a distance is dark.
   */
  const rings = (cx: number, cy: number, radius: number, dark: (ring: number) => boolean) => {
    for (let y = -radius; y <= radius; y++)
      for (let x = -radius; x <= radius; x++)
        if (modules[cy + y]?.[cx + x] !== undefined)
          set(cx + x, cy + y, dark(Math.max(Math.abs(x), Math.abs(y))));
  };
  for (let i = 8; i < width - 8; i++) {
    set(i, 6, i % 2 === 0);
    set(6, i, i % 2 === 0);
  }
  // the finders, each with its separator as the fourth ring.
  const finders: [number, number][] = [
    [3, 3],
    [width - 4, 3],
    [3, width - 4],
  ];
  finders.forEach(([cx, cy]) => rings(cx, cy, 4, (ring) => ring !== 2 && ring !== 4));
  const last = width - 7;
  const places = size === 1 ? [] : size < 7 ? [6, last] : [6, (width - 1) / 2, last];
  places.forEach((cx) =>
    places.forEach((cy) => {
      const onFinder = (cx === 6 && (cy === 6 || cy === last)) || (cx === last && cy === 6);
      if (!onFinder) rings(cx, cy, 2, (ring) => ring !== 1);
    }),
  );
  if (size >= 7) {
    const version = protect(size, 12, 0x1f25);
    for (let i = 0; i < 18; i++) {
      const dark = ((version >> i) & 1) === 1;
      set(width - 11 + (i % 3), Math.floor(i / 3), dark);
      set(Math.floor(i / 3), width - 11 + (i % 3), dark);
    }
  }
  return { modules, isFunction, set };
};

/**
 * Writes the level H and a mask in the two places of the format information, and the dark module.
 *
 * @param set - How a function module is written.
 * @param width - The side of the square.
 * @param maskPattern - The mask.
 */
const writeFormat = (
  set: (x: number, y: number, dark: boolean) => void,
  width: number,
  maskPattern: number,
) => {
  // the bits of level H are 10.
  const format = protect((2 << 3) | maskPattern, 10, 0x537) ^ 0x5412;
  for (let i = 0; i < 15; i++) {
    const dark = ((format >> i) & 1) === 1;
    // beside the finder at the top left, stepping over the timing patterns.
    if (i < 8) set(8, i < 6 ? i : i + 1, dark);
    else set(i === 8 ? 7 : 14 - i, 8, dark);
    // split between the other two finders.
    if (i < 8) set(width - 1 - i, 8, dark);
    else set(8, width - 15 + i, dark);
  }
  set(8, width - 8, true);
};

/**
 * Places the codewords in the modules that are free, two columns at a time from the right, up and down in turn.
 *
 * @param modules - The square, which is written to.
 * @param isFunction - The modules that stay.
 * @param codewords - The codewords.
 * @returns For each module the codeword it holds a bit of, or -1.
 */
const place = (modules: boolean[][], isFunction: boolean[][], codewords: number[]) => {
  const width = modules.length;
  const holds = modules.map((row) => row.map(() => -1));
  let bit = 0;
  let upward = true;
  for (let right = width - 1; right > 0; right -= 2) {
    // the column of the vertical timing pattern is no part of a pair.
    if (right === 6) right = 5;
    for (let step = 0; step < width; step++) {
      const y = upward ? width - 1 - step : step;
      [right, right - 1].forEach((x) => {
        if (isFunction[y]?.[x] || bit >= codewords.length * 8) return;
        const index = bit >> 3;
        const codeword = codewords[index] as number;
        (modules[y] as boolean[])[x] = ((codeword >> (7 - (bit & 7))) & 1) === 1;
        (holds[y] as number[])[x] = index;
        bit++;
      });
    }
    upward = !upward;
  }
  return holds;
};

/**
 * Finds the largest square in the middle that the correction of every block can do without (PL10).
 *
 * @param holds - For each module the codeword it holds.
 * @param isFunction - The function modules.
 * @param blockOf - For each codeword its block.
 * @param size - The size.
 * @returns The side in modules, or 0.
 */
export const plateOf = (
  holds: number[][],
  isFunction: boolean[][],
  blockOf: number[],
  size: number,
) => {
  const width = holds.length;
  // a block corrects half as many codewords as it has correction codewords.
  const corrects = Math.floor((correctionCodewords[size - 1] as number) / 2);
  let side = Math.floor((width * 5) / 21);
  if (side % 2 === 0) side--;
  for (; side > 0; side -= 2) {
    const start = (width - side) / 2;
    /**
     * Takes the part of a square that the plate covers.
     *
     * @param square - The square, by row.
     * @returns The modules under the plate.
     */
    const under = <T>(square: T[][]) =>
      square.slice(start, start + side).flatMap((row) => row.slice(start, start + side));
    if (under(isFunction).includes(true)) continue;
    const touched = Array<number>(blockCounts[size - 1] as number).fill(0);
    // the remainder modules, which hold no codeword, are never in the middle.
    new Set(under(holds)).forEach((index) => {
      const block = blockOf[index] as number;
      touched[block] = (touched[block] as number) + 1;
    });
    if (touched.every((count) => count * 2 <= corrects)) break;
  }
  return Math.max(side, 0);
};

/**
 * Scores a matrix by the four rules of the standard that a mask is chosen with. The ground around the matrix counts as
 * light for the third.
 *
 * @param modules - The matrix.
 * @returns The points for runs of one colour, for squares of two by two, for lines that read as a finder and for the
 *   share of dark modules.
 */
export const penalties = (modules: boolean[][]) => {
  const columns = (modules[0] as boolean[]).map((_, x) => modules.map((row) => row[x]));
  const lines = [...modules, ...columns].map((line) => line.map((dark) => Number(dark)).join(''));
  const runs = lines
    .flatMap((line) => line.match(/0{5,}|1{5,}/g) ?? [])
    .reduce((sum, run) => sum + run.length - 2, 0);
  const squares = modules.slice(1).reduce((sum, row, y) => {
    const above = modules[y] as boolean[];
    const same = row
      .slice(1)
      .filter((next, x) => [row[x], above[x], above[x + 1]].every((other) => other === next));
    return sum + 3 * same.length;
  }, 0);
  const finders = lines.reduce((sum, line) => {
    const ground = `0000${line}0000`;
    let points = 0;
    for (let at = ground.indexOf('1011101'); at >= 0; at = ground.indexOf('1011101', at + 1))
      if (ground.slice(at - 4, at) === '0000' || ground.slice(at + 7, at + 11) === '0000')
        points += 40;
    return sum + points;
  }, 0);
  const all = modules.flat();
  const dark = all.filter(Boolean).length;
  const share = 10 * Math.floor(Math.abs(dark * 20 - all.length * 10) / all.length);
  return [runs, squares, finders, share];
};

/**
 * Encodes an address in the smallest code of level H that holds its bytes in UTF-8.
 *
 * @param address - The address.
 * @param maskPattern - A mask from 0 to 7 to use; without it the one with the fewest penalty points, the lowest of
 *   equals.
 * @returns The code, or why there is none.
 */
export const qrCode = (address: string, maskPattern?: number): QrCode | QrRefusal => {
  const bytes = [...new TextEncoder().encode(address)];
  if (bytes.length === 0) return { reason: 'empty' };
  /**
   * Tells how many bits give the length in a size.
   *
   * @param size - The size.
   * @returns 8 up to size 9, then 16.
   */
  const counted = (size: number) => (size < 10 ? 8 : 16);
  const size =
    dataCodewords.findIndex((length, i) => 4 + counted(i + 1) + bytes.length * 8 <= length * 8) + 1;
  if (size === 0) return { reason: 'long' };
  // byte mode, the length, the bytes and the terminator, which together always end on a byte.
  const bits = `0100${bitsOf(bytes.length, counted(size))}${bytes.map((byte) => bitsOf(byte, 8)).join('')}0000`;
  const { codewords, blockOf } = codewordsOf(bits, size);
  const { modules, isFunction, set } = frame(size);
  // the format is reserved before the data is placed, and written again for every mask.
  writeFormat(set, modules.length, 0);
  const holds = place(modules, isFunction, codewords);
  /**
   * Applies a mask and its format information to the square.
   *
   * @param chosen - The mask.
   * @returns The masked modules.
   */
  const masked = (chosen: number) => {
    writeFormat(set, modules.length, chosen);
    return modules.map((row, y) =>
      row.map(
        (dark, x) =>
          dark !==
          (!isFunction[y]?.[x] && (maskRules[chosen] as (x: number, y: number) => boolean)(x, y)),
      ),
    );
  };
  /**
   * Counts the penalty points under a mask.
   *
   * @param chosen - The mask.
   * @returns The points of the four rules together.
   */
  const points = (chosen: number) => penalties(masked(chosen)).reduce((sum, part) => sum + part);
  const scores = maskPattern === undefined ? maskRules.map((_, i) => points(i)) : [];
  const chosen = maskPattern ?? scores.indexOf(Math.min(...scores));
  return {
    size,
    maskPattern: chosen,
    modules: masked(chosen),
    isFunction,
    plate: plateOf(holds, isFunction, blockOf, size),
  };
};
