import { spawn } from 'node:child_process';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { existsSync } from 'node:fs';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import mongoose from 'mongoose';

const apiPort = 4311;
const clientPort = 4310;
const origin = `http://127.0.0.1:${clientPort}`;
const server = 'dist/apps/server/main.js';
if (!existsSync(server))
  throw new Error(
    'Build the development server before starting the WhatsApp demo.',
  );

const username = 'whatsapp-demo';
const password = 'synthetic-whatsapp-demo';
const salt = randomBytes(16);
const key = scryptSync(password, salt, 32, {
  N: 32768,
  r: 8,
  p: 3,
  maxmem: 64 * 1024 * 1024,
});
const dbName = `whatsapp_demo_${randomUUID().replaceAll('-', '')}`;
const replica = new MongoMemoryReplSet({
  binary: {
    version: '8.0.17',
    downloadDir: 'node_modules/.cache/mongodb-binaries',
  },
  replSet: { count: 1, ip: '127.0.0.1', dbName, storageEngine: 'wiredTiger' },
});

const children = [];
let stop;
const stopped = new Promise((resolve) => {
  stop = resolve;
});
process.once('SIGINT', () => stop());
process.once('SIGTERM', () => stop());

function launch(args, environment) {
  const child = spawn(process.execPath, args, {
    env: { ...process.env, ...environment },
    stdio: 'inherit',
  });
  const exit = new Promise((resolve) => {
    child.once('error', (error) => {
      console.error(error.message);
      process.exitCode = 1;
      stop();
      resolve();
    });
    child.once('exit', (code) => {
      if (code) process.exitCode = code;
      stop();
      resolve();
    });
  });
  children.push({ child, exit });
}

try {
  await replica.start();
  const uri = replica.getUri(dbName);
  const address = new URL(uri);
  if (address.hostname !== '127.0.0.1' || address.pathname !== `/${dbName}`) {
    throw new Error('Expected an owned loopback database.');
  }
  const client = new mongoose.mongo.MongoClient(uri);
  try {
    await client.connect();
    const db = client.db(dbName);
    for (const name of [
      'members',
      'guests',
      'charges',
      'expenses',
      'history',
      'whatsapp_reminder_attempts',
    ]) {
      await db.createCollection(name);
    }
    await db
      .collection('whatsapp_reminder_attempts')
      .createIndex({ chargeId: 1, requestId: 1 }, { unique: true });
    for (const keys of [{ payerType: 1 }, { memberId: 1 }, { guestId: 1 }]) {
      await db.collection('charges').createIndex(keys);
    }
    for (const keys of [{ phone: 1 }, { lastUsedAt: 1 }, { lastUsedAt: -1 }]) {
      await db.collection('guests').createIndex(keys);
    }
    for (const keys of [
      { action: 1 },
      { entityType: 1 },
      { entityId: 1 },
      { createdAt: -1 },
      { entityType: 1, entityId: 1 },
    ]) {
      await db.collection('history').createIndex(keys);
    }
  } finally {
    await client.close();
  }

  launch([server], {
    NODE_ENV: 'development',
    MONGODB_URI: uri,
    PORT: String(apiPort),
    SERVE_CLIENT: 'false',
    APP_ORIGIN: origin,
    ADMIN_USERNAME: username,
    AUTH_ALLOW_INSECURE_COOKIE: 'true',
    ADMIN_PASSWORD_HASH: `scrypt$32768$8$3$${salt.toString('base64url')}$${key.toString('base64url')}`,
    WHATSAPP_REMINDER_MODE: 'fake',
  });
  launch(
    [
      'node_modules/vite/bin/vite.js',
      '--config',
      'apps/client/vite.config.mts',
      '--host',
      '127.0.0.1',
      '--port',
      String(clientPort),
      '--strictPort',
    ],
    {
      VITE_BASE_URL: `http://127.0.0.1:${apiPort}/api`,
    },
  );
  console.log(`Local synthetic demo: ${origin} (${username} / ${password})`);
  await stopped;
} finally {
  for (const { child } of children) child.kill();
  await Promise.all(children.map(({ exit }) => exit));
  await replica.stop();
}
