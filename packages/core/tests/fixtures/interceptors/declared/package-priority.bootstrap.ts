import { NestFactory } from '@nestjs/core';
import { ZodSerializerInterceptor } from 'nestjs-zod';

async function bootstrap() {
  const app = await NestFactory.create(class AppModule {});
  app.useGlobalInterceptors(new ZodSerializerInterceptor());
  await app.listen(3000);
}

bootstrap();
