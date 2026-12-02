import { describe, expect, it } from 'vitest';
import { analyzeControllers } from '../src/analysis';
import type { ControllerAnalysisResult } from '../src/models';
import { fixture, wrapperOf } from './analyze-with-bootstrap';

const PLAIN_CONTROLLER = 'interceptors/plain.controller.ts';
const DECLARED = 'interceptors/declared';
const DECLARATIONS = `${DECLARED}/declarations.d.ts`;

const analyzeDeclared = (
  bootstrapName: string,
  declarationsName = DECLARATIONS,
  controllerName = PLAIN_CONTROLLER,
) =>
  analyzeControllers([fixture(controllerName)], {
    bootstrapFilePath: fixture(`${DECLARED}/${bootstrapName}`),
    interceptorDeclarationFilePaths: [fixture(declarationsName)],
  });

const summarize = (declarations: ControllerAnalysisResult['interceptorDeclarations']) =>
  declarations.map(({ name, typeParameterCount }) => ({ name, typeParameterCount }));

const reference = (name: string) => `__DeclaredInterceptor_${name}`;

describe('reading interceptor declarations', () => {
  it('lists the exported aliases with their type parameter counts', () => {
    const result = analyzeControllers([fixture(PLAIN_CONTROLLER)], {
      interceptorDeclarationFilePaths: [fixture(DECLARATIONS)],
    });

    expect(result.diagnostics).toEqual([]);
    expect(summarize(result.interceptorDeclarations)).toEqual([
      { name: 'TransformInterceptor', typeParameterCount: 1 },
      { name: 'HealthInterceptor', typeParameterCount: 0 },
      { name: 'LegacyInterceptor', typeParameterCount: 1 },
      { name: 'EnvelopeInterceptor', typeParameterCount: 1 },
      { name: 'UnreadableInterceptor', typeParameterCount: 1 },
      { name: 'MissingInterceptor', typeParameterCount: 1 },
      { name: 'PagedInterceptor', typeParameterCount: 1 },
      { name: 'ZodSerializerInterceptor', typeParameterCount: 1 },
    ]);
  });

  it('behaves as before when the file does not exist', () => {
    const result = analyzeControllers([fixture(PLAIN_CONTROLLER)], {
      bootstrapFilePath: fixture(
        'interceptors/package-interceptors/chain-with-local-map.bootstrap.ts',
      ),
      interceptorDeclarationFilePaths: [fixture(`${DECLARED}/missing.d.ts`)],
    });

    expect(result.interceptorDeclarations).toEqual([]);
    expect(result.diagnostics).toEqual([]);
    expect(wrapperOf(result, 'findOne')).toEqual({
      wrappedResultTypeSource: '{ envelope: Awaited<Result> }',
    });
  });

  it('behaves as before when no declarations path is given', () => {
    const result = analyzeControllers([fixture(PLAIN_CONTROLLER)]);

    expect(result.interceptorDeclarations).toEqual([]);
    expect(result.diagnostics).toEqual([]);
  });

  describe('invalid declarations', () => {
    const result = analyzeControllers([fixture(PLAIN_CONTROLLER)], {
      interceptorDeclarationFilePaths: [fixture(`${DECLARED}/invalid-declarations.d.ts`)],
    });

    it('keeps only the valid exported aliases', () => {
      expect(summarize(result.interceptorDeclarations)).toEqual([
        { name: 'ValidInterceptor', typeParameterCount: 1 },
      ]);
    });

    it.each([
      ['TooManyParametersInterceptor', 'declares 2 type parameters'],
      ['InterfaceInterceptor', 'exported interface'],
      ['ClassInterceptor', 'Only `type` aliases'],
      ['EnumInterceptor', 'Only `type` aliases'],
      ['functionInterceptor', 'Only `type` aliases'],
      ['invalid-declarations.d.ts', 'Only `type` aliases'],
      ['invalid-declarations.d.ts', 'Re-exports and export lists'],
      ['global', '`declare global`'],
      ['some-module', '`declare module`'],
    ])('reports %s', (subject, detail) => {
      const diagnostic = result.diagnostics.find(
        (candidate) =>
          candidate.controllerName.includes(subject) && candidate.detail.includes(detail),
      );

      expect(diagnostic).toMatchObject({
        code: 'invalid-interceptor-declaration',
        filePath: fixture(`${DECLARED}/invalid-declarations.d.ts`),
      });
      expect(diagnostic?.line).toBeGreaterThan(0);
    });

    it('reports nothing else', () => {
      expect(result.diagnostics).toHaveLength(9);
    });
  });
});

