import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { ConfigService } from '@nestjs/config';
import { fakeWhatsAppEnabled } from './app/modules/whatsapp/whatsapp.config';
import { setServers } from 'node:dns';
import { extname, resolve } from 'node:path';
import { AppModule } from './app/app.module';
import { configureApp } from './configure-app';

setServers(['1.1.1.1', '8.8.8.8']);

function serveClient(app: NestExpressApplication): void {
  const clientDirectory = resolve(process.cwd(), 'dist/apps/client');
  const clientIndex = resolve(clientDirectory, 'index.html');
  const apiPath = /^\/api(?:\/|$)/i;
  const ocrCdn = 'https://cdn.jsdelivr.net';

  // Keep the API headers from configureApp. The existing receipt scanner
  // needs a browser worker, WebAssembly, and its language files from jsDelivr.
  const clientPolicy = helmet.contentSecurityPolicy({
    directives: {
      scriptSrc: ["'self'", "'wasm-unsafe-eval'", ocrCdn],
      workerSrc: ["'self'", 'blob:'],
      connectSrc: ["'self'", ocrCdn],
      imgSrc: ["'self'", 'data:', 'blob:'],
    },
  });

  app.use((request: Request, response: Response, next: NextFunction) => {
    if (apiPath.test(request.path)) return next();
    return clientPolicy(request, response, next);
  });

  app.useStaticAssets(clientDirectory);

  app.use((request: Request, response: Response, next: NextFunction) => {
    if (
      apiPath.test(request.path) ||
      (request.method !== 'GET' && request.method !== 'HEAD') ||
      extname(request.path) ||
      !request.accepts('html')
    ) {
      return next();
    }

    return response.sendFile(clientIndex);
  });
}

const bootstrap = async (): Promise<void> => {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  if (process.env.SERVE_CLIENT === 'true') serveClient(app);
  const port = Number(process.env.PORT) || 3000;
  if (fakeWhatsAppEnabled(app.get(ConfigService))) {
    await app.listen(port, '127.0.0.1');
  } else {
    await app.listen(port);
  }
};

void bootstrap();
