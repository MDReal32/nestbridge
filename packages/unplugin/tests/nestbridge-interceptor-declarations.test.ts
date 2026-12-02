import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { UnpluginBuildContext, UnpluginContextMeta } from 'unplugin';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { nestBridgeUnplugin } from '../src/main';

const meta: UnpluginContextMeta = { framework: 'vite', versions: {} };

const controllerSource = (
  name: string,
  interceptorPath: string,
) => `import { Controller, Get, UseInterceptors } from '@nestjs/common';
import { PagedInterceptor } from '${interceptorPath}';

@Controller('${name}')
export class ${name}Controller {
  @Get()
  @UseInterceptors(PagedInterceptor)
  list() {
    return [1];
  }
}
`;

const pagedInterceptorSource = `import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import { map } from 'rxjs';

@Injectable()
export class PagedInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(map((value) => ({ localItems: value })));
  }
}
`;

const plainControllerSource = `import { Controller, Get } from '@nestjs/common';

@Controller('plain')
export class PlainController {
  @Get()
  list() {
    return [1];
  }
}
`;

const bootstrapSource = `import { NestFactory } from '@nestjs/core';

async function bootstrap() {
  const app = await NestFactory.create(class AppModule {});
  await app.listen(3000);
}

bootstrap();
`;

const declarationsSource = 'export type PagedInterceptor<T> = { items: T; page: number };\n';

let workspace: string;
let root: string;
let outputDir: string;
let watchedFiles: string[];

const buildContext = (): UnpluginBuildContext => ({
  addWatchFile: (file) => watchedFiles.push(file),
  emitFile: () => {},
  getWatchFiles: () => [],
  parse: () => undefined,
});

const write = (relativePath: string, content: string) => {
  const filePath = join(root, relativePath);
  mkdirSync(join(filePath, '..'), { recursive: true });
  writeFileSync(filePath, content);
  return filePath;
};

const createPlugin = (contextMeta: UnpluginContextMeta = meta) =>
  nestBridgeUnplugin.raw(
    { root, controllers: 'src/**/*.controller.ts', bootstrap: 'main.ts', outputDir },
    contextMeta,
  );

const build = () => {
  const plugin = createPlugin();
  plugin.buildStart?.call(buildContext());
  return plugin;
};

const interceptorsDeclaration = () => join(outputDir, 'declared-server/interceptors.d.ts');

beforeEach(() => {
  workspace = realpathSync(mkdtempSync(join(tmpdir(), 'nestbridge-declared-')));
  root = join(workspace, 'server');
  outputDir = join(workspace, 'declarations');
  watchedFiles = [];
  write('package.json', JSON.stringify({ name: 'declared-server' }));
  write('main.ts', bootstrapSource);
  write('src/paged.interceptor.ts', pagedInterceptorSource);
  write('src/paged.controller.ts', controllerSource('Paged', './paged.interceptor'));
  write(
    'src/admin/reports/deep.controller.ts',
    controllerSource('Deep', '../../paged.interceptor'),
  );
  write('src/plain.controller.ts', plainControllerSource);
});

afterEach(() => {
  rmSync(workspace, { recursive: true, force: true });
});

