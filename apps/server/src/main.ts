import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import compression from 'compression';
import helmet from 'helmet';
import { setServers } from 'node:dns';
import { AppModule } from './app/app.module';
setServers (['1.1.1.1', '8.8.8.8']);
const API_PREFIX = 'api';
const SWAGGER_PATH = 'api/docs';
const DEFAULT_PORT = 3000;

const bootstrap = async (): Promise<void> => {
  const app = await NestFactory.create(AppModule);

  app.use(helmet());
  app.use(compression());

  app.enableCors({
    origin: true,
    credentials: true,
  });

  app.setGlobalPrefix(API_PREFIX);

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Community Management API')
    .setDescription('API for managing community finances')
    .setVersion('1.0')
    .build();

  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);

  SwaggerModule.setup(SWAGGER_PATH, app, swaggerDocument);

  const port = Number(process.env.PORT) || DEFAULT_PORT;

  await app.listen(port);

  console.log(`Server running on http://localhost:${port}/${API_PREFIX}`);
  console.log(`Swagger available on http://localhost:${port}/${SWAGGER_PATH}`);
};

void bootstrap();
