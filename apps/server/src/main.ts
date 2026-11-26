import { NestFactory } from '@nestjs/core';
import { setServers } from 'node:dns';
import { AppModule } from './app/app.module';
import { configureApp } from './configure-app';
setServers(['1.1.1.1', '8.8.8.8']);
const bootstrap = async (): Promise<void> => {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  await app.listen(Number(process.env.PORT) || 3000);
};
void bootstrap();
