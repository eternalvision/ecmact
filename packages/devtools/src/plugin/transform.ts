import { isAbsolute, relative } from 'node:path';
import { parseAst } from 'vite';

/** A file after the transform, with the way back to its source. */
export interface Transformed {
  /** The new code. */
  code: string;
  /** The source map, or `null` when no line moved. */
  map: string | null;
}

/** A node of the syntax tree, as far as the marks read it. */
interface Node {
  /** The kind of the node. */
  type: string;
  /** The offset of its first character. */
  start: number;
  /** The offset after its last character. */
  end: number;
  /** The other fields, whose shape depends on the kind. */
  [key: string]: unknown;
}

/** A text to put into the source, without a line break. */
interface Insertion {
  /** The offset of the source before which it goes. */
  at: number;
  /** The text. */
  text: string;
}

/** The imports from `ecmact` of one file, by the local name. */
interface Imports {
  /** The factories: `signal` and its peers, also under another name. */
  factories: Set<string>;
  /** `em`. */
  ems: Set<string>;
  /** The namespaces: `import * as E`. */
  namespaces: Set<string>;
}

/** The functions whose calls are marked. */
const factories = ['signal', 'computed', 'createStore', 'createRouter', 'resource'];

/** The parser language of each file kind that is marked. */
const languages: Record<string, 'js' | 'jsx' | 'ts' | 'tsx'> = {
  js: 'js',
  mjs: 'js',
  cjs: 'js',
  jsx: 'jsx',
  ts: 'ts',
  mts: 'ts',
  cts: 'ts',
  tsx: 'tsx',
};

/** The nodes that only wrap a value, so they change neither its name nor its callee. */
const wrappers = new Set([
  'ChainExpression',
  'ParenthesizedExpression',
  'TSAsExpression',
  'TSInstantiationExpression',
  'TSNonNullExpression',
  'TSSatisfiesExpression',
  'TSTypeAssertion',
]);

const helper = '__em_mark__';

/** The starts of tokens: words, and every other character that is not a space. */
const tokens = /[\p{ID_Continue}$\u200c\u200d]+|\S/gu;

/** A last character that would join a word written after it. */
const word = /[\p{ID_Continue}$\u200c\u200d]$/u;

const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/**
 * Whether a value is a node of the tree.
 *
 * @param value - The value of a field.
 * @returns Whether it is a node.
 */
const isNode = (value: unknown): value is Node =>
  typeof value === 'object' && value !== null && typeof (value as Node).type === 'string';

/**
 * Takes the wrappers off an expression.
 *
 * @param node - The expression.
 * @returns The expression inside.
 */
const unwrap = (node: Node): Node =>
  wrappers.has(node.type) ? unwrap(node.expression as Node) : node;

/**
 * Collects what a file imports from `ecmact`, without the imports of types.
 *
 * @param body - The statements of the file.
 * @returns The local names.
 */
const importsOf = (body: Node[]): Imports => {
  const imports: Imports = { factories: new Set(), ems: new Set(), namespaces: new Set() };
  for (const statement of body) {
    if (statement.type !== 'ImportDeclaration') continue;
    if ((statement.source as Node).value !== 'ecmact' || statement.importKind === 'type') continue;
    for (const specifier of statement.specifiers as Node[]) {
      const local = (specifier.local as Node).name as string;
      if (specifier.type === 'ImportNamespaceSpecifier') imports.namespaces.add(local);
      if (specifier.type !== 'ImportSpecifier' || specifier.importKind === 'type') continue;
      const imported = specifier.imported as Node;
      const name = (imported.name ?? imported.value) as string;
      if (factories.includes(name)) imports.factories.add(local);
      if (name === 'em') imports.ems.add(local);
    }
  }
  return imports;
};

/**
 * Whether a call makes a thing the tools name or place: a factory of `ecmact`, or an element of its `em`.
 *
 * @param call - The call.
 * @param imports - What the file imports.
 * @returns What it makes.
 */
