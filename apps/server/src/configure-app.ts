import { INestApplication, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';
import compression from 'compression';
import { AuthService } from './app/modules/auth/auth.service';

/** Shared HTTP boundary; no listeners, database provisioning, or Swagger routes. */
export function configureApp(app: INestApplication): void {
  const { origin } = app.get(AuthService).config;
  app.use(helmet());
  app.use(compression());
  app.use((_request, response, next) => { response.setHeader('Cache-Control', 'no-store'); next(); });
  app.enableCors({ origin, credentials: true, methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'], allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Requested-With'] });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
}
