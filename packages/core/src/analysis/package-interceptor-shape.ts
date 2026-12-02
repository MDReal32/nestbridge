import type { InterceptorShape } from './interceptor-shape';

/**
 * An interceptor class that comes from a package has no TypeScript source to read, so it is
 * assumed not to change the response shape. A package interceptor that does change it, such as
 * `ClassSerializerInterceptor` with `@Exclude`, is not reflected in the generated types.
 */
export const PACKAGE_INTERCEPTOR_SHAPE: InterceptorShape = { operations: [] };
