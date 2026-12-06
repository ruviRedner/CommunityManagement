import { ConfigService } from '@nestjs/config';
import { HttpException } from '@nestjs/common';
import type { Request, Response } from 'express';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { AuthService } from '../../../server/src/app/modules/auth/auth.service';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { readAuthConfig } from '../../../server/src/app/modules/auth/auth.config';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { hashPassword, parsePasswordHash, verifyPassword } from '../../../server/src/app/modules/auth/password';
// eslint-disable-next-line @nx/enforce-module-boundaries
import * as passwords from '../../../server/src/app/modules/auth/password';

jest.mock('../../../server/src/app/modules/auth/password', () => {
  const actual = jest.requireActual('../../../server/src/app/modules/auth/password');
  return { ...actual, verifyPassword: jest.fn(actual.verifyPassword) };
});
beforeEach(() => jest.mocked(passwords.verifyPassword).mockReset().mockImplementation(jest.requireActual('../../../server/src/app/modules/auth/password').verifyPassword));

const password = 'Synthetic password only 123';
let hash: string;
const environment = () => ({ NODE_ENV: 'test', ADMIN_USERNAME: 'synthetic', ADMIN_PASSWORD_HASH: hash, APP_ORIGIN: 'http://127.0.0.1:4201', AUTH_ALLOW_INSECURE_COOKIE: 'true' });
const service = () => new AuthService(new ConfigService(environment()));
const request = (cookie?: string, ip = '127.0.0.1') => ({ headers: { cookie }, socket: { remoteAddress: ip } } as Request);
const response = () => ({ cookie: jest.fn(), clearCookie: jest.fn() } as unknown as Response);
const status = async (promise: Promise<unknown>) => { try { await promise; return 200; } catch (error) { return error instanceof HttpException ? error.getStatus() : 500; } };
beforeAll(async () => { hash = await hashPassword(password); });
afterEach(() => jest.restoreAllMocks());

