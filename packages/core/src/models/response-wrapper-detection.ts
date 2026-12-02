/**
 * `wrappedResultTypeSource` refers to the awaited server result as `Awaited<Result>`. A source
 * without that reference, such as `unknown`, does not depend on the server result at all.
 */
export interface ResponseWrapperDetection {
  wrappedResultTypeSource: string;
  /**
   * The interceptor declarations the source refers to, each as `DECLARED_INTERCEPTOR_PREFIX`
   * followed by its name. Absent when the source refers to none.
   */
  declaredInterceptors?: readonly string[];
}
