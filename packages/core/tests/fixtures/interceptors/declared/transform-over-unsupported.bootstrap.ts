import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { map, retry } from 'rxjs';

@Injectable()
export class RetryingInterceptor implements NestInterceptor {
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

@Injectable()
export class TransformInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(map((value) => ({ data: value })));
  }
}

@Injectable()
export class HealthInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle();
  }
}

async function bootstrap() {
  const app = await NestFactory.create(class AppModule {});
  app.useGlobalInterceptors(new TransformInterceptor(), new RetryingInterceptor());
  await app.listen(3000);
}

bootstrap();
