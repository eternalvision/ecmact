import { describe, expect, it } from 'vitest';
import { originalLine, readSourceMap } from '@play/sourceMap';

/** The emits of the spike (US0.1, item 7): an erased `interface` and a blank line move the later lines up. */
const emitted = {
  'top-level throw':
    "const a = 1;\nthrow new Error('top ' + a);\nexport {};\n//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoibWFpbi5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4uL21haW4udHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsTUFBTSxDQUFDLEdBQVcsQ0FBQyxDQUFDO0FBRXBCLE1BQU0sSUFBSSxLQUFLLENBQUMsTUFBTSxHQUFHLENBQUMsQ0FBQyxDQUFDO0FBQzVCLE9BQU8sRUFBRSxDQUFDIn0=",
  'throw in a timer':
    "setTimeout(() => {\n    throw new Error('later');\n}, 0);\n//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoibWFpbi5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4uL21haW4udHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBSUEsVUFBVSxDQUFDLEdBQUcsRUFBRTtJQUNkLE1BQU0sSUFBSSxLQUFLLENBQUMsT0FBTyxDQUFDLENBQUM7QUFDM0IsQ0FBQyxFQUFFLENBQUMsQ0FBQyxDQUFDIn0=",
  'throw through the runtime':
    "import { computed } from 'ecmact';\ncomputed(() => {\n    throw new Error('inside');\n}).value;\n//# sourceMappingURL=data:application/json;base64,eyJ2ZXJzaW9uIjozLCJmaWxlIjoibWFpbi5qcyIsInNvdXJjZVJvb3QiOiIiLCJzb3VyY2VzIjpbIi4uL21haW4udHMiXSwibmFtZXMiOltdLCJtYXBwaW5ncyI6IkFBQUEsT0FBTyxFQUFFLFFBQVEsRUFBRSxNQUFNLFFBQVEsQ0FBQztBQUVsQyxRQUFRLENBQUMsR0FBRyxFQUFFO0lBQ1osTUFBTSxJQUFJLEtBQUssQ0FBQyxRQUFRLENBQUMsQ0FBQztBQUM1QixDQUFDLENBQUMsQ0FBQyxLQUFLLENBQUMifQ==",
};

/**
 * Writes an emit with a map of the given mappings.
 *
 * @param mappings - The `mappings` of the map.
 * @returns The emitted text.
 */
const withMap = (mappings: string): string =>
  `x\n//# sourceMappingURL=data:application/json;base64,${btoa(JSON.stringify({ mappings }))}`;

describe('readSourceMap and originalLine (PG10)', () => {
  it.each([
    ['top-level throw', 2, 3],
    ['throw in a timer', 2, 6],
    ['throw through the runtime', 3, 4],
  ] as const)('maps the emitted line of "%s" back to the line of main.ts', (name, line, source) => {
    const map = readSourceMap(emitted[name]);

    expect(map).toBeDefined();
    expect(originalLine(map ?? [], line, 1)).toBe(source);
    // the column of an engine that counts past the start of the line
    expect(originalLine(map ?? [], line, 9)).toBe(source);
  });

  it('keeps the line that a column falls in when a line has more than one segment', () => {
    // line 1: column 0 is source line 1, column 5 is source line 3 (+2 lines)
    const map = readSourceMap(withMap('AAAA,KAEA'));

    expect(originalLine(map ?? [], 1, 1)).toBe(1);
    expect(originalLine(map ?? [], 1, 5)).toBe(1);
    expect(originalLine(map ?? [], 1, 7)).toBe(3);
  });

  it('reads negative steps, steps of more than one digit and a segment with no source', () => {
    // 1: AAgCA = line +32 ("gC" is 32 lines), 2: AACA,E (a lone column) then AAD0.. none; third line goes back by one
    const map = readSourceMap(withMap('AAkDA;E,AACA;AADA'));

    expect(originalLine(map ?? [], 1, 1)).toBe(51);
    expect(originalLine(map ?? [], 2, 1)).toBe(52);
    expect(originalLine(map ?? [], 3, 1)).toBe(51);
  });

  it('says nothing for a line that has no mapping or does not exist', () => {
    const map = readSourceMap(withMap('AAAA;;AACA'));

    expect(originalLine(map ?? [], 2, 1)).toBeUndefined();
    expect(originalLine(map ?? [], 9, 1)).toBeUndefined();
  });

  it('knows an emit without a map, with a map that is not JSON and with one that has no mappings', () => {
    expect(readSourceMap('const a = 1;\n')).toBeUndefined();
    expect(
      readSourceMap('x\n//# sourceMappingURL=data:application/json;base64,!!!!'),
    ).toBeUndefined();
    expect(
      readSourceMap(`x\n//# sourceMappingURL=data:application/json;base64,${btoa('{}')}`),
    ).toBeUndefined();
  });
});
