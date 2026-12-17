import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import * as fs from 'fs';
import { resolveUploadsDir } from './common/utils/uploads-path.util';
import { UploadsService } from './uploads/uploads.service';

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
  app.use(cookieParser());
  app.useBodyParser('json', { limit: '10mb' });
  app.useBodyParser('urlencoded', { limit: '10mb', extended: true });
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

  const uploadsService = app.get(UploadsService);
  const httpServer = app.getHttpAdapter().getInstance();
  httpServer.get(
    '/uploads/:key',
    async (req: Request, res: Response, next: NextFunction) => {
      try {
        const key = Array.isArray(req.params.key)
          ? req.params.key[0]
          : req.params.key;
        const media = key ? await uploadsService.findMediaByKey(key) : null;
        if (!media) {
          next();
          return;
        }
        res.setHeader('Content-Type', media.mimeType);
        res.setHeader('Content-Length', String(media.sizeBytes));
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.send(media.data);
      } catch {
        next();
      }
    },
  );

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
