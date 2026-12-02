/**
 * An exported type alias of one of the server's interceptor declaration files, named after an interceptor class.
 * `typeParameterCount` is 1 when the alias receives the inner shape as `T`, and 0 when it is a
 * fixed shape that ignores what is inside it.
 */
export interface InterceptorDeclaration {
  name: string;
  filePath: string;
  typeParameterCount: 0 | 1;
}
