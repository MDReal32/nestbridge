import type { Meta } from './meta';

type Version = Meta['version'];

export type TransformInterceptor<T> = { data: T; meta: { version: Version } };
export type HealthInterceptor = { ok: true };
export type LegacyInterceptor<T> = unknown;
export type EnvelopeInterceptor<T> = T;
export type UnreadableInterceptor<T> = { unreadable: T };
export type MissingInterceptor<T> = { missing: T };
export type PagedInterceptor<T> = { items: T; page: number };
export type ZodSerializerInterceptor<T> = T;
