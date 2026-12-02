# @nestbridge/runtime

## 3.1.0

No changes in this release.

## 3.0.0

No changes in this release.

## 2.6.1

No changes in this release.

## 2.6.0

### Minor Changes

- d6d1e38: Add microservice controllers. `@EventPattern()` and `@MessagePattern()` handlers on `@Controller()` classes become a third transport, next to HTTP routes and GraphQL resolvers, turned on per app with the new `messagePatterns: true` option (off by default; it needs the app's `name`, which addresses the service). The generated class keeps its HTTP methods and gains one method per handler: an event method emits and resolves with `void`, a message method sends and resolves with the handler's result, unwrapping a `Promise` and taking the last value of an `Observable`. The payload is the `@Payload()` parameter, or the first parameter when none is decorated.
  
  Patterns must be statically known: a string or number literal, an object literal of those, or a constant whose type is a literal or an `as const` object. Anything else gives an `unsupported-message-pattern` diagnostic and drops the method. `analyzeControllers()` takes a `{ messagePatterns }` option, and `ControllerDefinition` gains `messageHandlers`.
  
  The runtime adds a `@nestbridge/runtime/microservices` subpath, re-exported as `nestbridge/microservices`, with `configureNestBridgeMicroservices({ clients, defaultClient })`, `closeNestBridgeMicroservices()`, `emitMessage()`, `sendMessage()`, `NestBridgeMicroserviceError` and the `NestBridgeMessageResult` type. `@nestjs/microservices` is an optional peer dependency, and the main entry does not import it. This replaces nestrelay; see MIGRATION.md.
  
  Builds that use the same app name for the same server now record which build generated its shared declarations in `.nestbridge/<name>/…/nestbridge-app.json`. A build that configures that app differently (`messagePatterns` or the bootstrap file) reports an error naming the other build and does not overwrite its declarations.

## 2.5.1

No changes in this release.

## 2.5.0

No changes in this release.

## 2.4.2

No changes in this release.

## 2.4.1

No changes in this release.

## 2.4.0

### Minor Changes

- 2f13b42: Add per-call cancellation. Every generated controller and resolver method now returns an `AbortablePromise` — a regular `Promise` with an `abort(reason?)` method — so `new UsersController().findOne(id).abort()` cancels that call. Aborting aborts the underlying `fetch` and rejects the call with an `AbortError` (or the reason you pass); it is per call, does nothing once the call has settled, and rejects even when a custom `fetch` ignores the signal. An aborted call that nobody awaits raises no unhandled rejection. Aborts are not `NestBridgeError`s.
  
  `request()` and `graphqlRequest()` return the `AbortablePromise` and pass their `signal` to `fetch`. `graphqlRequest()` gains a `field` option that resolves with one root field of the response `data`; generated resolver methods use it instead of an `async` wrapper, which would have dropped `abort()`. `RemoteResult`, `RemoteObservableResult`, `RemoteStreamResult` and the generated wrapped-result alias resolve through `AbortablePromise`, which is exported as a type. It is a `Promise` subtype, so existing code that awaits calls keeps working.

## 2.3.0

No changes in this release.

## 2.2.0

### Minor Changes

- 98349c7: One client can now use controllers from several NestJS apps. `nestBridge()` accepts an array of options, one entry per app, and each entry takes its own `name`, `root`, `controllers`, `resolvers`, `baseURL`, `bootstrap`, `globalPrefix` and `versioning`. A named app writes its declarations to `<outputDir>/<name>/`, detects its own response wrapper and error body from its own bootstrap file, and tags every generated request with its `name` as the `service`. A single object still works as before.
  
  The runtime picks each request's origin from `configureNestBridge({ services })`, then the origin the plugin registered for that app with the new `setNestBridgeServiceBaseURL(name, baseURL)`, then the global `setNestBridgeBaseURL()` value. `graphqlEndpoint` also accepts a record with one endpoint per app.
  
  `@Controller({ path, version })` and `@Version(...)` are now read, and the global prefix (`setGlobalPrefix`, including `exclude`) and URI versioning (`enableVersioning`) are detected from the bootstrap file and composed into every request path with the new `detectGlobalPrefix`, `detectVersioning` and `applyApplicationRouting` from `@nestbridge/core`. A prefix or versioning setup that cannot be read statically is reported as an `unsupported-global-prefix` or `unsupported-versioning` diagnostic; the `globalPrefix` and `versioning` plugin options state the value explicitly, and `false` ignores it.
  
  Upgrading: the global prefix and URI versioning are now part of every URL, so a prefix that was written into `baseURL` as a workaround would now be repeated. Keep `baseURL` to the origin, or set `globalPrefix: false` / `versioning: false`. A relative `root` now resolves against the bundler's root instead of `process.cwd()`. See `MIGRATION.md`.

## 2.1.4

### Patch Changes

- db8c54a: Make editors show the real kind (function, class, interface, type) for every `nestbridge` export instead of a generic icon in import autocomplete. The package entry now star re-exports `@nestbridge/runtime`, and the runtime declares its types inline instead of in a trailing `export type {}` block, so TypeScript no longer reports each symbol as an alias.
  
  `nestbridge` now also exports `RemoteObservableResult` and `RemoteStreamResult`, which generated declarations for `Observable<T>` and `StreamableFile` controller methods import from `nestbridge` but the package did not previously export.
  
  The README files are updated to match the current API: install `nestbridge`, `baseURL` is a plugin option applied to the runtime automatically, GraphQL uses plain `fetch`, and the Observable and `StreamableFile` support is documented.

## 2.1.3

No changes in this release.

## 2.1.2

No changes in this release.

## 2.1.1

No changes in this release.

## 2.1.0

### Minor Changes

- a21adfa: Add static detection of a global response-wrapper interceptor (`app.useGlobalInterceptors(...)`, composing multiple chained interceptors in registration order) and a global `@Catch` exception filter's error response body shape (registered via `app.useGlobalFilters(...)` or an `APP_FILTER` provider). Both are reflected automatically in generated client types with no configuration: a detected response wrapper reshapes the generated controller/resolver return types, and a detected error body is written to `nestbridge-error-body.d.ts` for use with the new `isNestBridgeError()` type guard exported from `@nestbridge/runtime`. Neither writes anything when nothing is registered, or the shape isn't exactly recognized.

## 2.0.4

No changes in this release.

## 2.0.0

### Major Changes

- f474d7f: Make the `@nestbridge/vite` plugin's `baseURL` option actually configure the generated client. Every generated controller/resolver module now statically imports a new `virtual:nestbridge/config` module that calls `setNestBridgeBaseURL(...)` before any user code runs, so requests are sent to the configured server without any manual setup.
  
  **Breaking:** `NestBridgeConfig.baseURL` has been removed from `configureNestBridge`. `configureNestBridge` fully replaces its config object rather than merging into it, so a `baseURL` living inside it could be silently wiped out by a later `configureNestBridge({...})` call made for an unrelated reason (e.g. to set `headers`). The base URL is now tracked independently via the new `setNestBridgeBaseURL`/`getNestBridgeBaseURL` functions, which `configureNestBridge` never touches. If you were calling `configureNestBridge({ baseURL: '...' })` directly, call `setNestBridgeBaseURL('...')` instead.

## 1.1.1

### Patch Changes

- 020df80: Replace the `graphql-request` dependency with a native `fetch`-based implementation of `graphqlRequest`, matching the existing HTTP adapter's style. `graphql-request@7.4.0`'s peer dependency capped `graphql` at `14 - 16`, which blocked upgrading to `graphql@17`. `NestBridgeGraphqlError`'s public fields (`status`, `errors`, `data`) are unchanged.

## 1.1.0

### Minor Changes

- 7336719: Add support for controller methods that return `Observable<T>` or `StreamableFile`. The analyzer now detects these return types (`ResponseKind`), the generated client requests a blob for streamed responses, and `@nestbridge/runtime` exposes `RemoteObservableResult`/`RemoteStreamResult` helper types alongside the existing `RemoteResult`.

### Patch Changes

- 7336719: Fix `NestBridgeGraphqlError` dumping the raw `{ response, request }` object (headers, query text, variables and all) into its `message`. The message is now a short, readable line — the GraphQL errors' text when present, otherwise the raw response body, otherwise just the endpoint and status.

## 1.0.1

### Patch Changes

- Refresh package READMEs to document GraphQL resolver support.

## 1.0.0

### Major Changes

- Release 1.0.0.

### Minor Changes

- 4dea4e9: Add GraphQL resolver support. `@nestbridge/core` statically analyzes `@Resolver()`/`@Query()`/`@Mutation()` classes and `@ObjectType()`/`@Field()` types to build selection sets and diagnostics; `@nestbridge/runtime` adds a `graphqlRequest` client; `@nestbridge/vite` gains a `resolvers` option that generates client-facing resolver stubs backed by it; `nestbridge` re-exports the new GraphQL API.

### Patch Changes

- b28bc2d: Fix `NestBridgeError` swallowing the backend's actual error response. The error `message` now includes the backend's message (or the full response body when no `message` field is present) instead of only a generic status line.
