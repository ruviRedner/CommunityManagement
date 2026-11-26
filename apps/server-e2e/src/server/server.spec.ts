import { Test, TestingModule } from '@nestjs/testing';
import { getConnectionToken } from '@nestjs/mongoose';
import { Connection, mongo } from 'mongoose';
import { MongoMemoryServer, MongoMemoryReplSet } from 'mongodb-memory-server-core';
import { existsSync } from 'node:fs';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ChildProcess } from 'node:child_process';
import { createConnection } from 'node:net';
import { startTestApp } from '../support/test-setup';

const portIsClosed = (port: number): Promise<boolean> => new Promise((resolve) => {
  const socket = createConnection({ host: '127.0.0.1', port });
  socket.setTimeout(2000);
  socket.once('connect', () => { socket.destroy(); resolve(false); });
  socket.once('error', (error: NodeJS.ErrnoException) => {
    socket.destroy(); resolve(error.code === 'ECONNREFUSED');
  });
  socket.once('timeout', () => { socket.destroy(); resolve(false); });
});

describe('owned backend test infrastructure', () => {
  let fixture: Awaited<ReturnType<typeof startTestApp>>;
  const originalDevelopment = process.env.MONGODB_URI;
  const originalTest = process.env.TEST_MONGODB_URI;

  beforeAll(async () => {
    process.env.MONGODB_URI = 'mongodb://external.invalid:27017/development';
    process.env.TEST_MONGODB_URI = 'mongodb://external.invalid:27017/external_test';
    fixture = await startTestApp();
  });
  afterAll(async () => {
    try {
      if (fixture) {
        await fixture.stop();
        expect(existsSync(fixture.ownedDirectory)).toBe(false);
        expect(await portIsClosed(fixture.httpPort)).toBe(true);
        expect(await portIsClosed(fixture.databasePort)).toBe(true);
      }
    } finally {
      if (originalDevelopment === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = originalDevelopment;
      if (originalTest === undefined) delete process.env.TEST_MONGODB_URI;
      else process.env.TEST_MONGODB_URI = originalTest;
    }
  });

  it('uses a generated test database instead of external configuration', () => {
    expect(fixture.dbName).toMatch(/^community_[a-f0-9]+_test$/);
    expect(fixture.replicaSetName).toMatch(/^rs_[a-f0-9]+$/);
    expect(process.env.TEST_MONGODB_URI).toContain(`replicaSet=${fixture.replicaSetName}`);
    expect(process.env.MONGODB_URI).toBe('');
    expect(process.env.TEST_MONGODB_URI).toContain(`127.0.0.1:${fixture.databasePort}`);
  });
  it('authenticates through HTTP without permitting anonymous access', async () => {
    expect((await fixture.anonymous.get('/api', { validateStatus: () => true })).status).toBe(401);
    expect((await fixture.api.get('/api/auth/session')).data.username).toBe(fixture.credentials.username);
  });
  it('serves the API greeting', async () => {
    const response = await fixture.api.get('/api');
    expect(response.status).toBe(200);
    expect(response.data).toEqual({ message: 'Hello API' });
  });
  it('starts with an empty financial summary', async () => {
    expect((await fixture.api.get('/api/dashboard/summary')).data).toEqual({
      balance: 0, openDebts: 0, paidIncome: 0, expenses: 0, membersCount: 0,
    });
  });
  it('persists one synthetic member through the API', async () => {
    const input = { firstName: 'Test', lastName: 'Member', phone: '0501234567' };
    const created = await fixture.api.post('/api/members', input);
    expect(created.status).toBe(201);
    const members = (await fixture.api.get('/api/members')).data;
    expect(members).toHaveLength(1);
    expect(members[0]).toMatchObject({ ...input, _id: created.data._id });
  });
});

it('cleans up its database after partial startup failure', async () => {
  let port = 0;
  await expect(startTestApp((ownedPort) => {
    port = ownedPort;
    throw new Error('Simulated startup failure');
  })).rejects.toThrow('Simulated startup failure');
  expect(port).toBeGreaterThan(0);
  expect(await portIsClosed(port)).toBe(true);
});


describe('failure-path resource ownership', () => {
  let directory: string;
  let port: number | undefined;
  let child: ChildProcess | undefined;
  let startSpy: jest.SpyInstance;
  let closeSpy: jest.SpyInstance;
  const originalStart = MongoMemoryServer.prototype.start;

  beforeEach(() => {
    directory = '';
    port = undefined;
    child = undefined;
    startSpy = jest.spyOn(MongoMemoryServer.prototype, 'start').mockImplementation(async function (
      this: MongoMemoryServer,
    ) {
      directory = this.opts.instance?.dbPath ?? '';
      await originalStart.call(this);
      port = this.instanceInfo?.port;
      child = this.instanceInfo?.instance.mongodProcess;
    });
    closeSpy = jest.spyOn(mongo.MongoClient.prototype, 'close');
  });
  afterEach(() => jest.restoreAllMocks());

  const expectOwnedResourcesRemoved = async () => {
    expect(directory).not.toBe('');
    expect(existsSync(directory)).toBe(false);
    if (port !== undefined) expect(await portIsClosed(port)).toBe(true);
    if (child) expect(child.exitCode !== null || child.signalCode !== null).toBe(true);
  };

  it('cleans its directory when MongoDB startup rejects before launching', async () => {
    startSpy.mockImplementationOnce(async function (this: MongoMemoryServer) {
      directory = this.opts.instance?.dbPath ?? '';
      throw new Error('Injected MongoDB startup failure');
    });
    await expect(startTestApp()).rejects.toThrow('Injected MongoDB startup failure');
    await expectOwnedResourcesRemoved();
  });

  it('stops an owned MongoDB process when startup rejects after launching', async () => {
    startSpy.mockImplementationOnce(async function (this: MongoMemoryServer) {
      directory = this.opts.instance?.dbPath ?? '';
      await originalStart.call(this);
      port = this.instanceInfo?.port;
      child = this.instanceInfo?.instance.mongodProcess;
      // Model the library failure path, which stops but deliberately retains data.
      await this.stop({ doCleanup: false, force: false });
      throw new Error('Injected late MongoDB startup failure');
    });
    await expect(startTestApp()).rejects.toThrow('Injected late MongoDB startup failure');
    expect(child).toBeDefined();
    await expectOwnedResourcesRemoved();
  });

  it('cleans up after replica-set initialization rejects with an owned member running', async () => {
    // Narrow access to the library's protected startup boundary for fault injection.
    const startup = MongoMemoryReplSet.prototype as unknown as { initAllServers(): Promise<void> };
    const original = startup.initAllServers;
    jest.spyOn(startup, 'initAllServers').mockImplementationOnce(async function (this: MongoMemoryReplSet) {
      await original.call(this);
      throw new Error('Injected replica-set initialization failure');
    });
    await expect(startTestApp()).rejects.toThrow('Injected replica-set initialization failure');
    expect(child).toBeDefined();
    await expectOwnedResourcesRemoved();
  });

  it('rejects an owned standalone database with a sanitized startup error and cleans up', async () => {
    await expect(startTestApp(undefined, 'standalone')).rejects.toThrow(
      'Financial operations require a writable MongoDB replica set with session support.',
    );
    await expectOwnedResourcesRemoved();
  });

  it('closes the compiled module when creating the Nest application fails', async () => {
    let connection: Connection | undefined;
    const moduleClose = jest.spyOn(TestingModule.prototype, 'close');
    jest.spyOn(TestingModule.prototype, 'createNestApplication').mockImplementationOnce(function (
      this: TestingModule,
    ) {
      connection = this.get<Connection>(getConnectionToken());
      expect(connection.readyState).toBe(1);
      throw new Error('Injected Nest application creation failure');
    });
    await expect(startTestApp()).rejects.toThrow('Injected Nest application creation failure');
    expect(moduleClose).toHaveBeenCalledTimes(1);
    expect(connection?.readyState).toBe(0);
    expect(closeSpy).toHaveBeenCalled();
    await expectOwnedResourcesRemoved();
  });

  it('closes connected clients when compilation rejects before returning its module', async () => {
    let connectedClient: mongo.MongoClient | undefined;
    const originalBuilder = Test.createTestingModule;
    jest.spyOn(Test, 'createTestingModule').mockImplementationOnce((metadata) => {
      const builder = originalBuilder.call(Test, metadata);
      const compile = builder.compile.bind(builder);
      jest.spyOn(builder, 'compile').mockImplementationOnce(async () => {
        const compiled: TestingModule = await compile();
        const connection = compiled.get<Connection>(getConnectionToken());
        expect(connection.readyState).toBe(1);
        connectedClient = connection.getClient();
        throw new Error('Injected compilation failure after connecting');
      });
      return builder;
    });
    await expect(startTestApp()).rejects.toThrow('Injected compilation failure after connecting');
    expect(connectedClient).toBeDefined();
    expect(closeSpy.mock.contexts).toContain(connectedClient);
    await expectOwnedResourcesRemoved();
  });

  it('cleans owned resources when fixture HTTP authentication fails', async () => {
    // Failure injection only; normal fixtures always authenticate through real HTTP.
    // eslint-disable-next-line @nx/enforce-module-boundaries
    const { AuthService } = await import('../../../server/src/app/modules/auth/auth.service.js');
    jest.spyOn(AuthService.prototype, 'login').mockRejectedValueOnce(new Error('Injected test login failure'));
    const before = { ...process.env };
    await expect(startTestApp()).rejects.toThrow('Request failed with status code 500');
    await expectOwnedResourcesRemoved();
    expect(closeSpy).toHaveBeenCalled();
    expect({ ...process.env }).toEqual(before);
  });

  it('preserves unrelated temporary data and restores configuration on failure', async () => {
    const unrelated = await mkdtemp(join(tmpdir(), 'community-sentinel-'));
    const sentinel = join(unrelated, 'keep.txt');
    const before = { ...process.env };
    try {
      await writeFile(sentinel, 'owned by another fixture');
      await expect(startTestApp(() => { throw new Error('Injected failure'); }))
        .rejects.toThrow('Injected failure');
      expect(await readFile(sentinel, 'utf8')).toBe('owned by another fixture');
      expect({ ...process.env }).toEqual(before);
      await expectOwnedResourcesRemoved();
    } finally {
      // Remove only the sentinel directory allocated by this individual test.
      await rm(unrelated, { recursive: true, force: true });
    }
  });
});
