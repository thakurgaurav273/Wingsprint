import {
  ClassSerializerInterceptor,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import helmet from 'helmet';
import {
  AllExceptionsFilter,
  REQUEST_ID_HEADER,
  requestIdMiddleware,
} from './common/http-exception.filter';

export const API_PREFIX = 'api/v1';

/**
 * Cross-cutting HTTP configuration. Shared by main.ts and the e2e tests so
 * tests exercise exactly the production pipeline.
 */
export function configureApp(app: INestApplication) {
  const config = app.get(ConfigService);
  const origins = config
    .getOrThrow<string>('CORS_ORIGINS')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(requestIdMiddleware);
  app.use(helmet());
  app.enableCors({
    origin: origins,
    credentials: true,
    exposedHeaders: [REQUEST_ID_HEADER],
  });
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
  app.enableShutdownHooks();
  return app;
}