describe('matching declared interceptors', () => {
  it('matches the exported class name through an import alias', () => {
    const result = analyzeDeclared(
      'alias-import.bootstrap.ts',
      `${DECLARED}/alias-declarations.d.ts`,
    );

    expect(result.diagnostics).toEqual([]);
    expect(wrapperOf(result, 'findOne')).toEqual({
      wrappedResultTypeSource: `${reference('ClassSerializerInterceptor')}<Awaited<Result>>`,
      declaredInterceptors: ['ClassSerializerInterceptor'],
    });
  });

  it('wins over the shape-neutral rule for a package interceptor', () => {
    const result = analyzeDeclared('package-priority.bootstrap.ts');

    expect(result.diagnostics).toEqual([]);
    expect(wrapperOf(result, 'findOne')).toEqual({
      wrappedResultTypeSource: `${reference('ZodSerializerInterceptor')}<Awaited<Result>>`,
      declaredInterceptors: ['ZodSerializerInterceptor'],
    });
  });

  it('wins over local analysis, unsupported interceptors and unresolved imports', () => {
    const result = analyzeDeclared('priority.bootstrap.ts');

    expect(result.diagnostics).toEqual([]);
    expect(wrapperOf(result, 'findOne')).toEqual({
      wrappedResultTypeSource:
        `${reference('UnreadableInterceptor')}<${reference('MissingInterceptor')}` +
        `<${reference('EnvelopeInterceptor')}<Awaited<Result>>>>`,
      declaredInterceptors: ['UnreadableInterceptor', 'MissingInterceptor', 'EnvelopeInterceptor'],
    });
  });

  it('matches @UseInterceptors on a class and on a method, outermost first', () => {
    const result = analyzeControllers([fixture(`${DECLARED}/declared.controller.ts`)], {
      interceptorDeclarationFilePaths: [fixture(DECLARATIONS)],
    });

    expect(result.diagnostics).toEqual([]);
    expect(wrapperOf(result, 'list')).toEqual({
      wrappedResultTypeSource: `${reference('PagedInterceptor')}<Awaited<Result>>`,
      declaredInterceptors: ['PagedInterceptor'],
    });
    expect(wrapperOf(result, 'findOne')).toEqual({
      wrappedResultTypeSource: `${reference('PagedInterceptor')}<${reference('PagedInterceptor')}<Awaited<Result>>>`,
      declaredInterceptors: ['PagedInterceptor'],
    });
  });
});

describe('composing declared interceptors', () => {
  it('composes a declared alias, a package interceptor and a local map interceptor', () => {
    const result = analyzeDeclared('mixed.bootstrap.ts');

    expect(result.diagnostics).toEqual([]);
    expect(wrapperOf(result, 'findOne')).toEqual({
      wrappedResultTypeSource:
        `${reference('TransformInterceptor')}<{ envelope: ` +
        `${reference('PagedInterceptor')}<Awaited<Result>> }>`,
      declaredInterceptors: ['TransformInterceptor', 'PagedInterceptor'],
    });
  });

  it('lets a zero-parameter alias discard everything inside it', () => {
    const result = analyzeDeclared('health-over-envelope.bootstrap.ts');

    expect(result.diagnostics).toEqual([]);
    expect(wrapperOf(result, 'findOne')).toEqual({
      wrappedResultTypeSource: reference('HealthInterceptor'),
      declaredInterceptors: ['HealthInterceptor'],
    });
  });

  it('applies the outer alias to a zero-parameter alias without type arguments', () => {
    const result = analyzeDeclared('transform-over-health.bootstrap.ts');

    expect(wrapperOf(result, 'findOne')).toEqual({
      wrappedResultTypeSource: `${reference('TransformInterceptor')}<${reference('HealthInterceptor')}>`,
      declaredInterceptors: ['TransformInterceptor', 'HealthInterceptor'],
    });
  });
});

