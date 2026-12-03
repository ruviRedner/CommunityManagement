import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getConnectionToken } from '@nestjs/mongoose';
import { Connection, mongo } from 'mongoose';
import { MongoMemoryServer, MongoMemoryReplSet } from 'mongodb-memory-server-core';
import axios from 'axios';
import { randomUUID } from 'node:crypto';
import { resolve, join } from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import type { AddressInfo } from 'node:net';

export async function startTestApp(afterDatabaseStart?: (port: number) => void, topology: 'replicaSet' | 'standalone' = 'replicaSet') {
  const savedEnvironment = { ...process.env };
  const dbName = `community_${randomUUID().replace(/-/g, '')}_test`;
  let database: MongoMemoryServer | MongoMemoryReplSet | undefined;
  const replicaSetName = `rs_${randomUUID().replace(/-/g, '')}`;
  let app: INestApplication | undefined;
  let module: TestingModule | undefined;
  let ownedDirectory: string | undefined;
  const ownedClients = new Set<mongo.MongoClient>();
  let stopped = false;
  let connectGuard: jest.SpyInstance | undefined;
  const restoreEnvironment = () => {
    for (const key of Object.keys(process.env)) {
      if (!(key in savedEnvironment)) delete process.env[key];
    }
    Object.assign(process.env, savedEnvironment);
  };
  const stop = async () => {
    if (stopped) return;
    stopped = true;
    const failures: unknown[] = [];
    const attempt = async (cleanup: () => Promise<unknown>) => {
      try { await cleanup(); } catch (error) { failures.push(error); }
    };
    try {
      if (app) await attempt(() => app.close());
      else if (module) await attempt(() => module.close());
      // Compilation can fail before it returns a TestingModule. These clients
      // were admitted by the ownership guard, so they are still ours to close.
      for (const client of ownedClients) await attempt(() => client.close());
      let databaseStopped = !database;
      await attempt(async () => {
        const result = await database?.stop({ doCleanup: false, force: false });
        if (database instanceof MongoMemoryReplSet && result === false) {
          throw new Error('Owned replica set did not stop');
        }
        const servers = database instanceof MongoMemoryReplSet ? database.servers : database ? [database] : [];
        for (const server of servers) {
          if (server.instanceInfo) await server.cleanup({ doCleanup: true, force: false });
        }
        databaseStopped = true;
      });
      // This exact directory was created by this invocation, never supplied by
      // configuration. Do not remove it if stopping its process failed.
      if (ownedDirectory && databaseStopped) {
        await attempt(() => rm(ownedDirectory, { recursive: true, force: true }));
      }
    } finally {
      connectGuard?.mockRestore();
      restoreEnvironment();
    }
    if (failures.length) throw Object.assign(new Error('Owned test resource cleanup failed'), { errors: failures });
  };

  try {
    // Do not let external MongoMemoryServer settings select a binary or endpoint.
    for (const key of Object.keys(process.env)) {
      if (key.startsWith('MONGOMS_')) delete process.env[key];
    }
    process.env.NODE_ENV = 'test';
    process.env.WHATSAPP_REMINDER_MODE = '';
    process.env.ADMIN_USERNAME = `test_${randomUUID().replace(/-/g, '')}`;
    const password = randomUUID() + randomUUID();
    // eslint-disable-next-line @nx/enforce-module-boundaries
    const { hashPassword } = await import('../../../server/src/app/modules/auth/password.js');
    process.env.ADMIN_PASSWORD_HASH = await hashPassword(password);
    process.env.APP_ORIGIN = 'http://127.0.0.1:4201';
    process.env.AUTH_ALLOW_INSECURE_COOKIE = 'true';
    process.env.MONGODB_URI = '';
    process.env.TEST_MONGODB_URI = '';
    ownedDirectory = await mkdtemp(join(tmpdir(), 'community-e2e-'));
    const binary = {
      version: '8.0.17',
      downloadDir: resolve('node_modules/.cache/mongodb-binaries'),
    };
    database = topology === 'standalone'
      ? new MongoMemoryServer({ binary, instance: { ip: '127.0.0.1', dbName, dbPath: ownedDirectory } })
      : new MongoMemoryReplSet({
          binary,
          instanceOpts: [{ dbPath: ownedDirectory }],
          replSet: { count: 1, ip: '127.0.0.1', dbName, name: replicaSetName, storageEngine: 'wiredTiger' },
        });
    await database.start();
    const uri = database.getUri(dbName);
    const parsed = new URL(uri);
    if (topology === 'replicaSet' && parsed.searchParams.get('replicaSet') !== replicaSetName) {
      throw new Error('Unexpected owned replica set');
    }
    if (parsed.hostname !== '127.0.0.1' || parsed.pathname !== `/${dbName}`) {
      throw new Error('Refusing a database not owned by this test suite');
    }
    const databasePort = Number(parsed.port);
    process.env.TEST_MONGODB_URI = uri;
    afterDatabaseStart?.(databasePort);

    const originalConnect = mongo.MongoClient.prototype.connect;
    connectGuard = jest.spyOn(mongo.MongoClient.prototype, 'connect').mockImplementation(function (
      this: mongo.MongoClient,
    ) {
      const hosts = this.options.hosts;
      if (this.options.dbName !== dbName || hosts.length !== 1 ||
          hosts[0].toString() !== `127.0.0.1:${databasePort}`) {
        throw new Error('Refusing a connection outside the owned test database');
      }
      ownedClients.add(this);
      return originalConnect.call(this);
    });

    // Import only after replacing externally supplied database configuration.
    // Integration tests deliberately bootstrap the application under test.
    // eslint-disable-next-line @nx/enforce-module-boundaries
    const { AppModule } = await import('../../../server/src/app/app.module.js');
    module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication({ logger: false });
    // eslint-disable-next-line @nx/enforce-module-boundaries
    const { configureApp } = await import('../../../server/src/configure-app.js');
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address() as AddressInfo;
    const connection = app.get<Connection>(getConnectionToken());
    if (connection.name !== dbName || connection.host !== '127.0.0.1' ||
        connection.port !== databasePort) {
      throw new Error('Unexpected active database connection');
    }
    const hello = await connection.db?.admin().command({ hello: 1 });
    if (hello?.setName !== replicaSetName || hello.isWritablePrimary !== true) {
      throw new Error('Unexpected active test replica set');
    }
    // Finish model/index initialization before concurrent transaction tests begin.
    for (const model of Object.values(connection.models)) {
      await model.createCollection();
      await model.createIndexes();
    }
    const anonymous = axios.create({ baseURL: `http://127.0.0.1:${address.port}`, proxy: false });
    const loginHeaders = { Origin: process.env.APP_ORIGIN, 'X-Requested-With': 'CommunityManagement' };
    const credentials = { username: process.env.ADMIN_USERNAME, password };
    const login = await anonymous.post('/api/auth/login', credentials, { headers: loginHeaders });
    const cookie = login.headers['set-cookie']?.[0]?.split(';')[0];
    if (!cookie || typeof login.data.csrfToken !== 'string') throw new Error('Owned test authentication failed');
    return {
      anonymous, credentials, loginHeaders, cookie, csrfToken: login.data.csrfToken,
      app,
      replicaSetName,
      api: axios.create({ baseURL: `http://127.0.0.1:${address.port}`, proxy: false, headers: { ...loginHeaders, Cookie: cookie, 'X-CSRF-Token': login.data.csrfToken } }),
      dbName,
      databasePort,
      httpPort: address.port,
      ownedDirectory,
      stop,
    };
  } catch (error) {
    try { await stop(); } catch (cleanupError) {
      throw Object.assign(new Error('Test startup and cleanup failed'), { errors: [error, cleanupError] });
    }
    throw error;
  }
}
