import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { analyzeControllers } from '../src/analysis';
import { analyzeWithBootstrap, fixture, wrapperOf } from './analyze-with-bootstrap';

const PLAIN_CONTROLLER = 'interceptors/plain.controller.ts';
const PACKAGE_FIXTURES = 'interceptors/package-interceptors';
const UNKNOWN_WRAPPER = { wrappedResultTypeSource: 'unknown' };

describe('interceptors that come from a package', () => {
  it('treats ClassSerializerInterceptor registered with constructor arguments as shape-neutral', () => {
    const result = analyzeWithBootstrap(
      PLAIN_CONTROLLER,
      `${PACKAGE_FIXTURES}/global-with-arguments.bootstrap.ts`,
    );

    expect(result.diagnostics).toEqual([]);
    expect(wrapperOf(result, 'list')).toBeUndefined();
    expect(wrapperOf(result, 'findOne')).toBeUndefined();
  });

  it('treats ClassSerializerInterceptor provided through APP_INTERCEPTOR as shape-neutral', () => {
    const result = analyzeWithBootstrap(
      PLAIN_CONTROLLER,
      `${PACKAGE_FIXTURES}/app-interceptor/main.ts`,
    );

    expect(result.diagnostics).toEqual([]);
    expect(wrapperOf(result, 'list')).toBeUndefined();
    expect(wrapperOf(result, 'findOne')).toBeUndefined();
  });

  it('lets only the local map interceptor wrap a chain that also holds package interceptors', () => {
    const result = analyzeWithBootstrap(
      PLAIN_CONTROLLER,
      `${PACKAGE_FIXTURES}/chain-with-local-map.bootstrap.ts`,
    );

    expect(result.diagnostics).toEqual([]);
    expect(wrapperOf(result, 'findOne')).toEqual({
      wrappedResultTypeSource: '{ envelope: Awaited<Result> }',
    });
  });

  it('treats a method-level UseInterceptors class and new expression as shape-neutral', () => {
    const result = analyzeWithBootstrap(`${PACKAGE_FIXTURES}/method-level.controller.ts`);

    expect(result.diagnostics).toEqual([]);
    expect(wrapperOf(result, 'list')).toBeUndefined();
    expect(wrapperOf(result, 'findOne')).toBeUndefined();
  });

  it('does not list a package interceptor among the contributing files', () => {
    const result = analyzeWithBootstrap(
      PLAIN_CONTROLLER,
      `${PACKAGE_FIXTURES}/global-with-arguments.bootstrap.ts`,
    );

    expect(
      result.interceptorFiles.filter((path) => path.replaceAll('\\', '/').includes('node_modules')),
    ).toEqual([]);
  });
});

describe('local interceptors next to package interceptors', () => {
  it('still reports a local interceptor that cannot be read', () => {
    const result = analyzeWithBootstrap(
      PLAIN_CONTROLLER,
      `${PACKAGE_FIXTURES}/unreadable-local.bootstrap.ts`,
    );

    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]).toMatchObject({
      code: 'unsupported-interceptor',
      controllerName: 'RetryingInterceptor',
    });
    expect(wrapperOf(result, 'findOne')).toEqual(UNKNOWN_WRAPPER);
  });

  it('still reports a relative import that does not resolve to a file', () => {
    const result = analyzeWithBootstrap(
      PLAIN_CONTROLLER,
      `${PACKAGE_FIXTURES}/missing-local-import.bootstrap.ts`,
    );

    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]).toMatchObject({
      code: 'unsupported-interceptor',
      controllerName: 'MissingInterceptor',
    });
    expect(result.diagnostics[0]?.detail).toContain('does not resolve to a class declared');
    expect(wrapperOf(result, 'findOne')).toEqual(UNKNOWN_WRAPPER);
  });
});

