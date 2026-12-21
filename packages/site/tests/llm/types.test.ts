import { describe, expect, it } from 'vitest';
import { compareText, exportedNames, renderTypes } from '@site/llm/types';

const index = `export { b, renamed } from './core';
export { a } from './a';
export type { Shape, Kind, Deep, Held } from './types';
export { passed, taken, outer } from './pass';`;

const files = new Map([
  ['index.d.ts', index],
  [
    'a.d.ts',
    `/**\n * The a.\n *\n * @since 3.2.0\n */\ndeclare const a: Hidden;\ndeclare type Hidden = string;\nexport { a };`,
  ],
  [
    'core/index.d.ts',
    `export declare function b(x: string): void;\nexport declare function b(x: number): void;\nexport declare class renamed {}`,
  ],
  [
    'types/index.d.ts',
    `export * from './empty';\nexport * from './shapes';\nexport type { Kind, Held } from './shapes';`,
  ],
  ['types/empty.d.ts', 'export interface Other {}'],
  [
    'types/shapes.d.ts',
    `export interface Shape {}\nexport type Kind = 'a';\nexport declare const Deep: 1;\nexport type Held = 1;`,
  ],
  [
    'pass.d.ts',
    `import def from './unused';\nimport * as all from './unused';\nimport './unused';\nimport { other } from './unused';\nimport { original as passed, taken } from '../pass-from';\ndeclare const inner: 3;\nexport { inner as outer };\nexport { nothing };\nexport { passed, taken };`,
  ],
  ['pass-from.d.ts', 'export declare const original: 1;\nexport declare const taken: 2;'],
]);

const areas = { One: [{ name: 'a' }, { name: 'b' }] };

describe('exportedNames', () => {
  it('lists the names of the entry in code point order', () => {
    expect(exportedNames(files)).toEqual([
      'Deep',
      'Held',
      'Kind',
      'Shape',
      'a',
      'b',
      'outer',
      'passed',
      'renamed',
      'taken',
    ]);
  });

  it('stops at a statement whose names it cannot read', () => {
    for (const text of ["export * from './a';", 'export declare const x: 1;']) {
      expect(() => exportedNames(new Map([['index.d.ts', text]]))).toThrow('Not a named re-export');
    }
  });
});

describe('renderTypes', () => {
  it('writes the values of each area, then the other exports', () => {
    const text = renderTypes(files, areas);
    expect(text).toContain(`## One

### \`a\`

\`\`\`ts
/**
 * The a.
 *
 * @since 3.2.0
 */
declare const a: Hidden;

declare type Hidden = string;
\`\`\``);
    expect(text).toContain('b(x: string): void;\nexport declare function b(x: number): void;');
    expect(text).toContain('## Types\n\n### `Deep`');
    expect(text).toContain('export declare const original: 1;');
    expect(text).toContain('export declare const taken: 2;');
    expect(text).toContain('### `outer`\n\n```ts\n// exported as outer\ndeclare const inner: 3;');
    expect(text).not.toContain('Other');
    expect(text.match(/^### /gm)).toHaveLength(10);
  });

  it('stops at an entry of an area that the build does not export', () => {
    expect(() => renderTypes(files, { One: [{ name: 'gone' }] })).toThrow('gone');
  });

  it('stops at an export without a declaration or a file', () => {
    const lost = new Map([
      ['index.d.ts', "export { a } from './a';"],
      ['a.d.ts', 'export * from "./empty";'],
      ['empty.d.ts', ''],
    ]);
    expect(() => renderTypes(lost, {})).toThrow('No declaration of a');
    expect(() => renderTypes(new Map([['index.d.ts', "export { a } from './x/a';"]]), {})).toThrow(
      'No declaration file',
    );
  });
});

describe('the declarations a block refers to', () => {
  const made = new Map([
    ['index.d.ts', "export { a } from './a';\nexport type { Open } from './open';"],
    [
      'a.d.ts',
      `import { Near } from './near';
import { Open } from './open';
declare const Base: { new (): object };
declare class Inner extends Base {
  far: import('./far').Far<Open>;
  kind: typeof Base;
  all: Near.Deep | Missing;
  again: Near;
}
export declare const a: (value: Inner) => Inner;`,
    ],
    ['near.d.ts', 'export interface Near { self: Near; }'],
    ['open.d.ts', 'export interface Open {}'],
    ['far.d.ts', 'export type Far<T> = T;'],
  ]);

  it('follows them, leaves out the other entries and drops the paths of the build', () => {
    const text = renderTypes(made, {});
    const own = text.split('### `a`')[1] as string;
    for (const declaration of ['class Inner', 'const Base', 'type Far<T>', 'interface Near']) {
      expect(own.split(declaration), declaration).toHaveLength(2);
    }
    expect(own).toContain('far: Far<Open>;');
    expect(own).not.toContain('import(');
    expect(own).not.toContain('interface Open');
  });
});

describe('compareText', () => {
  it('orders by code points', () => {
    expect([compareText('a', 'b'), compareText('b', 'a'), compareText('a', 'a')]).toEqual([
      -1, 1, 0,
    ]);
  });
});
