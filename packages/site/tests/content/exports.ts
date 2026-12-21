import ts from 'typescript';

/** A JSDoc tag of a declaration: its name without the `@` and its text. */
export interface DocTag {
  /** The name of the tag. */
  name: string;
  /** The text after the name. */
  text: string;
}

const sources = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('@em/**/*.ts', { query: '?raw', import: 'default', eager: true }),
  ).map(([path, text]) => [path.slice(path.lastIndexOf('/src/') + '/src/'.length, -3), text]),
);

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
    return statement.name ? [statement.name.text] : [];
  }
  return [];
};

const tagsOf = (module: string, name: string): DocTag[] => {
  const path = sources[module] === undefined ? `${module}/index` : module;
  const text = sources[path];
  if (text === undefined) throw new Error(`No source for the module ${module}`);
  const { statements } = ts.createSourceFile(`${path}.ts`, text, ts.ScriptTarget.Latest, true);
  const declarations = statements.filter((statement) => declaredNames(statement).includes(name));
  if (declarations.length > 0) {
    return declarations
      .flatMap((statement) => ts.getJSDocTags(statement))
      .map((tag) => ({
        name: tag.tagName.text,
        text: (ts.getTextOfJSDocComment(tag.comment) ?? '').trim(),
      }));
  }
  for (const statement of statements) {
    if (!ts.isExportDeclaration(statement) || !statement.exportClause) continue;
    if (!ts.isNamedExports(statement.exportClause) || !statement.moduleSpecifier) continue;
    const passed = statement.exportClause.elements.find((item) => item.name.text === name);
    if (!passed) continue;
    const from = (statement.moduleSpecifier as ts.StringLiteral).text.replace('@em/', '');
    return tagsOf(from, (passed.propertyName ?? passed.name).text);
  }
  throw new Error(`No declaration of ${name} in the module ${module}`);
};

/**
 * Reads the JSDoc tags of every export of `src/index.ts`, values and types.
 *
 * @param index - The text of the entry point.
 * @returns The tags by the exported name.
 * @throws If a statement is not a named re-export, whose names the checks would not see.
 */
export const exportTags = (index: string = sources.index!): Map<string, DocTag[]> => {
  const { statements } = ts.createSourceFile('index.ts', index, ts.ScriptTarget.Latest, true);
  const names = statements.flatMap((statement) => {
    if (
      !ts.isExportDeclaration(statement) ||
      !statement.moduleSpecifier ||
      !statement.exportClause ||
      !ts.isNamedExports(statement.exportClause)
    ) {
      throw new Error(`Not a named re-export in src/index.ts: ${statement.getText()}`);
    }
    return statement.exportClause.elements.map((item) => item.name.text);
  });
  return new Map(names.map((name) => [name, tagsOf('index', name)]));
};
