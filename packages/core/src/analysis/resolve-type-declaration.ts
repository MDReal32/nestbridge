import type { ClassDeclaration, SourceFile } from 'typescript/unstable/ast';
import {
  isClassDeclaration,
  isExportDeclaration,
  isImportDeclaration,
  isNamedExports,
  isNamedImports,
  isStringLiteralLikeNode,
} from 'typescript/unstable/ast';
import type { ClassOrigin } from './class-origin';
import { parseSourceFile } from './parse-source-file';
import { resolveModuleOrigin } from './resolve-module-origin';

export interface ResolvedTypeDeclaration {
  classDeclaration: ClassDeclaration;
  sourceFile: SourceFile;
  filePath: string;
}

interface ImportSource {
  moduleSpecifierText: string;
  importedName: string;
}

const parsedFilesByPath = new Map<string, SourceFile>();

/**
 * Each analysis entry point starts from an empty cache, so a long-running watch session never
 * resolves a class from a file version that has since changed.
 */
export const clearParsedFileCache = () => {
  parsedFilesByPath.clear();
};

const parseFile = (filePath: string): SourceFile => {
  const cached = parsedFilesByPath.get(filePath);

  if (cached !== undefined) {
    return cached;
  }

  const sourceFile = parseSourceFile(filePath);
  parsedFilesByPath.set(filePath, sourceFile);
  return sourceFile;
};

const findExportedDeclaration = (
  sourceFile: SourceFile,
  name: string,
): ClassDeclaration | undefined =>
  sourceFile.statements.find(
    (statement): statement is ClassDeclaration =>
      isClassDeclaration(statement) && statement.name?.text === name,
  );

export const findImportSource = (
  sourceFile: SourceFile,
  localName: string,
): ImportSource | undefined => {
  for (const statement of sourceFile.statements) {
    if (!isImportDeclaration(statement) || !isStringLiteralLikeNode(statement.moduleSpecifier)) {
      continue;
    }

    const namedBindings = statement.importClause?.namedBindings;

    if (namedBindings === undefined || !isNamedImports(namedBindings)) {
      continue;
    }

    const element = namedBindings.elements.find((candidate) => candidate.name.text === localName);

    if (element !== undefined) {
      return {
        moduleSpecifierText: statement.moduleSpecifier.text,
        importedName: element.propertyName?.text ?? element.name.text,
      };
    }
  }

  return undefined;
};

const findReExportSource = (sourceFile: SourceFile, name: string): string | undefined => {
  for (const statement of sourceFile.statements) {
    if (
      !isExportDeclaration(statement) ||
      statement.moduleSpecifier === undefined ||
      !isStringLiteralLikeNode(statement.moduleSpecifier)
    ) {
      continue;
    }

    if (statement.exportClause === undefined) {
      return statement.moduleSpecifier.text;
    }

    if (
      isNamedExports(statement.exportClause) &&
      statement.exportClause.elements.some(
        (element) => (element.propertyName?.text ?? element.name.text) === name,
      )
    ) {
      return statement.moduleSpecifier.text;
    }
  }

  return undefined;
};

const resolveImportedClassOrigin = (
  name: string,
  moduleSpecifierText: string,
  fromFilePath: string,
  visited: Set<string>,
): ClassOrigin | undefined => {
  const moduleOrigin = resolveModuleOrigin(fromFilePath, moduleSpecifierText);

  if (moduleOrigin === undefined) {
    return undefined;
  }

  if (moduleOrigin.kind === 'package') {
    return { kind: 'package', moduleSpecifierText };
  }

  const origin = resolveOrigin(
    name,
    parseFile(moduleOrigin.filePath),
    moduleOrigin.filePath,
    visited,
  );

  return origin.kind === 'unresolved' ? undefined : origin;
};

const resolveOrigin = (
  name: string,
  fromSourceFile: SourceFile,
  fromFilePath: string,
  visited: Set<string>,
): ClassOrigin => {
  if (visited.has(fromFilePath)) {
    return { kind: 'unresolved' };
  }

  visited.add(fromFilePath);

  const direct = findExportedDeclaration(fromSourceFile, name);

  if (direct !== undefined) {
    return {
      kind: 'source',
      resolved: { classDeclaration: direct, sourceFile: fromSourceFile, filePath: fromFilePath },
    };
  }

  const importSource = findImportSource(fromSourceFile, name);
  const imported =
    importSource === undefined
      ? undefined
      : resolveImportedClassOrigin(
          importSource.importedName,
          importSource.moduleSpecifierText,
          fromFilePath,
          visited,
        );

  if (imported !== undefined) {
    return imported;
  }

  const reExportModuleSpecifierText = findReExportSource(fromSourceFile, name);
  const reExported =
    reExportModuleSpecifierText === undefined
      ? undefined
      : resolveImportedClassOrigin(name, reExportModuleSpecifierText, fromFilePath, visited);

  return reExported ?? { kind: 'unresolved' };
};

/**
 * Follows imports and re-exports from `fromSourceFile` to where the class named `name` comes
 * from: a TypeScript class declaration that can be read, a package that has no readable source,
 * or nowhere (the import does not resolve, or the name is not declared there).
 */
export const resolveClassOrigin = (
  name: string,
  fromSourceFile: SourceFile,
  fromFilePath: string,
) => resolveOrigin(name, fromSourceFile, fromFilePath, new Set());

export const resolveClassDeclaration = (
  name: string,
  fromSourceFile: SourceFile,
  fromFilePath: string,
) => {
  const origin = resolveClassOrigin(name, fromSourceFile, fromFilePath);
  return origin.kind === 'source' ? origin.resolved : undefined;
};
