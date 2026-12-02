import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import { map } from 'rxjs';
import type { Page } from './page';
import { toPage } from './to-page';

@Injectable()
export class PaginationInterceptor<T> implements NestInterceptor<T, Page<T>> {
  intercept(_context: ExecutionContext, next: CallHandler<T>) {
    return next.handle().pipe(map((value) => toPage(value)));
  }
}
