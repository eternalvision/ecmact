import ts from 'typescript';
import { fence } from '@site/llm/page';

/**
 * Orders two texts by their code points, so the order does not depend on the language of the machine.
 *
 * @param a - One text.
 * @param b - The other.
 * @returns A negative number, zero or a positive one.
 */
export const compareText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** The declarations of the build: the text of every `.d.ts` file by its path inside `dist`. */
export type Declarations = ReadonlyMap<string, string>;

/**
 * Finds the file that a module specifier names.
 *
 * @param files - The declaration files.
 * @param from - The path of the file that has the specifier.
 * @param specifier - A relative specifier.
 * @returns The path of the file.
 * @throws {Error} If there is no such file.
 */
const resolve = (files: Declarations, from: string, specifier: string): string => {
  const parts = from.split('/').slice(0, -1);
  for (const part of specifier.split('/')) {
    if (part === '..') parts.pop();
    else if (part !== '.') parts.push(part);
  }
  const path = parts.join('/');
  const found = [`${path}.d.ts`, `${path}/index.d.ts`].find((file) => files.has(file));
  if (found === undefined) throw new Error(`No declaration file for ${specifier} from ${from}`);
  return found;
};

/**
 * Tells the names that a statement declares.
 *
 * @param statement - A statement of a declaration file.
 * @returns The names, none for an import or an export list.
 */
const declaredNames = (statement: ts.Statement): string[] => {
  if (ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations.map((item) => item.name.getText());
  }
  if (
    ts.isFunctionDeclaration(statement) ||
    ts.isClassDeclaration(statement) ||
    ts.isInterfaceDeclaration(statement) ||
    ts.isTypeAliasDeclaration(statement)
  ) {
    return [(statement.name as ts.Identifier).text];
  }
  return [];
};

/**
 * Reads a declaration file.
 *
 * @param files - The declaration files.
 * @param path - The path of the file.
 * @returns Its syntax tree.
 */
const parse = (files: Declarations, path: string): ts.SourceFile =>
  ts.createSourceFile(path, files.get(path) as string, ts.ScriptTarget.Latest, true);

/** The declarations of one name, in the module that has them. */
interface Found {
  /** The path of the module. */
  path: string;
  /** The statements that declare the name. */
  statements: ts.Statement[];
  /** The syntax tree they belong to. */
  source: ts.SourceFile;
}

/**
 * Finds the declarations of a name as a module sees it: its own, else the ones it passes on or imports.
 *
 * @param files - The declaration files.
 * @param path - The module.
 * @param name - The name.
 * @returns The declarations, or `undefined` when the module does not have the name.
 */
const find = (files: Declarations, path: string, name: string): Found | undefined => {
  const source = parse(files, path);
  const own = source.statements.filter((statement) => declaredNames(statement).includes(name));
  if (own.length > 0) return { path, statements: own, source };
  for (const statement of source.statements) {
    if (ts.isExportDeclaration(statement)) {
      const clause = statement.exportClause;
      const specifier = statement.moduleSpecifier as ts.StringLiteral | undefined;
      if (clause === undefined) {
        const found = find(files, resolve(files, path, (specifier as ts.StringLiteral).text), name);
        if (found) return found;
        continue;
      }
      const passed = (clause as ts.NamedExports).elements.find((item) => item.name.text === name);
      if (!passed) continue;
      const original = (passed.propertyName ?? passed.name).text;
      if (specifier) return find(files, resolve(files, path, specifier.text), original);
      return find(files, path, original);
    }
    if (ts.isImportDeclaration(statement)) {
      const bindings = statement.importClause?.namedBindings;
      if (!bindings || !ts.isNamedImports(bindings)) continue;
      const imported = bindings.elements.find((item) => item.name.text === name);
      if (!imported) continue;
      const from = (statement.moduleSpecifier as ts.StringLiteral).text;
      return find(files, resolve(files, path, from), (imported.propertyName ?? imported.name).text);
    }
  }
  return undefined;
};

/** A name that a declaration refers to, and the module to look it up in when it is written as `import('...')`. */
export interface Reference {
  /** The name. */
  name: string;
  /** The specifier of `import('...')`. */
  from?: string;
}

/**
 * Lists the names that a piece of a declaration refers to: types, base classes and `typeof` values.
 *
 * @param node - The syntax tree.
 * @returns The references, in the order they are written.
 */
