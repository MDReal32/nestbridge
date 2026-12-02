import type { Helper } from './helper';

type Hidden<T> = T;
interface HiddenShape {
  hidden: true;
}

export type TooManyParametersInterceptor<T, U> = { first: T; second: U };
export type ValidInterceptor<T> = Hidden<T>;
export interface InterfaceInterceptor {
  ok: true;
}
export class ClassInterceptor {}
export enum EnumInterceptor {
  Ready,
}
export function functionInterceptor(): void;
export const variableInterceptor: number;
export { Helper };

declare global {
  interface Window {
    nestbridge: true;
  }
}

declare module 'some-module' {
  export const value: number;
}
