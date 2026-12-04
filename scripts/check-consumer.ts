/// <reference types="node" />
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const repository = fileURLToPath(new URL('..', import.meta.url));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

/** The oldest compiler 3.x supports (D79, Q5). Changed on purpose, never `latest`. */
const floor = '5.4.5';

/** The newest compiler the declarations are checked on. Changed on purpose, never `latest`. */
const newest = '7.0.2';

/** The two `lib` settings every fixture is compiled with: the default one and a narrow one. */
const libs: { name: string; lib: string[] | undefined }[] = [
  { name: 'default lib', lib: undefined },
  { name: 'lib ES2015+DOM', lib: ['ES2015', 'DOM'] },
];

/** The version of the typings of Trusted Types that the fixtures marked `// needs: @types/trusted-types` use. Installed into the temporary project only, never into the repository. */
const trustedTypesVersion = '2.0.7';

/** A compiler of the check: its version and the folders of the temporary projects that have it. */
interface Compiler {
  /** The exact version of `typescript`. */
  version: string;
  /** The temporary project with the packed library and this compiler installed. */
  project: string;
  /** The same project with `@types/trusted-types` installed too, for the fixtures that need it. */
  projectWith: string;
}

/** The failure of a step that the script names for the reader, printed without a stack trace. */
class CheckError extends Error {}

/**
 * Runs a command and returns its output. A failure is rethrown with the name of the step.
 *
 * @param step - What the command does, for the message of a failure.
 * @param command - The program to run.
 * @param args - Its arguments.
 * @param cwd - The directory to run it in.
 * @returns The standard output of the command.
 */
const run = (step: string, command: string, args: string[], cwd: string): string => {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    const output = error as { stdout?: string; stderr?: string };
    const tail = `${output.stdout ?? ''}${output.stderr ?? ''}`
      .trim()
      .split('\n')
      .slice(-8)
      .join('\n');
    throw new CheckError(`${step} failed:\n${tail}`);
  }
};

/**
 * Reads the exact version of the TypeScript of the repository from `package-lock.json`.
 *
 * @returns The version, such as `6.0.3`.
 */
const repositoryVersion = (): string => {
  const lock = JSON.parse(readFileSync(join(repository, 'package-lock.json'), 'utf8')) as {
    packages: Record<string, { version?: string } | undefined>;
  };
  const version = lock.packages['node_modules/typescript']?.version;
  if (version === undefined)
    throw new CheckError('package-lock.json has no exact typescript version');
  return version;
};

/**
 * Packs the library into a folder.
 *
 * @param destination - The folder for the archive.
 * @returns The path of the archive.
 */
const pack = (destination: string): string => {
  if (!existsSync(join(repository, 'dist/index.d.ts'))) {
    throw new CheckError('dist/ is missing: run `npm run build` before `npm run test:consumer`');
  }
  run('npm pack', npm, ['pack', '--pack-destination', destination, '--silent'], repository);
  const file = readdirSync(destination).find((name) => name.endsWith('.tgz'));
  if (file === undefined) throw new CheckError('npm pack wrote no archive');
  return join(destination, file);
};

/**
 * Creates a temporary project and installs the packed library and one compiler into it, with the
 * packages that are asked for.
 *
 * @param work - The folder that holds the projects.
 * @param tarball - The packed library.
 * @param version - The exact version of TypeScript.
 * @param extra - Further packages to install, with their versions.
 * @param name - The name of the project folder.
 * @returns The folder of the project.
 */
const installProject = (
  work: string,
  tarball: string,
  version: string,
  extra: string[],
  name: string,
): string => {
  const project = join(work, name);
  mkdirSync(project);
  writeFileSync(
    join(project, 'package.json'),
    '{ "name": "consumer", "private": true, "type": "module" }\n',
  );
  run(
    `the install step (npm install --ignore-scripts of the packed library with typescript@${version}; it needs the network)`,
    npm,
    [
      'install',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      '--fetch-retries=1',
      tarball,
      `typescript@${version}`,
      ...extra,
    ],
    project,
  );
  return project;
};

/**
 * Creates the two temporary projects of one compiler: one without Trusted Types typings and one with
 * `@types/trusted-types`. No install script runs (C06), and nothing is written into the lockfile.
 *
 * @param work - The folder that holds the projects.
 * @param tarball - The packed library.
 * @param version - The exact version of TypeScript.
 * @returns The compiler with its projects.
 */
const install = (work: string, tarball: string, version: string): Compiler => ({
  version,
  project: installProject(work, tarball, version, [], `typescript-${version}`),
  projectWith: installProject(
    work,
    tarball,
    version,
    [`@types/trusted-types@${trustedTypesVersion}`],
    `typescript-${version}-trusted-types`,
  ),
});

