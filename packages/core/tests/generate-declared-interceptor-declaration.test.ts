import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeControllers } from '../src/analysis';
import {
  generateControllerDeclaration,
  generateInterceptorsDeclaration,
} from '../src/declarations';

const fixture = (name: string) => resolve(import.meta.dirname, 'fixtures', name);

const DECLARED = 'interceptors/declared';
const INTERCEPTORS_DECLARATION = fixture('generated/server/.nestbridge/app/interceptors.d.ts');

const analyzeMixed = () =>
  analyzeControllers([fixture('interceptors/plain.controller.ts')], {
    bootstrapFilePath: fixture(`${DECLARED}/mixed.bootstrap.ts`),
    interceptorDeclarationFilePaths: [fixture(`${DECLARED}/declarations.d.ts`)],
  });

describe('generateControllerDeclaration with declared interceptors', () => {
  it('imports the aliases from the generated interceptors declaration and uses them', () => {
    const { controllers } = analyzeMixed();
    const declaration = generateControllerDeclaration(
      controllers[0]!,
      fixture('generated/server/.nestbridge/app/src/plain.controller.d.ts'),
      { interceptorsDeclarationFilePath: INTERCEPTORS_DECLARATION },
    );

    expect(declaration).toContain(
      "import type { TransformInterceptor as __I0, PagedInterceptor as __I1 } from '../interceptors';",
    );
    expect(declaration).toContain('AbortablePromise<__I0<{ envelope: __I1<Awaited<Result>> }>>');
    expect(declaration).not.toContain('__DeclaredInterceptor_');
  });

  it('computes the import path relative to each controller file', () => {
    const { controllers } = analyzeMixed();
    const specifierOf = (relativeOutput: string) =>
      generateControllerDeclaration(controllers[0]!, fixture(relativeOutput), {
        interceptorsDeclarationFilePath: INTERCEPTORS_DECLARATION,
      }).match(/from '([^']*interceptors)';/)?.[1];

    expect(specifierOf('generated/server/.nestbridge/app/plain.controller.d.ts')).toBe(
      './interceptors',
    );
    expect(specifierOf('generated/server/.nestbridge/app/src/plain.controller.d.ts')).toBe(
      '../interceptors',
    );
    expect(
      specifierOf('generated/server/.nestbridge/app/src/users/admin/plain.controller.d.ts'),
    ).toBe('../../../interceptors');
  });

  it('writes a zero-parameter alias without type arguments', () => {
    const { controllers } = analyzeControllers([fixture('interceptors/plain.controller.ts')], {
      bootstrapFilePath: fixture(`${DECLARED}/transform-over-health.bootstrap.ts`),
      interceptorDeclarationFilePaths: [fixture(`${DECLARED}/declarations.d.ts`)],
    });
    const declaration = generateControllerDeclaration(
      controllers[0]!,
      fixture('generated/server/.nestbridge/app/src/plain.controller.d.ts'),
      { interceptorsDeclarationFilePath: INTERCEPTORS_DECLARATION },
    );

    expect(declaration).toContain('AbortablePromise<__I0<__I1>>');
    expect(declaration).toContain('TransformInterceptor as __I0, HealthInterceptor as __I1');
  });

  it('emits exactly what it did before for methods without a declared interceptor', () => {
    const { controllers } = analyzeControllers([fixture('interceptors/plain.controller.ts')], {
      bootstrapFilePath: fixture(
        'interceptors/package-interceptors/chain-with-local-map.bootstrap.ts',
      ),
    });
    const declaration = generateControllerDeclaration(
      controllers[0]!,
      fixture('generated/server/.nestbridge/app/src/plain.controller.d.ts'),
    );

    expect(declaration).not.toContain('__I0');
    expect(declaration).toContain('{ envelope: Awaited<Result> }');
  });

  it('fails explicitly when a declared interceptor is used without an interceptors declaration', () => {
    const { controllers } = analyzeMixed();

    expect(() =>
      generateControllerDeclaration(
        controllers[0]!,
        fixture('generated/server/.nestbridge/app/src/plain.controller.d.ts'),
      ),
    ).toThrow('no interceptors declaration file was given');
  });
});

describe('generateInterceptorsDeclaration', () => {
  it('re-exports each declaration file on its own line, in reading order', () => {
    const declaration = generateInterceptorsDeclaration(
      [
        {
          name: 'TransformInterceptor',
          typeParameterCount: 1,
          filePath: fixture('generated/server/nestbridge.d.ts'),
        },
        {
          name: 'HealthInterceptor',
          typeParameterCount: 0,
          filePath: fixture('generated/server/nestbridge-env.d.ts'),
        },
        {
          name: 'PagedInterceptor',
          typeParameterCount: 1,
          filePath: fixture('generated/server/nestbridge.d.ts'),
        },
      ],
      INTERCEPTORS_DECLARATION,
    );

    expect(declaration).toContain(
      [
        "export type { TransformInterceptor, PagedInterceptor } from '../../nestbridge';",
        "export type { HealthInterceptor } from '../../nestbridge-env';",
      ].join('\n'),
    );
  });
});
