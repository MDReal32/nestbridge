import { existsSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve as resolvePath } from 'node:path';

const NODE_MODULES_DIRECTORY_NAME = 'node_modules';
const TYPESCRIPT_SOURCE_EXTENSIONS = ['.ts', '.tsx'];
const UNRESOLVED_ENTRY_ERROR_CODES = new Set<unknown>([
  'MODULE_NOT_FOUND',
  'ERR_PACKAGE_PATH_NOT_EXPORTED',
]);
const DECLARATION_FILE_EXTENSIONS = ['.d.ts', '.d.mts', '.d.cts'];

const isTypeScriptSourceFile = (filePath: string) =>
  TYPESCRIPT_SOURCE_EXTENSIONS.some((extension) => filePath.endsWith(extension)) &&
  !DECLARATION_FILE_EXTENSIONS.some((extension) => filePath.endsWith(extension));

const isInsideNodeModules = (filePath: string) =>
  filePath.split(/[/]/).includes(NODE_MODULES_DIRECTORY_NAME);

const readPackageName = (moduleSpecifierText: string) => {
  const segments = moduleSpecifierText.split('/');
  return moduleSpecifierText.startsWith('@') ? segments.slice(0, 2).join('/') : segments[0];
};

const findInstalledPackageDirectory = (fromFilePath: string, packageName: string) => {
  let directory = dirname(fromFilePath);

  for (;;) {
    const candidate = join(directory, NODE_MODULES_DIRECTORY_NAME, packageName);

    if (existsSync(candidate)) {
      return candidate;
    }

    const parent = dirname(directory);

    if (parent === directory) {
      return undefined;
    }

    directory = parent;
  }
};

const resolveRelativeModule = (fromFilePath: string, moduleSpecifierText: string) => {
  const base = resolvePath(dirname(fromFilePath), moduleSpecifierText);
  const candidates = [`${base}.ts`, `${base}.tsx`, resolvePath(base, 'index.ts')];
  const filePath = candidates.find((candidate) => existsSync(candidate));

  return filePath === undefined ? undefined : ({ kind: 'source-file', filePath } as const);
};

const resolveWorkspacePackageEntry = (fromFilePath: string, moduleSpecifierText: string) => {
  try {
    return createRequire(fromFilePath).resolve(moduleSpecifierText);
  } catch (error) {
    if (error instanceof Error && 'code' in error && UNRESOLVED_ENTRY_ERROR_CODES.has(error.code)) {
      return undefined;
    }

    throw error;
  }
};

/**
 * A bare specifier is a package when the installed copy lives in a `node_modules` directory once
 * symlinks are followed, or when its entry point is a declaration or JavaScript file. Only a
 * workspace library whose entry point is TypeScript source (a symlinked workspace package) can be
 * read, so it resolves to that source file. Anything that does not resolve at all is `undefined`.
 */
const resolveBareModule = (fromFilePath: string, moduleSpecifierText: string) => {
  const packageName = readPackageName(moduleSpecifierText);
  const packageDirectory =
    packageName === undefined
      ? undefined
      : findInstalledPackageDirectory(fromFilePath, packageName);

  if (packageDirectory === undefined) {
    return undefined;
  }

  if (isInsideNodeModules(realpathSync(packageDirectory))) {
    return { kind: 'package' } as const;
  }

  const entryPath = resolveWorkspacePackageEntry(fromFilePath, moduleSpecifierText);

  if (entryPath === undefined) {
    return undefined;
  }

  return isTypeScriptSourceFile(entryPath) && !isInsideNodeModules(entryPath)
    ? ({ kind: 'source-file', filePath: entryPath } as const)
    : ({ kind: 'package' } as const);
};

export const resolveModuleOrigin = (fromFilePath: string, moduleSpecifierText: string) =>
  moduleSpecifierText.startsWith('.')
    ? resolveRelativeModule(fromFilePath, moduleSpecifierText)
    : resolveBareModule(fromFilePath, moduleSpecifierText);
