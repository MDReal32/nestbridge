export const DECLARED_INTERCEPTOR_PREFIX = '__DeclaredInterceptor_';

export const declaredInterceptorReference = (interceptorName: string) =>
  `${DECLARED_INTERCEPTOR_PREFIX}${interceptorName}`;
