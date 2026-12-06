import { AuthModule } from './modules/auth/auth.module';
import { validateAuthEnvironment } from './modules/auth/auth.config';
import { APP_FILTER } from '@nestjs/core';
import { ApiExceptionFilter } from './common/filters/api-exception.filter';
import { Module, OnApplicationBootstrap } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule, InjectConnection } from '@nestjs/mongoose';
import { mongo, Connection } from 'mongoose';
import { MembersModule } from './modules/members/members.module';
import { ChargesModule } from './modules/charges/charges.module';
import { GuestsModule } from './modules/guests/guests.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { HistoryModule } from './modules/history/history.module';

// Validate configuration before Mongoose can attempt a connection.
const databaseUri = (configService: ConfigService): string => {
  const isTest = configService.get<string>('NODE_ENV') === 'test';
  const key = isTest ? 'TEST_MONGODB_URI' : 'MONGODB_URI';
  const uri = configService.get<string>(key)?.trim() ?? '';

  const getDatabaseName = (value: string, variable: string): string => {
    try {
      if (!value) {
        throw new Error('Missing URI');
      }
      // The constructor parses options only; do not call connect().
      return new mongo.MongoClient(value).options.dbName;
    } catch {
      throw new Error(`${variable} must be a valid MongoDB connection URI.`);
    }
  };
  const selectedDatabase = getDatabaseName(uri, key);

  if (isTest) {
    const developmentUri = configService.get<string>('MONGODB_URI')?.trim();
    const developmentDatabase = developmentUri
      ? getDatabaseName(developmentUri, 'MONGODB_URI')
      : '';
    const testDatabase = selectedDatabase;

    if (
      !/^[a-zA-Z0-9_-]+_test$/.test(testDatabase) ||
      testDatabase === developmentDatabase
    ) {
      throw new Error(
        'TEST_MONGODB_URI must select an explicit database ending in _test, different from the development database.',
      );
    }
  }

  return uri;
};

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: 'apps/server/.env',
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        validateAuthEnvironment(Object.fromEntries(['NODE_ENV', 'ADMIN_USERNAME', 'ADMIN_PASSWORD_HASH', 'APP_ORIGIN', 'AUTH_ALLOW_INSECURE_COOKIE'].map(key => [key, configService.get(key)])));
        return ({
        uri: databaseUri(configService),
        // Provision collections/indexes separately; startup must not mutate a database.
        autoCreate: false,
        autoIndex: false,
      });
      },
    }),
    AuthModule,
    MembersModule,
    ChargesModule,
    GuestsModule,
    ExpensesModule,
    DashboardModule,
    HistoryModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_FILTER, useClass: ApiExceptionFilter }],
})
export class AppModule implements OnApplicationBootstrap {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async onApplicationBootstrap(): Promise<void> {
    try {
      // Read-only capability check: never initialize or modify database topology.
      const hello = await this.connection.db?.admin().command({ hello: 1 });
      if (!hello?.setName || hello.isWritablePrimary !== true ||
          typeof hello.logicalSessionTimeoutMinutes !== 'number') {
        throw new Error('Unsupported topology');
      }
    } catch {
      throw new Error('Financial operations require a writable MongoDB replica set with session support.');
    }
  }
}
