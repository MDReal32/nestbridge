import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { ClassSerializerInterceptor, Injectable } from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import { map } from 'rxjs';
import { PagedInterceptor, TransformInterceptor } from './declared-only';

@Injectable()
export class LocalEnvelopeInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler) {
    return next.handle().pipe(map((value) => ({ envelope: value })));
  }
}

async function bootstrap() {
  const app = await NestFactory.create(class AppModule {});
  app.useGlobalInterceptors(
    new TransformInterceptor(),
    new ClassSerializerInterceptor(app.get(Reflector)),
    new LocalEnvelopeInterceptor(),
    new PagedInterceptor(),
  );
  await app.listen(3000);
}

bootstrap();
