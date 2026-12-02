import type { InterceptorDeclaration } from '../models/interceptor-declaration';
import type { InterceptorShape } from './interceptor-shape';

export interface ShapeChainLink {
  kind: 'shape';
  shape: InterceptorShape;
}

export interface DeclaredChainLink {
  kind: 'declared';
  declaration: InterceptorDeclaration;
}

export interface UnknownChainLink {
  kind: 'unknown';
}

/**
 * What one interceptor of a route's chain does to the response: a shape read from its source, a
 * shape the user declared in its interceptor declaration files, or something nobody can know.
 */
export type ChainLink = ShapeChainLink | DeclaredChainLink | UnknownChainLink;
