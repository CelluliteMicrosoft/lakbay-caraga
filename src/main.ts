import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { configureGlobalApp } from './common/app-setup';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);
  const logger = new Logger('Bootstrap');
  const isProduction = process.env.NODE_ENV === 'production';

  // Behind Render's proxy: use the real client IP for rate limiting and audit logs
  app.set('trust proxy', 1);

  // Request body size limit
  app.useBodyParser('json', { limit: '100kb' });
  app.useBodyParser('urlencoded', { limit: '100kb', extended: true });

  // --- Security headers (Helmet). Swagger UI needs inline scripts, so /api/docs gets a relaxed CSP. ---
  const strictHelmet = helmet();
  const defaultDirectives = helmet.contentSecurityPolicy.getDefaultDirectives();
  const docsHelmet = helmet({
    contentSecurityPolicy: {
      directives: {
        ...defaultDirectives,
        'script-src': ["'self'", "'unsafe-inline'"],
        // The default upgrade-insecure-requests breaks Swagger UI on plain-HTTP localhost
        'upgrade-insecure-requests': isProduction ? [] : null,
      },
    },
  });
  app.use((req: Request, res: Response, next: NextFunction) =>
    req.path.startsWith('/api/docs') ? docsHelmet(req, res, next) : strictHelmet(req, res, next),
  );

  // --- CORS: explicit allow-list from CORS_ORIGIN (comma-separated). Empty list = no cross-origin access. ---
  const allowedOrigins = (config.get<string>('CORS_ORIGIN') ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.enableCors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  });

  // Global prefix (/api), ValidationPipe, and the uniform error filter (shared with the e2e tests)
  configureGlobalApp(app);

  // --- Clean shutdown (SIGTERM from Render triggers PrismaService.onModuleDestroy) ---
  app.enableShutdownHooks();

  // --- Swagger at /api/docs ---
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Lakbay Caraga API')
    .setDescription(
      'RESTful API for Caraga Region (Region XIII) tourist destinations, curated tour packages, bookings, inquiries, and reviews.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  const port = Number(config.get<string>('PORT') ?? 3000);
  await app.listen(port, '0.0.0.0');
  logger.log(`API running on port ${port} | Swagger docs at /api/docs`);
}

bootstrap().catch((error: unknown) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start application:', error);
  process.exit(1);
});
