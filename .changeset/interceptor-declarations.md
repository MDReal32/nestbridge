---
"@nestbridge/core": minor
"@nestbridge/unplugin": minor
---

Declare the response shape of any interceptor in an optional `nestbridge.d.ts` or `nestbridge-env.d.ts` at the server `root` (equivalent names, both can be used together), and keep the types of the interceptors around an unsupported one.

Export one generic type alias per interceptor, named after the interceptor class (`export type ZodSerializerInterceptor<T> = T;`). `T` is the value coming from inside; an alias with no type parameter is a fixed shape that discards what is inside it. A matching alias wins over local analysis, the package shape-neutral rule and the unsupported diagnostic, and the interceptor is matched by its exported class name even when imported under another name. Only exported `type` aliases with zero or one type parameter are accepted; anything else exported from a file, `declare global` and `declare module` are reported as the new `invalid-interceptor-declaration` diagnostic. NestBridge writes `<outputDir>/<package name>/interceptors.d.ts`, re-exporting every alias with one line per file, and the controller declarations import the aliases they use from it. A name exported by both files is reported and used from neither. Creating, editing or deleting either file regenerates the declarations in watch mode.

An unsupported interceptor still reports its diagnostic, but it now contributes `unknown` to its route instead of turning the whole route into `AbortablePromise<unknown>`: the interceptors outside it still apply, so a declared `TransformInterceptor<T> = { data: T; meta: ... }` outside an unsupported interceptor gives `{ data: unknown; meta: ... }`. A route whose outermost result is `unknown` stays `AbortablePromise<unknown>`, and so does a route with a registration that cannot be placed in the chain (a spread `APP_INTERCEPTOR` provider, a `@UseInterceptors` argument that is not a class or `new X()`).

`@nestbridge/core` adds `analyzeControllers` option `interceptorDeclarationFilePaths`, the result field `interceptorDeclarations`, `generateInterceptorsDeclaration` (takes the declarations and the output path), the `INTERCEPTOR_DECLARATION_FILE_NAMES` constant and an optional `declaredInterceptors` list on `ResponseWrapperDetection`; `generateControllerDeclaration` takes an options argument with `interceptorsDeclarationFilePath`.