/**
 * Lists the fixtures of `consumer/fixtures`.
 *
 * @returns The file names.
 */
const listFixtures = (): string[] =>
  readdirSync(join(repository, 'consumer/fixtures')).filter((name) => name.endsWith('.ts'));

/**
 * Reads the `types` of a fixture from its first line, `// types: a, b`. A fixture without that line
 * loads no global package, so that TypeScript 5.x, which loads installed `@types` by itself, compiles
 * the same program as 6 and 7.
 *
 * @param source - The text of the fixture.
 * @returns The names for the `types` option.
 */
const fixtureTypes = (source: string): string[] => {
  const match = /^\/\/ types: (.+)$/m.exec(source);
  return match?.[1] === undefined ? [] : match[1].split(',').map((name) => name.trim());
};

/**
 * Tells whether a fixture needs the project that has `@types/trusted-types`, by its line
 * `// needs: @types/trusted-types`.
 *
 * @param source - The text of the fixture.
 * @returns Whether the fixture needs the package.
 */
const needsTrustedTypes = (source: string): boolean =>
  /^\/\/ needs: @types\/trusted-types$/m.test(source);

/**
 * Compiles one fixture with one compiler and one `lib`.
 *
 * @param compiler - The compiler and its project.
 * @param fixture - The file name of the fixture.
 * @param lib - The `lib` option, or `undefined` for the default.
 * @returns The compiler messages, empty when the fixture compiles.
 */
const compile = (compiler: Compiler, fixture: string, lib: string[] | undefined): string => {
  const source = readFileSync(join(repository, 'consumer/fixtures', fixture), 'utf8');
  const project = needsTrustedTypes(source) ? compiler.projectWith : compiler.project;
  const folder = join(project, 'fixtures');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, fixture), source);
  const config = join(
    project,
    `tsconfig.${lib === undefined ? 'default' : 'narrow'}.${fixture}.json`,
  );
  writeFileSync(
    config,
    JSON.stringify({
      compilerOptions: {
        strict: true,
        skipLibCheck: false,
        noEmit: true,
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        types: fixtureTypes(source),
        ...(lib === undefined ? {} : { lib }),
      },
      files: [`fixtures/${fixture}`],
    }),
  );
  try {
    execFileSync(join(project, 'node_modules/.bin/tsc'), ['-p', config, '--pretty', 'false'], {
      cwd: project,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return '';
  } catch (error) {
    const output = error as { stdout?: string; stderr?: string; status?: number; code?: string };
    const text = `${output.stdout ?? ''}${output.stderr ?? ''}`.trim();
    // A compiler that did not start (ENOENT) or died silently must not read as a pass.
    return text === '' ? `tsc exited with ${output.status ?? output.code ?? 'no status'}` : text;
  }
};

/**
 * Computes the global names of the default TypeScript libraries that a folder of declarations
 * references, with the compiler API of the repository's TypeScript. A global that the package
 * declares itself is not found in a library file and is skipped.
 *
 * @param dist - The folder of the `.d.ts` files.
 * @returns The sorted names.
 */
const referencedLibraryNames = (dist: string): string[] => {
  /**
   * Lists the files below a folder.
   *
   * @param dir - The folder to walk.
   * @returns The paths of the files.
   */
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)],
    );
  const files = walk(dist).filter((file) => file.endsWith('.d.ts'));
  const program = ts.createProgram(files, {
    noEmit: true,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    skipLibCheck: true,
    types: [],
  });
  const checker = program.getTypeChecker();
  const names = new Set<string>();

  /**
   * A top-level declaration of a library file: not a member of an interface or a namespace.
   *
   * @param node - The declaration.
   * @returns Whether it is at the top level of its file.
   */
  const isTopLevel = (node: ts.Node): boolean => {
    const statement = ts.isVariableDeclaration(node) ? node.parent.parent : node;
    return ts.isSourceFile(statement.parent);
  };

  /**
   * Records the name of an identifier when it is a global of a default library.
   *
   * @param node - The node to look at, and then its children.
   */
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node)) {
      const parent = node.parent;
      const isMember =
        (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
        (ts.isQualifiedName(parent) && parent.right === node);
      if (!isMember) addIfLibrary(node);
    }
    ts.forEachChild(node, visit);
  };

  /**
   * Adds the identifier's name when its symbol is declared at the top level of a default library.
   *
   * @param node - The identifier.
   */
  const addIfLibrary = (node: ts.Identifier): void => {
    const declarations = checker.getSymbolAtLocation(node)?.declarations ?? [];
    const inLibrary = declarations.filter((declaration) =>
      program.isSourceFileDefaultLibrary(declaration.getSourceFile()),
    );
    if (inLibrary.length > 0 && inLibrary.every(isTopLevel)) names.add(node.text);
  };

  for (const file of files) {
    const source = program.getSourceFile(file);
    if (source !== undefined) visit(source);
  }
  return [...names].sort();
};

