import { resolve } from 'node:path';
import ts from 'typescript';
import type { DocPage } from '@site/content/types';

/** The source of the library, where `ecmact` and `@em/*` point, as the `tsconfig.json` of the site maps them. */
const library = resolve(import.meta.dirname, '../../../../src');

/** The options of the starter of the playground (`compilerOptions` of `packages/playground/src/editor.ts`), by name. */
const options: ts.CompilerOptions = {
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
    if (!info.importedFiles.length && !/^\s*export\s/m.test(code))
      found.push(`${name}: not a module`);
    for (const imported of info.importedFiles)
      if (imported.fileName !== 'ecmact')
        found.push(`${name}: imports "${imported.fileName}", only "ecmact" is allowed`);
    const source = program.getSourceFile(file)!;
    for (const diagnostic of [
      ...program.getSyntacticDiagnostics(source),
      ...program.getSemanticDiagnostics(source),
    ])
      found.push(`${name}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}`);
    return found;
  });
};