it('uses asynchronous salted scrypt and rejects noncanonical hash parameters', async () => {
  expect(await verifyPassword(password, hash)).toBe(true);
  expect(await verifyPassword(`${password} wrong`, hash)).toBe(false);
  expect(await hashPassword(password)).not.toBe(hash);
  for (const invalid of [hash.replace('32768', '1048576'), `${hash}=`, 'secret-hash', hash.replace('scrypt', 'other')]) expect(() => parsePasswordHash(invalid)).toThrow('configuration');
});
it.each([
  { NODE_ENV: undefined }, { NODE_ENV: 'staging' }, { ADMIN_USERNAME: '' }, { ADMIN_PASSWORD_HASH: 'secret-marker' },
  { APP_ORIGIN: '*' }, { APP_ORIGIN: 'null' }, { APP_ORIGIN: 'http://127.0.0.1:4201/' },
  { APP_ORIGIN: 'http://example.com' }, { NODE_ENV: 'production' }, { AUTH_ALLOW_INSECURE_COOKIE: 'yes' },
])('fails closed on invalid configuration: %j', invalid => {
  expect(() => readAuthConfig({ ...environment(), ...invalid })).toThrow();
});
it('defaults to secure host-only production cookies', async () => {
  const auth = new AuthService(new ConfigService({ ...environment(), NODE_ENV: 'production', APP_ORIGIN: 'https://community.example', AUTH_ALLOW_INSECURE_COOKIE: undefined }));
  const res = response();
  await auth.login('synthetic', password, request(), res);
  expect(res.cookie).toHaveBeenCalledWith('__Host-community_session', expect.stringMatching(/^[\w-]{43}$/), expect.objectContaining({ secure: true, httpOnly: true, sameSite: 'strict', path: '/' }));
});
it('reserves concurrent hashing slots synchronously and releases them after failure', async () => {
  const auth = service();
  let release!: (value: boolean) => void;
  const verify = jest.mocked(passwords.verifyPassword).mockImplementation(() => new Promise<boolean>(resolve => { release = resolve; }));
  const first = auth.login('synthetic', password, request(undefined, 'a'), response());
  const releaseFirst = release;
  const second = auth.login('synthetic', password, request(undefined, 'b'), response());
  const releaseSecond = release;
  expect(await status(auth.login('synthetic', password, request(undefined, 'c'), response()))).toBe(429);
  expect(verify).toHaveBeenCalledTimes(2);
  releaseFirst(false); releaseSecond(false);
  expect(await status(first)).toBe(401); expect(await status(second)).toBe(401);
  verify.mockRejectedValueOnce(new Error('internal'));
  expect(await status(auth.login('synthetic', password, request(undefined, 'c'), response()))).toBe(500);
  verify.mockResolvedValue(true);
  expect(await status(auth.login('synthetic', password, request(undefined, 'd'), response()))).toBe(200);
});
it('bounds attempts, fails closed on key churn and resets only expired windows', async () => {
  const auth = service();
  let now = 1000000;
  jest.spyOn(auth, 'now').mockImplementation(() => now);
  jest.mocked(passwords.verifyPassword).mockResolvedValue(false);
  for (let i = 0; i < 5; i++) expect(await status(auth.login('wrong', password, request(), response()))).toBe(401);
  expect(await status(auth.login('synthetic', password, request(), response()))).toBe(429);
  for (let i = 0; i < 25; i++) expect(await status(auth.login('wrong', password, request(undefined, `ip${i}`), response()))).toBe(401);
  expect(await status(auth.login('wrong', password, request(undefined, 'fresh'), response()))).toBe(429);
  for (let i = 0; i < 1100; i++) expect(await status(auth.login('wrong', password, request(undefined, `new${i}`), response()))).toBe(429);
  // Inspect the actual storage independently of the already exhausted global budget.
  const attempts: unknown = Reflect.get(auth, 'attempts');
  expect(attempts).toBeInstanceOf(Map);
  if (!(attempts instanceof Map)) throw new Error('Expected attempt storage');
  expect(attempts.size).toBe(1024);
  expect(attempts.has('new1099')).toBe(false);
  now += 900001;
  expect(await status(auth.login('wrong', password, request(), response()))).toBe(401);
  expect(attempts.size).toBe(1);
});
it('caps sessions, expires them and rotates/revokes identifiers', async () => {
  const auth = service();
  let now = 1000000;
  jest.spyOn(auth, 'now').mockImplementation(() => now);
  jest.mocked(passwords.verifyPassword).mockResolvedValue(true);
  const tokens: string[] = [];
  for (let i = 0; i < 21; i++) {
    const cookie = jest.fn();
    await auth.login('synthetic', password, request(undefined, `ip${i}`), { cookie } as unknown as Response);
    tokens.push(cookie.mock.calls[0][1]);
  }
  const header = (token: string) => request(`community_session=${token}`);
  expect(() => auth.requireSession(header(tokens[0]))).toThrow();
  expect(auth.requireSession(header(tokens[1]))).toBeDefined();
  const cookie = jest.fn();
  await auth.login('synthetic', password, header(tokens[1]), { cookie } as unknown as Response);
  expect(cookie.mock.calls[0][1]).not.toBe(tokens[1]);
  expect(() => auth.requireSession(header(tokens[1]))).toThrow();
  auth.logout(header(tokens[2]), response());
  expect(() => auth.requireSession(header(tokens[2]))).toThrow();
  for (const invalid of ['community_session=x', `community_session=${tokens[3]}; community_session=${tokens[3]}`, 'community_session', `community_session=${'x'.repeat(9000)}`]) expect(() => auth.requireSession(request(invalid))).toThrow();
  now += 3600001;
  expect(() => auth.requireSession(header(tokens[3]))).toThrow();
});

it('sets secure production cookie attributes on an actual HTTP login without a database', async () => {
  const { Test } = await import('@nestjs/testing');
  const { ConfigModule } = await import('@nestjs/config');
  // eslint-disable-next-line @nx/enforce-module-boundaries
  const { AuthModule } = await import('../../../server/src/app/modules/auth/auth.module.js');
  // eslint-disable-next-line @nx/enforce-module-boundaries
  const { configureApp } = await import('../../../server/src/configure-app.js');
  const { default: axios } = await import('axios');
  const configuration = new ConfigService({ ...environment(), NODE_ENV: 'production', APP_ORIGIN: 'https://community.example', AUTH_ALLOW_INSECURE_COOKIE: 'false' });
  const module = await Test.createTestingModule({ imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, ignoreEnvVars: true }), AuthModule] }).overrideProvider(ConfigService).useValue(configuration).compile();
  const app = module.createNestApplication({ logger: false });
  try {
    configureApp(app); await app.listen(0, '127.0.0.1');
    const result = await axios.post(`${await app.getUrl()}/api/auth/login`, { username: 'synthetic', password }, { proxy: false, headers: { Origin: 'https://community.example', 'X-Requested-With': 'CommunityManagement' } });
    expect(result.status).toBe(200);
    const cookie = result.headers['set-cookie']?.[0];
    expect(cookie).toMatch(/^__Host-community_session=[A-Za-z0-9_-]{43};/);
    for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) expect(cookie).toContain(attribute);
    expect(cookie).not.toContain('Domain=');
    const age = Number(/Max-Age=(\d+)/.exec(cookie)?.[1]);
    expect(age).toBeGreaterThan(3500); expect(age).toBeLessThanOrEqual(3600);
  } finally { await app.close(); }
});