export const references = (node: ts.Node): Reference[] => {
  const found: Reference[] = [];

  /**
   * Takes the first part of a dotted name.
   *
   * @param name - The name.
   * @returns The part before the first dot.
   */
  const first = (name: ts.EntityName): string =>
    ts.isIdentifier(name) ? name.text : first(name.left);

  /**
   * Visits a node and everything under it.
   *
   * @param child - The node.
   */
  const visit = (child: ts.Node): void => {
    if (ts.isTypeReferenceNode(child)) found.push({ name: first(child.typeName) });
    else if (ts.isTypeQueryNode(child)) found.push({ name: first(child.exprName) });
    else if (ts.isExpressionWithTypeArguments(child) && ts.isIdentifier(child.expression)) {
      found.push({ name: child.expression.text });
    } else if (ts.isImportTypeNode(child) && child.qualifier) {
      const argument = child.argument as ts.LiteralTypeNode;
      found.push({
        name: first(child.qualifier),
        from: (argument.literal as ts.StringLiteral).text,
      });
    }
    ts.forEachChild(child, visit);
  };

  visit(node);
  return found;
};

/**
 * Writes the statements of a declaration with their JSDoc. A type written as `import('...').Name` is shortened to
 * its name, because the paths are those of the build.
 *
 * @param found - The declarations.
 * @returns The text.
 */
const written = ({ source, statements }: Found): string =>
  statements
    .map((statement) => source.text.slice(statement.getStart(source, true), statement.end))
    .join('\n')
    .replace(/\bimport\((['"])[^'"]*\1\)\./g, '');

/**
 * Tells one declaration from another.
 *
 * @param found - The declarations.
 * @returns The module and the place.
 */
const keyOf = (found: Found): string => `${found.path}:${found.statements[0]?.pos}`;

/**
 * Writes the block of one export: its declarations, then every declaration that they refer to and that has no
 * entry of its own, so the block reads without the build.
 *
 * @param files - The declaration files.
 * @param found - The declarations of the export.
 * @param published - The keys of the declarations that have an entry of their own.
 * @returns The text of the block.
 */
const block = (files: Declarations, found: Found, published: ReadonlySet<string>): string => {
  const parts = [found];
  const taken = new Set([keyOf(found)]);
  for (const part of parts) {
    for (const { name, from } of part.statements.flatMap(references)) {
      const path = from === undefined ? part.path : resolve(files, part.path, from);
      const next = find(files, path, name);
      if (!next || published.has(keyOf(next)) || taken.has(keyOf(next))) continue;
      taken.add(keyOf(next));
      parts.push(next);
    }
  }
  return parts.map(written).join('\n\n');
};

/**
 * Lists the names that the entry of the build exports.
 *
 * @param files - The declaration files.
 * @returns The names, in code point order.
 * @throws {Error} If the entry has a statement whose names cannot be read.
 */
export const exportedNames = (files: Declarations): string[] =>
  parse(files, 'index.d.ts')
    .statements.flatMap((statement) => {
      if (
        !ts.isExportDeclaration(statement) ||
        !statement.exportClause ||
        !ts.isNamedExports(statement.exportClause)
      ) {
        throw new Error(`Not a named re-export in dist/index.d.ts: ${statement.getText()}`);
      }
      return statement.exportClause.elements.map((item) => item.name.text);
    })
    .sort(compareText);

/**
 * Writes `types.md`: the public declarations, the values of each area of the guide `api` first, then every other
 * export under `Types`.
 *
 * @param files - The declaration files.
 * @param areas - The entries of the guide `api` by area.
 * @returns The text of the file.
 * @throws {Error} If an entry of an area is not exported by the build.
 */
export const renderTypes = (
  files: Declarations,
  areas: Record<string, { name: string }[]>,
): string => {
  const exported = exportedNames(files);
  const listed = new Set(
    Object.values(areas).flatMap((entries) => entries.map((item) => item.name)),
  );
  const missing = [...listed].filter((name) => !exported.includes(name));
  if (missing.length > 0) throw new Error(`Not exported by dist/index.d.ts: ${missing.join(', ')}`);

  const declarations = new Map(
    exported.map((name) => {
      const found = find(files, 'index.d.ts', name);
      if (!found) throw new Error(`No declaration of ${name} in dist`);
      return [name, found];
    }),
  );
  const published = new Set([...declarations.values()].map(keyOf));

  /**
   * Writes the entry of one export.
   *
   * @param name - The exported name.
   * @returns The heading and the block.
   */
  const entry = (name: string): string => {
    const found = declarations.get(name) as Found;
    const alias = found.statements.flatMap(declaredNames).includes(name)
      ? ''
      : `// exported as ${name}\n`;
    return `### \`${name}\`\n\n${fence('ts', alias + block(files, found, published))}`;
  };

  const parts = Object.entries(areas).flatMap(([area, entries]) => [
    `## ${area}`,
    ...entries.map((item) => entry(item.name)),
  ]);
  const types = exported.filter((name) => !listed.has(name));
  return `${['# Types', ...parts, '## Types', ...types.map(entry)].join('\n\n')}\n`;
};