describe('nestBridgeUnplugin interceptor declarations', () => {
  it('writes no interceptors declaration without a nestbridge.d.ts', () => {
    build();

    expect(existsSync(interceptorsDeclaration())).toBe(false);
    expect(
      readFileSync(join(outputDir, 'declared-server/src/plain.controller.d.ts'), 'utf-8'),
    ).not.toContain('interceptors');
  });

  it('re-exports every declared alias by a relative path to the server root', () => {
    write(
      'nestbridge.d.ts',
      `${declarationsSource}export type HealthInterceptor = { ok: true };\n`,
    );

    build();

    expect(readFileSync(interceptorsDeclaration(), 'utf-8')).toContain(
      "export type { PagedInterceptor, HealthInterceptor } from '../../server/nestbridge';",
    );
  });

  it('imports the aliases from the interceptors declaration, relative to each controller', () => {
    write('nestbridge.d.ts', declarationsSource);

    build();

    const pagedDeclaration = readFileSync(
      join(outputDir, 'declared-server/src/paged.controller.d.ts'),
      'utf-8',
    );
    const deepDeclaration = readFileSync(
      join(outputDir, 'declared-server/src/admin/reports/deep.controller.d.ts'),
      'utf-8',
    );

    expect(pagedDeclaration).toContain(
      "import type { PagedInterceptor as __I0 } from '../interceptors';",
    );
    expect(deepDeclaration).toContain(
      "import type { PagedInterceptor as __I0 } from '../../../interceptors';",
    );
    expect(deepDeclaration).toContain('AbortablePromise<__I0<Awaited<Result>>>');
  });

  it('deletes the interceptors declaration when the file is removed', () => {
    const declarationsFile = write('nestbridge.d.ts', declarationsSource);
    const plugin = build();
    expect(existsSync(interceptorsDeclaration())).toBe(true);

    rmSync(declarationsFile);
    plugin.watchChange?.call(buildContext(), declarationsFile, { event: 'delete' });

    expect(existsSync(interceptorsDeclaration())).toBe(false);
  });

  it('deletes the interceptors declaration when the file no longer exports an alias', () => {
    const declarationsFile = write('nestbridge.d.ts', declarationsSource);
    const plugin = build();

    writeFileSync(declarationsFile, 'type Hidden = number;\nexport {};\n');
    plugin.watchChange?.call(buildContext(), declarationsFile, { event: 'update' });

    expect(existsSync(interceptorsDeclaration())).toBe(false);
  });

  it('reports an invalid declaration as a diagnostic', () => {
    write('nestbridge.d.ts', 'export interface PagedInterceptor { page: number }\n');

    const plugin = createPlugin({ ...meta, watchMode: false });

    expect(() => plugin.buildStart?.call(buildContext())).toThrow(
      /Invalid interceptor declaration/,
    );
  });
});

describe('nestBridgeUnplugin with both interceptor declaration files', () => {
  it('reads a nestbridge-env.d.ts on its own', () => {
    write('nestbridge-env.d.ts', declarationsSource);

    build();

    expect(readFileSync(interceptorsDeclaration(), 'utf-8')).toContain(
      "export type { PagedInterceptor } from '../../server/nestbridge-env';",
    );
    expect(
      readFileSync(join(outputDir, 'declared-server/src/paged.controller.d.ts'), 'utf-8'),
    ).toContain('PagedInterceptor as __I0');
  });

  it('re-exports each file that contributes an alias on its own line, in order', () => {
    write('nestbridge-env.d.ts', 'export type HealthInterceptor = { ok: true };\n');
    write('nestbridge.d.ts', declarationsSource);

    build();

    expect(readFileSync(interceptorsDeclaration(), 'utf-8')).toContain(
      [
        "export type { PagedInterceptor } from '../../server/nestbridge';",
        "export type { HealthInterceptor } from '../../server/nestbridge-env';",
      ].join('\n'),
    );
  });

  it('re-exports a name declared in both files from neither and reports it', () => {
    write('nestbridge.d.ts', declarationsSource);
    write('nestbridge-env.d.ts', declarationsSource);
    const plugin = createPlugin({ ...meta, watchMode: false });

    expect(() => plugin.buildStart?.call(buildContext())).toThrow(
      /already declared in nestbridge\.d\.ts/,
    );
    expect(existsSync(interceptorsDeclaration())).toBe(false);
  });
});

describe('nestBridgeUnplugin interceptor declarations in watch mode', () => {
  it.each(['nestbridge.d.ts', 'nestbridge-env.d.ts'])(
    'watches %s even when it does not exist yet',
    (fileName) => {
      build();

      expect(watchedFiles).toContain(join(root, fileName).replaceAll('\\', '/'));
    },
  );

  it('re-analyzes when nestbridge-env.d.ts is created later', () => {
    const plugin = build();

    const declarationsFile = write('nestbridge-env.d.ts', declarationsSource);
    plugin.watchChange?.call(buildContext(), declarationsFile, { event: 'create' });

    expect(readFileSync(interceptorsDeclaration(), 'utf-8')).toContain(
      "from '../../server/nestbridge-env'",
    );
  });

  it('re-analyzes when nestbridge.d.ts is created later', () => {
    const plugin = build();
    expect(existsSync(interceptorsDeclaration())).toBe(false);

    const declarationsFile = write('nestbridge.d.ts', declarationsSource);
    plugin.watchChange?.call(buildContext(), declarationsFile, { event: 'create' });

    expect(readFileSync(interceptorsDeclaration(), 'utf-8')).toContain('PagedInterceptor');
    expect(
      readFileSync(join(outputDir, 'declared-server/src/paged.controller.d.ts'), 'utf-8'),
    ).toContain('PagedInterceptor as __I0');
  });
});
