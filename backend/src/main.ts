import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import * as cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import * as fs from 'fs';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { AUTH_COOKIE_NAME } from './auth/auth-cookie.util';
import { getRequiredJwtSecret } from './auth/jwt.config';
import { getUploadsRoot } from './common/multer.config';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const configService = app.get(ConfigService);
  getRequiredJwtSecret(configService.get<string>('JWT_SECRET'));

  // Confia no proxy reverso (Railway) para identificar corretamente o IP real do cliente no rate limit e cookies Secure
  app.set('trust proxy', 1);

  app.use(
    helmet({
      // Permite que o frontend carregue blobs/imagens autenticadas de /api/uploads quando em subdomínio separado
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(cookieParser());

  // Proteção anti-CSRF para requisições mutáveis autenticadas via cookie HttpOnly:
  // formulários HTML cross-site não conseguem enviar headers customizados sem preflight CORS.
  app.use((req: Request, res: Response, next: NextFunction) => {
    const method = req.method.toUpperCase();
    const isMutating =
      method === 'POST' ||
      method === 'PUT' ||
      method === 'PATCH' ||
      method === 'DELETE';

    if (
      isMutating &&
      req.cookies?.[AUTH_COOKIE_NAME] &&
      !req.headers.authorization
    ) {
      const requestedWith = req.headers['x-requested-with'];
      if (requestedWith !== 'XMLHttpRequest') {
        return res.status(403).json({
          statusCode: 403,
          message: 'Requisição bloqueada pela proteção anti-CSRF.',
        });
      }
    }

    return next();
  });

  app.setGlobalPrefix('api');

  const isProduction = process.env.NODE_ENV === 'production';
  const configuredOrigins = (process.env.FRONTEND_URL || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (isProduction && configuredOrigins.length === 0) {
    logger.warn(
      'FRONTEND_URL não configurada em produção — requisições CORS cross-origin serão bloqueadas.',
    );
  }

  app.enableCors({
    origin: (origin, callback) => {
      // Requisições same-origin ou sem header Origin (ex.: healthchecks, server-to-server)
      if (!origin) {
        return callback(null, true);
      }

      const normalized = origin.replace(/\/+$/, '');

      if (configuredOrigins.length > 0) {
        if (configuredOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new Error('Origem não permitida pela política de CORS.'));
      }

      // Sem FRONTEND_URL configurada: permite apenas localhost em desenvolvimento
      if (
        !isProduction &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)
      ) {
        return callback(null, true);
      }

      return callback(new Error('Origem não permitida pela política de CORS.'));
    },
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  // Encerramento gracioso (libera conexões MySQL suavemente no SIGTERM do Railway)
  app.enableShutdownHooks();

  const uploadsRoot = getUploadsRoot();
  fs.mkdirSync(uploadsRoot, { recursive: true });

  const port = Number(process.env.PORT) || 3001;
  await app.listen(port, '0.0.0.0');
  console.log(`Quase Milionários API rodando em http://0.0.0.0:${port}/api`);
}

bootstrap();
