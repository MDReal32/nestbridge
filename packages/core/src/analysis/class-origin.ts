import type { ResolvedTypeDeclaration } from './resolve-type-declaration';

export interface SourceClassOrigin {
  kind: 'source';
  resolved: ResolvedTypeDeclaration;
}

export interface PackageClassOrigin {
  kind: 'package';
  moduleSpecifierText: string;
}

export interface UnresolvedClassOrigin {
  kind: 'unresolved';
}

export type ClassOrigin = SourceClassOrigin | PackageClassOrigin | UnresolvedClassOrigin;
