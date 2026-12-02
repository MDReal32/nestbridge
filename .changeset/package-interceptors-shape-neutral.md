---
"@nestbridge/core": patch
---

Interceptors that come from a package are now treated as shape-neutral instead of failing the build with `unsupported-interceptor`.

An interceptor class whose import resolves into `node_modules`, or to a declaration or JavaScript file, such as `ZodSerializerInterceptor` from `nestjs-zod` or Nest's own `ClassSerializerInterceptor` and `CacheInterceptor`, produces no diagnostic and leaves the route's type as it would be without it, in every registration form (`APP_INTERCEPTOR`, `useGlobalInterceptors(new X(...))`, `@UseInterceptors`). A package interceptor that really does change the response shape is not reflected in the types. Local interceptors and workspace libraries that resolve to TypeScript source are analyzed as before, and an import that does not resolve is still reported.
