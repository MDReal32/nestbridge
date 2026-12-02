import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { ClassSerializerInterceptor, Injectable } from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import { map, retry } from 'rxjs';
import { AppModule } from './app.module';

@Injectable()
export class RetryingInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(
      map((value) => ({ value })),
      retry(1),
    );
  }
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalInterceptors(
    new ClassSerializerInterceptor(app.get(Reflector)),
    new RetryingInterceptor(),
  );
  await app.listen(3000);
}

bootstrap();