/**
 * Reads the committed list of allowed library names.
 *
 * @returns The names.
 */
const allowedNames = (): string[] =>
  JSON.parse(readFileSync(join(repository, 'consumer/allowed-globals.json'), 'utf8')) as string[];

/**
 * Compares the names a folder of declarations references with the committed list.
 *
 * @param dist - The folder of the `.d.ts` files.
 * @returns The names that are referenced and not allowed, and the names allowed and no longer referenced.
 */
const compareNames = (dist: string): { extra: string[]; unused: string[] } => {
  const allowed = new Set(allowedNames());
  const used = referencedLibraryNames(dist);
  return {
    extra: used.filter((name) => !allowed.has(name)),
    unused: [...allowed].filter((name) => !used.includes(name)),
  };
};

/**
 * Prints one line of the report.
 *
 * @param ok - Whether the step passed.
 * @param text - The description.
 * @returns The same flag.
 */
const report = (ok: boolean, text: string): boolean => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`);
  return ok;
};

/**
 * The self-test (US4 AC-02) on a copy of the declarations. Every compiler must report a compile error
 * for a known-broken declaration, so a compiler that does not run cannot pass. On the floor compiler
 * the global `CommandEvent` also fails, and a library name outside the list fails on the list. A check
 * that cannot fail is no check.
 *
 * @param work - The folder that holds the copies.
 * @param compilers - Every compiler of the check, the floor first.
 * @returns Whether every probe failed as it must.
 */
const selfTest = (work: string, compilers: Compiler[]): boolean => {
  let ok = true;
  for (const [index, compiler] of compilers.entries()) {
    const copy = join(work, `self-test-${index}`);
    cpSync(compiler.project, copy, { recursive: true });
    const dist = join(copy, 'node_modules/ecmact/dist');
    const probe = { version: compiler.version, project: copy, projectWith: copy };

    appendFileSync(join(dist, 'index.d.ts'), '\nexport type SelfTestBroken = SelfTestMissing;\n');
    const broken = compile(probe, 'legacy-3-0.ts', undefined);
    ok =
      report(
        broken.includes("Cannot find name 'SelfTestMissing'"),
        `self-test: a broken declaration fails on ${compiler.version}`,
      ) && ok;

    if (index > 0) continue;
    appendFileSync(join(dist, 'index.d.ts'), '\nexport type SelfTestProbe = CommandEvent;\n');
    const commandEvent = compile(probe, 'legacy-3-0.ts', undefined).includes(
      "Cannot find name 'CommandEvent'",
    );
    appendFileSync(join(dist, 'index.d.ts'), '\nexport type SelfTestMap = Map<string, string>;\n');
    const outside = compareNames(dist).extra.includes('Map');
    ok =
      report(
        commandEvent,
        `self-test: CommandEvent in a copy of the declarations fails on ${compiler.version}`,
      ) &&
      report(outside, 'self-test: a library name outside the list fails on the list') &&
      ok;
  }
  return ok;
};

/**
 * Runs the whole check: install, list of names, fixtures, self-test.
 *
 * @returns Whether everything passed.
 */
const main = (): boolean => {
  const work = mkdtempSync(join(tmpdir(), 'ecmact-consumer-'));
  try {
    const started = Date.now();
    const tarball = pack(work);
    const versions = [floor, repositoryVersion(), newest];
    const compilers = versions.map((version) => install(work, tarball, version));
    let ok = true;

    const { extra, unused } = compareNames(join(repository, 'dist'));
    ok =
      report(
        extra.length === 0,
        `names: no library name outside consumer/allowed-globals.json${extra.length ? ` (${extra.join(', ')})` : ''}`,
      ) && ok;
    if (unused.length > 0)
      console.log(`note: allowed and no longer referenced: ${unused.join(', ')}`);

    for (const compiler of compilers) {
      for (const { name, lib } of libs) {
        for (const fixture of listFixtures()) {
          const messages = compile(compiler, fixture, lib);
          ok = report(messages === '', `typescript ${compiler.version}, ${name}, ${fixture}`) && ok;
          if (messages !== '') console.log(messages);
        }
      }
    }

    if (compilers[0] === undefined) throw new CheckError('no compiler was installed');
    ok = selfTest(work, compilers) && ok;

    console.log(
      `\n${ok ? 'the declarations compile for every consumer' : 'the consumer check failed'} (${((Date.now() - started) / 1000).toFixed(1)} s)`,
    );
    return ok;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
};

try {
  process.exitCode = main() ? 0 : 1;
} catch (error) {
  console.error(error instanceof CheckError ? error.message : error);
  process.exitCode = 1;
}