const kindOf = (call: Node, imports: Imports): 'factory' | 'element' | undefined => {
  const callee = unwrap(call.callee as Node);
  if (callee.type === 'Identifier') {
    return imports.factories.has(callee.name as string) ? 'factory' : undefined;
  }
  if (callee.type !== 'MemberExpression') return undefined;
  const object = unwrap(callee.object as Node);
  const property = callee.computed ? undefined : ((callee.property as Node).name as string);
  if (object.type === 'Identifier') {
    const name = object.name as string;
    if (imports.ems.has(name)) return 'element';
    return imports.namespaces.has(name) && factories.includes(property as string)
      ? 'factory'
      : undefined;
  }
  const isEm =
    object.type === 'MemberExpression' &&
    !object.computed &&
    (object.property as Node).name === 'em' &&
    imports.namespaces.has(unwrap(object.object as Node).name as string);
  return isEm ? 'element' : undefined;
};

/**
 * Whether an expression may stop early at a `?.` of its own.
 *
 * @param node - The expression.
 * @returns Whether it holds an optional link.
 */
const isOptional = (node: Node): boolean =>
  node.optional === true ||
  [node.callee, node.object, node.expression].some((part) => isNode(part) && isOptional(part));

/**
 * The name of a key of a property or of a member.
 *
 * @param key - The key.
 * @returns The name, with `#` for a private one.
 */
const keyName = (key: Node): string => {
  if (key.type === 'PrivateIdentifier') return `#${key.name as string}`;
  return String(key.type === 'Literal' ? key.value : key.name);
};

/**
 * The name under which a value is declared, by the table of G07.
 *
 * @param node - The call.
 * @param ancestors - The nodes above it, the root first.
 * @returns The name, or `undefined` when the call is not declared under one.
 */
const nameOf = (node: Node, ancestors: Node[]): string | undefined => {
  let child = node;
  let level = ancestors.length - 1;
  while (wrappers.has((ancestors[level] as Node).type)) child = ancestors[level--] as Node;
  const parent = ancestors[level] as Node;
  switch (parent.type) {
    case 'VariableDeclarator': {
      const id = parent.id as Node;
      return id.type === 'Identifier' ? (id.name as string) : undefined;
    }
    case 'AssignmentExpression': {
      const left = parent.left as Node;
      if (parent.operator !== '=' || parent.right !== child) return undefined;
      if (left.type === 'Identifier') return left.name as string;
      return left.type === 'MemberExpression' && !left.computed
        ? keyName(left.property as Node)
        : undefined;
    }
    case 'AccessorProperty':
    case 'PropertyDefinition':
    case 'Property':
      return parent.value === child && !parent.computed ? keyName(parent.key as Node) : undefined;
    default:
      return undefined;
  }
};

/**
 * Gives the offsets of the line starts of a source.
 *
 * @param code - The source.
 * @returns The offsets, the first line first.
 */
const lineStarts = (code: string): number[] => [
  0,
  ...[...code.matchAll(/\n/g)].map((match) => match.index + 1),
];

/**
 * Finds the marks of a file: one pair of insertions around each call, the outer call opening first.
 *
 * @param code - The source.
 * @param program - The tree of the file.
 * @param imports - What the file imports.
 * @param starts - The line starts.
 * @returns The insertions, in the order of the source.
 */
const marksOf = (code: string, program: Node, imports: Imports, starts: number[]): Insertion[] => {
  const insertions: Insertion[] = [];
  const ancestors: Node[] = [];

  /**
   * Visits a node and what lies under it.
   *
   * @param node - The node.
   */
  const visit = (node: Node): void => {
    const kind = node.type === 'CallExpression' ? kindOf(node, imports) : undefined;
    // a call in the middle of an optional chain stays as it is: a mark around it would break the short circuit
    const marked = kind && (ancestors.at(-1)?.type === 'ChainExpression' || !isOptional(node));
    let close = '';
    if (marked) {
      const name = kind === 'factory' ? nameOf(node, ancestors) : undefined;
      let line = starts.length;
      while ((starts[line - 1] as number) > node.start) line--;
      const column = node.start - (starts[line - 1] as number) + 1;
      close = `,${name === undefined ? 'void 0' : JSON.stringify(name)},${line},${column})`;
      // `return(signal)(0)` leaves no room between the keyword and the mark
      const gap = word.test(code.slice(Math.max(node.start - 2, 0), node.start)) ? ' ' : '';
      insertions.push({ at: node.start, text: `${gap}${helper}(` });
    }
    ancestors.push(node);
    for (const value of Object.values(node)) {
      for (const child of Array.isArray(value) ? value : [value]) if (isNode(child)) visit(child);
    }
    ancestors.pop();
    if (marked) insertions.push({ at: node.end, text: close });
  };

  visit(program);
  // stable: at one offset the outer call still opens first and closes last
  return insertions.sort((first, second) => first.at - second.at);
};