describe('bare specifiers and workspace libraries', () => {
  const workspaceRoot = mkdtempSync(join(tmpdir(), 'nestbridge-package-interceptors-'));
  const applicationDirectory = join(workspaceRoot, 'app');
  const librariesDirectory = join(workspaceRoot, 'libraries');
  const modulesDirectory = join(applicationDirectory, 'node_modules');

  const write = (directory: string, name: string, content: string) => {
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, name), content);
  };

  const registerLibrary = (libraryName: string, entryFile: string, source: string) => {
    const libraryDirectory = join(librariesDirectory, libraryName);
    write(libraryDirectory, 'package.json', JSON.stringify({ name: libraryName, main: entryFile }));
    write(libraryDirectory, entryFile, source);
    mkdirSync(modulesDirectory, { recursive: true });
    symlinkSync(libraryDirectory, join(modulesDirectory, libraryName), 'junction');
  };

  const registerInstalledPackage = (packageName: string, entryFile: string, source: string) => {
    const packageDirectory = join(modulesDirectory, packageName);
    write(packageDirectory, 'package.json', JSON.stringify({ name: packageName, main: entryFile }));
    write(packageDirectory, entryFile, source);
  };

  const analyzeBootstrap = (interceptorName: string, specifier: string) => {
    const bootstrapName = `${interceptorName}.main.ts`;
    const bootstrapPath = join(applicationDirectory, bootstrapName);
    const lines = [
      `import { ${interceptorName} } from '${specifier}';`,
      "import { NestFactory } from '@nestjs/core';",
      '',
      'async function bootstrap() {',
      '  const app = await NestFactory.create(class AppModule {});',
      `  app.useGlobalInterceptors(new ${interceptorName}());`,
      '}',
      '',
      'bootstrap();',
      '',
    ];
    write(applicationDirectory, bootstrapName, lines.join('\n'));

    return analyzeControllers([join(applicationDirectory, 'plain.controller.ts')], {
      bootstrapFilePath: bootstrapPath,
    });
  };

  const readableLibrarySource = [
    "import type { CallHandler, ExecutionContext } from '@nestjs/common';",
    "import { map } from 'rxjs';",
    '',
    'export class ReadableLibraryInterceptor {',
    '  intercept(_context: ExecutionContext, next: CallHandler) {',
    '    return next.handle().pipe(map((value) => ({ library: value })));',
    '  }',
    '}',
    '',
  ].join('\n');

  mkdirSync(applicationDirectory, { recursive: true });
  cpSync(fixture(PLAIN_CONTROLLER), join(applicationDirectory, 'plain.controller.ts'));
  registerInstalledPackage(
    'pretend-zod',
    'index.d.ts',
    'export declare class PretendZodInterceptor {}\n',
  );
  registerInstalledPackage('pretend-js', 'index.js', 'export class PretendJsInterceptor {}\n');
  registerLibrary('workspace-readable', 'index.ts', readableLibrarySource);
  registerLibrary(
    'workspace-unreadable',
    'index.ts',
    'export class UnreadableLibraryInterceptor {}\n',
  );
  registerLibrary('workspace-built', 'index.js', 'export class BuiltLibraryInterceptor {}\n');

  afterAll(() => {
    rmSync(workspaceRoot, { recursive: true, force: true });
  });

  it.each([
    ['PretendZodInterceptor', 'pretend-zod'],
    ['PretendJsInterceptor', 'pretend-js'],
    ['BuiltLibraryInterceptor', 'workspace-built'],
  ])('treats %s from %s as shape-neutral', (interceptorName, specifier) => {
    const result = analyzeBootstrap(interceptorName, specifier);

    expect(result.diagnostics).toEqual([]);
    expect(wrapperOf(result, 'findOne')).toBeUndefined();
  });

  it('analyzes a workspace library whose entry point is TypeScript source', () => {
    const result = analyzeBootstrap('ReadableLibraryInterceptor', 'workspace-readable');

    expect(result.diagnostics).toEqual([]);
    expect(wrapperOf(result, 'findOne')).toEqual({
      wrappedResultTypeSource: '{ library: Awaited<Result> }',
    });
  });

  it('reports a workspace library interceptor that cannot be read', () => {
    const result = analyzeBootstrap('UnreadableLibraryInterceptor', 'workspace-unreadable');

    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]).toMatchObject({
      code: 'unsupported-interceptor',
      controllerName: 'UnreadableLibraryInterceptor',
    });
    expect(wrapperOf(result, 'findOne')).toEqual(UNKNOWN_WRAPPER);
  });

  it('reports a bare specifier that is not installed', () => {
    const result = analyzeBootstrap('NotInstalledInterceptor', 'not-installed-package');

    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]).toMatchObject({ code: 'unsupported-interceptor' });
    expect(wrapperOf(result, 'findOne')).toEqual(UNKNOWN_WRAPPER);
  });
});
