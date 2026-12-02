import type { Node, SourceFile } from 'typescript/unstable/ast';
import type { NestBridgeDiagnostic } from '../diagnostics/nestbridge-diagnostic';
import { INTERCEPTOR_DECLARATION_FILE_NAMES } from './interceptor-declaration-file-names';
import { locationOf } from './node-location';

interface InterceptorDeclarationDiagnosticSource {
  subject: string;
  detail: string;
  location: Node;
  sourceFile: SourceFile;
  filePath: string;
}

const EXPECTED =
  `Only exported \`type\` aliases with zero or one type parameter, named after an interceptor ` +
  `class, in ${INTERCEPTOR_DECLARATION_FILE_NAMES.join(' or ')}. Imports and declarations that are not ` +
  'exported are allowed as helpers.';

export const createInterceptorDeclarationDiagnostic = (
  source: InterceptorDeclarationDiagnosticSource,
) => {
  const location = locationOf(source.sourceFile, source.location);

  return {
    code: 'invalid-interceptor-declaration',
    title: 'Invalid interceptor declaration.',
    controllerName: source.subject,
    memberName: '',
    detail: source.detail,
    found: source.location.getText(),
    expected: EXPECTED,
    filePath: source.filePath,
    line: location.line,
    column: location.column,
  } satisfies NestBridgeDiagnostic;
};
