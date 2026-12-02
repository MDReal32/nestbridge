export interface ControllerAnalysisOptions {
  /**
   * Also collects `@EventPattern()` / `@MessagePattern()` handlers. Off by default, so clients
   * that only call HTTP routes never receive microservice code.
   */
  messagePatterns?: boolean;
  /**
   * The application bootstrap file. Global interceptors registered through
   * `useGlobalInterceptors()` or `APP_INTERCEPTOR` providers of the modules it bootstraps are read
   * from it. Without it, only `@UseInterceptors()` on controllers and routes is analyzed.
   */
  bootstrapFilePath?: string;
  /**
   * The server's interceptor declaration files (`INTERCEPTOR_DECLARATION_FILE_NAMES` under its
   * root), in reading order. They declare the response shape of interceptors by name. Each one is
   * read when it exists; a missing file changes nothing.
   */
  interceptorDeclarationFilePaths?: readonly string[];
}
