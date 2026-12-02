import { existsSync } from 'node:fs';
import { basename } from 'node:path';
import type { Node, SourceFile, TypeAliasDeclaration } from 'typescript/unstable/ast';
import {
  isClassDeclaration,
  isEnumDeclaration,
  isExportAssignment,
  isExportDeclaration,
  isFunctionDeclaration,
  isIdentifier,
  isInterfaceDeclaration,
  isModuleDeclaration,
  isNamedExports,
  isTypeAliasDeclaration,
  isVariableStatement,
  ModifierFlags,
} from 'typescript/unstable/ast';
import type { NestBridgeDiagnostic } from '../diagnostics/nestbridge-diagnostic';
import type { InterceptorDeclaration } from '../models/interceptor-declaration';
import { createInterceptorDeclarationDiagnostic } from './create-interceptor-declaration-diagnostic';
import { parseSourceFile } from './parse-source-file';

export interface InterceptorDeclarationsReading {
  declarations: InterceptorDeclaration[];
  diagnostics: NestBridgeDiagnostic[];
}

interface UnsupportedStatement {
  subject: string;
  detail: string;
}

const ONLY_TYPE_ALIASES_DETAIL =
  'Only `type` aliases can be exported from an interceptor declarations file.';

const isExported = (statement: { modifierFlags: ModifierFlags }) =>
  (statement.modifierFlags & ModifierFlags.Export) !== 0;

const findUnsupportedStatement = (
  statement: Node,
  fileName: string,
): UnsupportedStatement | undefined => {
  if (isModuleDeclaration(statement)) {
    const subject = isIdentifier(statement.name) ? statement.name.text : statement.name.getText();

    if (isIdentifier(statement.name) && statement.name.text === 'global') {
      return {
        subject,
        detail: '`declare global` cannot be used in an interceptor declarations file.',
      };
    }

    if (!isIdentifier(statement.name)) {
      return {
        subject,
        detail: '`declare module` cannot be used in an interceptor declarations file.',
      };
    }

    return isExported(statement)
      ? { subject, detail: 'An exported namespace cannot be used as an interceptor declaration.' }
      : undefined;
  }

  if (isExportAssignment(statement)) {
    return {
      subject: fileName,
      detail: '`export =` and `export default` cannot declare an interceptor.',
    };
  }

  if (isExportDeclaration(statement)) {
    const isEmptyMarker =
      statement.moduleSpecifier === undefined &&
      statement.exportClause !== undefined &&
      isNamedExports(statement.exportClause) &&
      statement.exportClause.elements.length === 0;

    return isEmptyMarker
      ? undefined
      : {
          subject: fileName,
          detail:
            'Re-exports and export lists cannot declare an interceptor; declare the alias with `export type Name = ...`.',
        };
  }

  if (isInterfaceDeclaration(statement) && isExported(statement)) {
    return {
      subject: statement.name.text,
      detail:
        'An exported interface cannot be used as an interceptor declaration; use a `type` alias.',
    };
  }

  if ((isClassDeclaration(statement) || isEnumDeclaration(statement)) && isExported(statement)) {
    return {
      subject: statement.name?.text ?? fileName,
      detail: ONLY_TYPE_ALIASES_DETAIL,
    };
  }

  if (isFunctionDeclaration(statement) && isExported(statement)) {
    return {
      subject: statement.name?.text ?? fileName,
      detail: ONLY_TYPE_ALIASES_DETAIL,
    };
  }

  if (isVariableStatement(statement) && isExported(statement)) {
    return { subject: fileName, detail: ONLY_TYPE_ALIASES_DETAIL };
  }

  return undefined;
};

const typeParameterCountOf = (alias: TypeAliasDeclaration) => alias.typeParameters?.length ?? 0;

interface DeclarationRegistry {
  accepted: Map<string, InterceptorDeclaration>;
  conflicted: Set<string>;
}

const readStatements = (
  sourceFile: SourceFile,
  filePath: string,
  registry: DeclarationRegistry,
) => {
  const diagnostics: NestBridgeDiagnostic[] = [];
  const fileName = basename(filePath);

  const report = (statement: Node, subject: string, detail: string) => {
    diagnostics.push(
      createInterceptorDeclarationDiagnostic({
        subject,
        detail,
        location: statement,
        sourceFile,
        filePath,
      }),
    );
  };

  for (const statement of sourceFile.statements) {
    if (isTypeAliasDeclaration(statement) && isExported(statement)) {
      const name = statement.name.text;
      const typeParameterCount = typeParameterCountOf(statement);

      if (typeParameterCount > 1) {
        report(
          statement,
          name,
          `\`${name}\` declares ${typeParameterCount} type parameters; an interceptor ` +
            'declaration takes none (a fixed shape) or one (the shape from inside).',
        );
        continue;
      }

      const earlier = registry.accepted.get(name);

      if (earlier !== undefined) {
        registry.conflicted.add(name);
        report(
          statement,
          name,
          `\`${name}\` is already declared in ${basename(earlier.filePath)}. Neither declaration is used; ` +
            'declare each interceptor in one file only.',
        );
        continue;
      }

      registry.accepted.set(name, {
        name,
        filePath,
        typeParameterCount: typeParameterCount === 0 ? 0 : 1,
      });
      continue;
    }

    const unsupported = findUnsupportedStatement(statement, fileName);

    if (unsupported !== undefined) {
      report(statement, unsupported.subject, unsupported.detail);
    }
  }

  return diagnostics;
};

/**
 * Reads the exported type aliases of the given declaration files, in order; a missing file
 * declares nothing. Aliases that break the rules are reported and left out, and so is a name that
 * two files declare, so the interceptor they name is analyzed as if it had no declaration.
 */
export const readInterceptorDeclarations = (
  filePaths: readonly string[] | undefined,
): InterceptorDeclarationsReading => {
  const registry: DeclarationRegistry = { accepted: new Map(), conflicted: new Set() };
  const diagnostics: NestBridgeDiagnostic[] = [];

  for (const filePath of filePaths ?? []) {
    if (existsSync(filePath)) {
      diagnostics.push(...readStatements(parseSourceFile(filePath), filePath, registry));
    }
  }

  const declarations = [...registry.accepted.values()].filter(
    ({ name }) => !registry.conflicted.has(name),
  );

  return { declarations, diagnostics };
};
