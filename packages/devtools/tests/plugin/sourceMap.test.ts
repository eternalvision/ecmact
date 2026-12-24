import { describe, expect, it } from 'vitest';
import { originalPosition } from '@dev/plugin/sourceMap';

describe('originalPosition', () => {
  // two segments: column 0 to (0, 0), column 4 to (2, 2)
  const line = 'AAAA,IAEE';

  it('takes the segment that covers the column', () => {
    expect(originalPosition(line, 0, 0)).toEqual({ source: 0, line: 0, column: 0 });
    expect(originalPosition(line, 0, 3)).toEqual({ source: 0, line: 0, column: 0 });
    expect(originalPosition(line, 0, 4)).toEqual({ source: 0, line: 2, column: 2 });
    expect(originalPosition(line, 0, 90)).toEqual({ source: 0, line: 2, column: 2 });
  });

  it('takes the first segment for a column before it', () => {
    expect(originalPosition('IAAA', 0, 0)).toEqual({ source: 0, line: 0, column: 0 });
  });

  it('carries the source, the line and the column over the lines, and the column of a line from 0', () => {
    // second line: column 0, source +1, line +1, column -2
    expect(originalPosition(`${line};ACCF`, 1, 0)).toEqual({ source: 1, line: 3, column: 0 });
  });

  it('reads long and negative numbers and the name of a segment', () => {
    // 'gB' is 16, 'D' is -1
    expect(originalPosition('AAgBAA', 0, 0)).toEqual({ source: 0, line: 16, column: 0 });
    expect(originalPosition('AAEA;AADA', 1, 0)).toEqual({ source: 0, line: 1, column: 0 });
  });

  it.each([
    ['a line the map does not have', 'AAAA', 1, 0],
    ['an empty line', 'AAAA;;AACA', 1, 0],
    ['an empty map', '', 0, 0],
    ['a segment without a source', 'AAAA,E', 0, 2],
    ['a source before the first', 'ADAA', 0, 0],
    ['a line before the first', 'AADA', 0, 0],
    ['a column before the first', 'AAAD', 0, 0],
    ['a number too long to hold', `AA${'g'.repeat(300)}BA`, 0, 0],
  ])('answers nothing for %s', (_name, mappings, lineNumber, column) => {
    expect(originalPosition(mappings, lineNumber, column)).toBeUndefined();
  });
});
