import { ClassSerializerInterceptor as Serializer } from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';

async function bootstrap() {
  const app = await NestFactory.create(class AppModule {});
  app.useGlobalInterceptors(new Serializer(app.get(Reflector)));
  await app.listen(3000);
}

bootstrap();
