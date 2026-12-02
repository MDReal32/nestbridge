import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { MissingInterceptor } from './missing.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalInterceptors(new MissingInterceptor());
  await app.listen(3000);
}

bootstrap();
