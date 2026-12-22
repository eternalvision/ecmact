import { resolve } from 'node:path';
import ts from 'typescript';
import type { DocPage } from '@site/content/types';

/** The source of the library, where `ecmact` and `@em/*` point, as the `tsconfig.json` of the site maps them. */
const library = resolve(import.meta.dirname, '../../../../src');

/** The options of the starter of the playground (`compilerOptions` of `packages/playground/src/editor.ts`), by name. */
export const options: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022,
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
  module: ts.ModuleKind.Preserve,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  strict: true,
  noUnusedLocals: true,
  noUnusedParameters: true,
  isolatedModules: true,
  verbatimModuleSyntax: true,
  skipLibCheck: true,
  noEmit: true,
  types: [],
  baseUrl: undefined,
  paths: {
    ecmact: [`${library}/index.ts`],
    '@em': [`${library}/index.ts`],
    '@em/*': [`${library}/*`],
  },
  pathsBasePath: library,
};

/** One marked block: where it is and what it holds. */
interface Marked {
  /** The name used in a failure: the page and the block. */
  name: string;
  /** The file name the block gets in the program. */
  file: string;
  /** The code. */
  code: string;
}

/**
 * Finds the blocks marked `play` in pages.
 *
 * @param pages - The pages.
 * @returns The marked blocks, named by page and position.
 */
export const markedBlocks = (pages: DocPage[]): Marked[] =>
  pages.flatMap((page) =>
    page.blocks.flatMap((block, index) =>
      block.type === 'code' && block.play === true
        ? [
            {
              name: `${page.slug}, block ${index + 1}${block.title === undefined ? '' : ` (${block.title})`}`,
              file: resolve(library, `../play-check/${page.slug}-${index}.ts`),
              code: block.code,
            },
          ]
        : [],
    ),
  );

/**
 * Tells whether a file is a module by its statements: an import or an export, not a word in a comment or a string.
 *
 * @param source - The parsed file.
 * @returns `true` when the file imports or exports.
 */
const isModule = (source: ts.SourceFile): boolean =>
  source.statements.some(
    (statement) =>
      ts.isImportDeclaration(statement) ||
      ts.isExportDeclaration(statement) ||
      ts.isExportAssignment(statement) ||
      (ts.canHaveModifiers(statement) &&
        ts
          .getModifiers(statement)
          ?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword) === true),
  );

/**
 * Checks every block marked `play` (L05, D178): a complete module, with imports only from `ecmact`, that the
 * TypeScript of the repository finds no error in, against `src/index.ts` of the library and the options of the starter.
 *
 * @param pages - The pages to check.
 * @returns One message for each failure, naming the page and the block; empty when every block passes.
 */
export const checkPlayable = (pages: DocPage[]): string[] => {
  const marked = markedBlocks(pages);
  if (marked.length === 0) return [];
  const sources = new Map(marked.map((block) => [block.file, block.code]));
  const host = ts.createCompilerHost(options);
  const { fileExists, readFile, getSourceFile } = host;
  host.fileExists = (file) => sources.has(file) || fileExists(file);
  host.readFile = (file) => sources.get(file) ?? readFile(file);
  host.getSourceFile = (file, languageVersion, onError) => {
    const code = sources.get(file);
    return code === undefined
      ? getSourceFile(file, languageVersion, onError)
      : ts.createSourceFile(file, code, languageVersion, true);
  };
  const program = ts.createProgram([...sources.keys()], options, host);
  return marked.flatMap(({ name, file, code }) => {
    const found: string[] = [];
    const info = ts.preProcessFile(code, true, true);
    const source = program.getSourceFile(file)!;
    if (!isModule(source)) found.push(`${name}: not a module`);
    for (const imported of info.importedFiles)
      if (imported.fileName !== 'ecmact')
        found.push(`${name}: imports "${imported.fileName}", only "ecmact" is allowed`);
    if (info.ambientExternalModules?.length) found.push(`${name}: declares a module`);
    for (const reference of [
      ...info.referencedFiles,
      ...info.typeReferenceDirectives,
      ...info.libReferenceDirectives,
    ])
      found.push(`${name}: has a reference directive for "${reference.fileName}"`);
    const dynamic = (node: ts.Node): void => {
      if (
        ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        !(node.arguments[0] && ts.isStringLiteralLike(node.arguments[0]))
      )
        found.push(`${name}: import() of something that is not a plain string`);
      ts.forEachChild(node, dynamic);
    };
    dynamic(source);
    for (const diagnostic of [
      ...program.getSyntacticDiagnostics(source),
      ...program.getSemanticDiagnostics(source),
    ])
      found.push(`${name}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}`);
    return found;
  });
};
