import { declaredInterceptorReference } from '../models/declared-interceptor-reference';
import {
  UNRESOLVED_WRAPPED_RESULT_TYPE_SOURCE,
  WRAPPED_RESULT_SUBSTITUTION,
} from '../models/response-wrapper-substitution';
import type { ChainLink, ShapeChainLink } from './chain-link';
import { synthesizeGenericObjectType } from './synthesize-generic-object-type';

const applyShape = (typeSource: string, link: ShapeChainLink) => {
  let composed = typeSource;

  for (const operation of link.shape.operations) {
    const synthesis = synthesizeGenericObjectType(
      operation.returnExpression,
      operation.parameterName,
      composed,
    );

    if (!synthesis.ok) {
      throw new Error(
        `[nestbridge] An interceptor shape that was validated can no longer be typed: ${synthesis.reason}`,
      );
    }

    composed = synthesis.typeSource;
  }

  return composed;
};

/**
 * `links` run outermost first, so the type is built from the innermost interceptor outward,
 * starting at the awaited server result. A declared alias with one type parameter wraps what is
 * inside it, one with none replaces it, and an interceptor nobody can read turns what is inside
 * it into `unknown`. Returns `undefined` when no interceptor changes the shape.
 */
export const composeWrapperTypeSource = (links: readonly ChainLink[]) => {
  let typeSource = WRAPPED_RESULT_SUBSTITUTION;
  let declaredInterceptors: string[] = [];

  for (const link of [...links].reverse()) {
    if (link.kind === 'shape') {
      typeSource = applyShape(typeSource, link);
      continue;
    }

    if (link.kind === 'unknown') {
      typeSource = UNRESOLVED_WRAPPED_RESULT_TYPE_SOURCE;
      declaredInterceptors = [];
      continue;
    }

    const { name, typeParameterCount } = link.declaration;
    const reference = declaredInterceptorReference(name);

    if (typeParameterCount === 0) {
      declaredInterceptors = [];
    }

    typeSource = typeParameterCount === 0 ? reference : `${reference}<${typeSource}>`;
    declaredInterceptors = [name, ...declaredInterceptors];
  }

  if (typeSource === WRAPPED_RESULT_SUBSTITUTION) {
    return undefined;
  }

  const uniqueDeclaredInterceptors = [...new Set(declaredInterceptors)];

  return uniqueDeclaredInterceptors.length === 0
    ? { wrappedResultTypeSource: typeSource }
    : { wrappedResultTypeSource: typeSource, declaredInterceptors: uniqueDeclaredInterceptors };
};
