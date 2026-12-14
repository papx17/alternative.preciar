import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as fs from 'fs';
import { resolveUploadsDir } from './common/utils/uploads-path.util';

export interface AppSetupResult {
  corsOrigins: string[] | boolean;
  uploadsDir: string;
}

export function parseCorsOrigins(raw?: string): string[] | boolean {
  const trimmed = raw?.trim();
  if (!trimmed || trimmed === '*') {
    return true;
  }

  const origins = trimmed
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  return origins.length > 0 ? origins : true;
}

export function configureApp(app: NestExpressApplication): AppSetupResult {
  app.setGlobalPrefix('api/v1');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  const configService = app.get(ConfigService);
  const corsOrigins = parseCorsOrigins(
    configService.get<string>('CORS_ORIGINS'),
  );
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  const uploadsDir = resolveUploadsDir();
  fs.mkdirSync(uploadsDir, { recursive: true });
  app.useStaticAssets(uploadsDir, { prefix: '/uploads/' });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Preciar API')
    .setDescription('Preciar Phase 1 Collaborative Price Comparison REST API')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    customSiteTitle: 'Preciar API Docs',
  });

  return { corsOrigins, uploadsDir };
}