describe('unsupported interceptors next to declared ones', () => {
  it('turns an unsupported interceptor inside a known wrapper into unknown', () => {
    const result = analyzeDeclared('transform-over-unsupported.bootstrap.ts');

    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]).toMatchObject({
      code: 'unsupported-interceptor',
      controllerName: 'RetryingInterceptor',
    });
    expect(wrapperOf(result, 'findOne')).toEqual({
      wrappedResultTypeSource: `${reference('TransformInterceptor')}<unknown>`,
      declaredInterceptors: ['TransformInterceptor'],
    });
  });

  it('applies a zero-parameter alias outside an unsupported interceptor', () => {
    const result = analyzeDeclared('health-over-unsupported.bootstrap.ts');

    expect(result.diagnostics).toHaveLength(1);
    expect(wrapperOf(result, 'findOne')).toEqual({
      wrappedResultTypeSource: reference('HealthInterceptor'),
      declaredInterceptors: ['HealthInterceptor'],
    });
  });

  it('keeps unknown when the outermost interceptor is unsupported', () => {
    const result = analyzeDeclared('unsupported-over-transform.bootstrap.ts');

    expect(result.diagnostics).toHaveLength(1);
    expect(wrapperOf(result, 'findOne')).toEqual({ wrappedResultTypeSource: 'unknown' });
  });
});

describe('reading both interceptor declaration files', () => {
  const analyzeFiles = (fileNames: readonly string[], bootstrapName?: string) =>
    analyzeControllers([fixture(PLAIN_CONTROLLER)], {
      bootstrapFilePath:
        bootstrapName === undefined ? undefined : fixture(`${DECLARED}/${bootstrapName}`),
      interceptorDeclarationFilePaths: fileNames.map((name) => fixture(`${DECLARED}/${name}`)),
    });

  it('reads a nestbridge-env.d.ts on its own', () => {
    const result = analyzeFiles(['env/nestbridge-env.d.ts'], 'mixed.bootstrap.ts');

    expect(result.diagnostics).toEqual([]);
    expect(summarize(result.interceptorDeclarations)).toEqual([
      { name: 'TransformInterceptor', typeParameterCount: 1 },
      { name: 'PagedInterceptor', typeParameterCount: 1 },
    ]);
    expect(wrapperOf(result, 'findOne')?.declaredInterceptors).toEqual([
      'TransformInterceptor',
      'PagedInterceptor',
    ]);
  });

  it('uses the aliases of both files, in reading order', () => {
    const result = analyzeFiles(
      ['both/nestbridge.d.ts', 'both/nestbridge-env.d.ts'],
      'mixed.bootstrap.ts',
    );

    expect(result.diagnostics).toEqual([]);
    expect(result.interceptorDeclarations.map(({ name }) => name)).toEqual([
      'TransformInterceptor',
      'PagedInterceptor',
    ]);
    expect(result.interceptorDeclarations.map(({ filePath }) => filePath)).toEqual([
      fixture(`${DECLARED}/both/nestbridge.d.ts`),
      fixture(`${DECLARED}/both/nestbridge-env.d.ts`),
    ]);
    expect(wrapperOf(result, 'findOne')?.declaredInterceptors).toEqual([
      'TransformInterceptor',
      'PagedInterceptor',
    ]);
  });

  it('reports a name declared in both files at the second one and uses neither', () => {
    const result = analyzeFiles(
      ['duplicate/nestbridge.d.ts', 'duplicate/nestbridge-env.d.ts'],
      'mixed.bootstrap.ts',
    );

    const duplicate = result.diagnostics.find(
      ({ code }) => code === 'invalid-interceptor-declaration',
    );

    expect(duplicate).toMatchObject({
      controllerName: 'TransformInterceptor',
      filePath: fixture(`${DECLARED}/duplicate/nestbridge-env.d.ts`),
    });
    expect(duplicate?.detail).toContain('nestbridge.d.ts');
    expect(summarize(result.interceptorDeclarations)).toEqual([
      { name: 'PagedInterceptor', typeParameterCount: 1 },
    ]);
    expect(result.diagnostics.map(({ code }) => code).sort()).toEqual([
      'invalid-interceptor-declaration',
      'unsupported-interceptor',
    ]);
    expect(wrapperOf(result, 'findOne')).toEqual({ wrappedResultTypeSource: 'unknown' });
  });

  it('reports invalid declarations in each file at its own location', () => {
    const result = analyzeFiles(['both/invalid.d.ts', 'invalid-declarations.d.ts']);

    expect(new Set(result.diagnostics.map(({ filePath }) => filePath))).toEqual(
      new Set([
        fixture(`${DECLARED}/both/invalid.d.ts`),
        fixture(`${DECLARED}/invalid-declarations.d.ts`),
      ]),
    );
  });
});
