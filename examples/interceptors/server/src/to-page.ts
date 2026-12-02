import type { Page } from './page';

export const toPage = <T>(items: T): Page<T> => ({ items, page: 1 });
