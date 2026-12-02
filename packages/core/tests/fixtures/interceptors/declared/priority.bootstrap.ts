import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { map, retry } from 'rxjs';
import { MissingInterceptor } from './missing.interceptor';

@Injectable()
export class UnreadableInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(
      map((value) => ({ value })),
      retry(1),
    );
  }
}

@Injectable()
export class EnvelopeInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(map((value) => ({ envelope: value })));
  }
}

async function bootstrap() {
  const app = await NestFactory.create(class AppModule {});
  app.useGlobalInterceptors(
    new UnreadableInterceptor(),
    new MissingInterceptor(),
    new EnvelopeInterceptor(),
  );
  await app.listen(3000);
}

bootstrap();
