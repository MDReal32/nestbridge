export interface ControllerDeclarationOptions {
  /**
   * The generated `interceptors.d.ts` the declared interceptor aliases are imported from. Needed
   * only by controllers whose routes use a declared interceptor.
   */
  interceptorsDeclarationFilePath?: string;
}