/**
 * Writes a number of a source map.
 *
 * @param number - The number.
 * @returns The digits.
 */
const vlq = (number: number): string => {
  let rest = number < 0 ? (-number << 1) | 1 : number << 1;
  let text = '';
  do {
    const digit = rest & 31;
    rest >>>= 5;
    text += digits[rest ? digit | 32 : digit];
  } while (rest);
  return text;
};

/**
 * The mappings of the new code: a segment at every token and at every insertion. No line moves.
 *
 * @param code - The source.
 * @param starts - The line starts.
 * @param insertions - The insertions, in the order of the source.
 * @returns The mappings.
 */
const mappingsOf = (code: string, starts: number[], insertions: Insertion[]): string => {
  const points = [...code.matchAll(tokens)].map((match) => match.index);
  let point = 0;
  let next = 0;
  let previousLine = 0;
  let previousColumn = 0;
  return starts
    .map((start, line) => {
      const end = (starts[line + 1] ?? code.length + 1) - 1;
      const segments: string[] = [];
      let shift = 0;
      let generated = 0;

      /**
       * Maps one place of the new line to a column of the same line of the source.
       *
       * @param column - The column of the source.
       */
      const map = (column: number): void => {
        segments.push(
          `${vlq(column + shift - generated)}A${vlq(line - previousLine)}${vlq(column - previousColumn)}`,
        );
        generated = column + shift;
        previousLine = line;
        previousColumn = column;
      };

      for (;;) {
        const insertion = insertions[next];
        const token = points[point];
        const at = insertion && insertion.at <= end ? insertion.at : Infinity;
        if (at <= (token ?? Infinity) && insertion && at !== Infinity) {
          map(at - start);
          shift += insertion.text.length;
          next++;
        } else if (token !== undefined && token <= end) {
          map(token - start);
          point++;
        } else return segments.join(',');
      }
    })
    .join(';');
};

/**
 * Marks the places and names of the signals, computed values, stores, routers, resources and components of one file
 * of the project (G07). Each marked call is wrapped in a helper of the file, which tells the hook and gives the value
 * back: `mark(value, name, file, line, column)`, the name `undefined` when the call has none, the file from the root,
 * the line and the column from one.
 *
 * @param code - The source of the file.
 * @param id - The path of the file.
 * @param root - The root of the project.
 * @returns The marked file, or `undefined` when there is nothing to mark.
 */
export const transformSource = (
  code: string,
  id: string,
  root: string,
): Transformed | undefined => {
  const path = id.split('?', 1)[0] as string;
  const language = languages[path.slice(path.lastIndexOf('.') + 1)];
  if (!language || !isAbsolute(path) || path.includes('/node_modules/')) return undefined;
  // a file that is marked already, as when the plugin is listed twice, would declare the helper twice
  if (!code.includes('ecmact') || code.includes(`function ${helper}(`)) return undefined;

  const starts = lineStarts(code);
  let insertions: Insertion[];
  try {
    const program = parseAst(code, { lang: language }) as unknown as Node;
    insertions = marksOf(code, program, importsOf(program.body as Node[]), starts);
  } catch {
    // Vite reports the error of the file itself; a tree too deep to walk stays without marks
    return undefined;
  }
  if (insertions.length === 0) return undefined;

  let marked = '';
  let done = 0;
  for (const { at, text } of insertions) {
    marked += code.slice(done, at) + text;
    done = at;
  }
  marked += code.slice(done);
  const file = JSON.stringify(relative(root, path).replaceAll('\\', '/'));
  return {
    code: `${marked}${marked.endsWith('\n') ? '' : '\n'};function ${helper}(v,n,l,c){globalThis.__ECMACT_DEVTOOLS__?.mark?.(v,n,${file},l,c);return v}\n`,
    map: JSON.stringify({
      version: 3,
      sources: [path],
      sourcesContent: [code],
      names: [],
      mappings: mappingsOf(code, starts, insertions),
    }),
  };
};
