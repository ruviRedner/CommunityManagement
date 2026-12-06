import { mongo } from 'mongoose';
import { existsSync } from 'node:fs';
import { Logger } from '@nestjs/common';
import { startTestApp } from '../support/test-setup';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { AuthService } from '../../../server/src/app/modules/auth/auth.service';

const id = '507f1f77bcf86cd799439011';
const routes = [
  ['get', '/api'], ['get', '/api/members'], ['post', '/api/members'],
  ['get', '/api/guests/recent'], ['post', '/api/guests'], ['get', '/api/charges'], ['post', '/api/charges'],
  ['patch', `/api/charges/${id}/pay`], ['get', '/api/expenses'], ['post', '/api/expenses'], ['delete', `/api/expenses/${id}`],
  ['get', '/api/dashboard/summary'], ['get', '/api/history'], ['get', '/api/history/page'], ['get', '/api/auth/session'], ['post', '/api/auth/logout'],
];
describe('production authentication boundary on owned MongoDB', () => {
  let fixture: Awaited<ReturnType<typeof startTestApp>>;
  let client: mongo.MongoClient;
  let db: mongo.Db;
  let auth: AuthService;
  let now = Date.now();
  let cookie: string;
  let csrf: string;
  const snapshot = () => Promise.all(['members', 'guests', 'charges', 'expenses', 'history'].map(name => db.collection(name).find().sort({ _id: 1 }).toArray()));
  const raw = (method: string, url: string, data?: unknown, headers = {}) => fixture.anonymous.request({ method, url, data, headers, validateStatus: () => true });
  beforeAll(async () => {
    fixture = await startTestApp();
    auth = fixture.app.get(AuthService);
    client = new mongo.MongoClient(`mongodb://127.0.0.1:${fixture.databasePort}/${fixture.dbName}`);
    await client.connect(); db = client.db(fixture.dbName);
  });
  beforeEach(async () => {
    now += 900001;
    jest.spyOn(auth, 'now').mockImplementation(() => now);
    const login = await raw('post', '/api/auth/login', fixture.credentials, fixture.loginHeaders);
    expect(login.status).toBe(200);
    cookie = login.headers['set-cookie'][0].split(';')[0]; csrf = login.data.csrfToken;
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => {
    try { await client?.close(); } finally { await fixture?.stop(); }
    if (fixture) expect(existsSync(fixture.ownedDirectory)).toBe(false);
  });
  it('denies anonymous access to every controller route without writes', async () => {
    const before = await snapshot();
    for (const [method, path] of routes) {
      const result = await raw(method, path, method === 'get' ? undefined : {});
      expect(result.status).toBe(401);
      expect(result.data).toEqual({ statusCode: 401, message: 'Unauthorized' });
      expect(result.headers['cache-control']).toBe('no-store');
    }
    expect(await snapshot()).toEqual(before);
  });
  it('rejects forged, malformed and duplicate cookies', async () => {
    for (const value of ['community_session=bad', `community_session=${'a'.repeat(43)}`, `${cookie}; ${cookie}`, 'community_session']) {
      expect((await raw('get', '/api/members', undefined, { Cookie: value })).status).toBe(401);
    }
  });
  it('requires login Origin, JSON and a custom header', async () => {
    const cases = [ {}, { ...fixture.loginHeaders, Origin: 'https://evil.invalid' }, { ...fixture.loginHeaders, Origin: 'null' }, { Origin: fixture.loginHeaders.Origin }, { ...fixture.loginHeaders, 'Content-Type': 'text/plain' } ];
    for (const headers of cases) expect((await raw('post', '/api/auth/login', fixture.credentials, headers)).status).toBe(403);
  });
  it('uses generic invalid-credential errors without logging secrets', async () => {
    const logs = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const marker = 'private-login-marker';
    const a = await raw('post', '/api/auth/login', { ...fixture.credentials, password: marker }, fixture.loginHeaders);
    const b = await raw('post', '/api/auth/login', { username: marker, password: marker }, fixture.loginHeaders);
    expect(a.status).toBe(401); expect(b.status).toBe(401);
    expect(a.data).toEqual(b.data);
    expect(JSON.stringify([a.data, b.data, logs.mock.calls])).not.toContain(marker);
    expect(JSON.stringify(a.data)).not.toContain(process.env.ADMIN_PASSWORD_HASH);
  });
  it('rotates sessions and sets HttpOnly SameSite cookies without returning opaque tokens', async () => {
    const result = await raw('post', '/api/auth/login', fixture.credentials, { ...fixture.loginHeaders, Cookie: cookie });
    expect(result.status).toBe(200);
    const setCookie = result.headers['set-cookie'][0];
    expect(setCookie).toContain('HttpOnly'); expect(setCookie).toContain('SameSite=Strict'); expect(setCookie).toContain('Path=/');
    expect(setCookie).not.toContain('Domain=');
    expect(setCookie.split(';')[0]).not.toBe(cookie);
    expect(Object.keys(result.data).sort()).toEqual(['csrfToken', 'expiresAt', 'username']);
    expect(result.data.csrfToken).toMatch(/^[\w-]{43}$/);
    expect(JSON.stringify(result.data)).not.toContain(setCookie.split(';')[0].split('=')[1]);
    expect((await raw('get', '/api/members', undefined, { Cookie: cookie })).status).toBe(401);
  });
  it('requires CSRF for every mutation and leaves financial/history state unchanged', async () => {
    const before = await snapshot();
    for (const [method, path] of routes.filter(([method]) => method !== 'get')) {
      for (const headers of [ { Cookie: cookie }, { Cookie: cookie, Origin: fixture.loginHeaders.Origin, 'X-CSRF-Token': 'wrong' }, { Cookie: cookie, Origin: 'https://evil.invalid', 'X-CSRF-Token': csrf } ]) {
        const result = await raw(method, path, {}, headers);
        expect(result.status).toBe(403); expect(result.data).toEqual({ statusCode: 403, message: 'Forbidden' });
      }
    }
    expect(await snapshot()).toEqual(before);
  });
  it('binds CSRF to the session and preserves authenticated financial contracts', async () => {
    const second = await raw('post', '/api/auth/login', fixture.credentials, fixture.loginHeaders);
    expect((await raw('post', '/api/members', {}, { ...fixture.loginHeaders, Cookie: cookie, 'X-CSRF-Token': second.data.csrfToken })).status).toBe(403);
    const headers = { ...fixture.loginHeaders, Cookie: cookie, 'X-CSRF-Token': csrf };
    const member = await raw('post', '/api/members', { firstName: 'Auth', lastName: 'Test', phone: '0501234567' }, headers);
    expect(member.status).toBe(201);
    const charge = await raw('post', '/api/charges', { payerType: 'member', memberId: member.data._id, amount: 1.15, description: 'Auth charge' }, headers);
    expect(charge.status).toBe(201);
    const paid = await raw('patch', `/api/charges/${charge.data._id}/pay`, undefined, headers);
    expect(paid.status).toBe(200); expect(paid.data.amount).toBe(1.15); expect(paid.data.status).toBe('paid');
    const again = await raw('patch', `/api/charges/${charge.data._id}/pay`, undefined, headers);
    expect(again.data).toEqual(paid.data);
    expect(await db.collection('history').countDocuments({ action: 'charge_paid', entityId: paid.data._id })).toBe(1);
  });
  it('expires sessions before CSRF evaluation and revokes logout cookies', async () => {
    const result = await raw('post', '/api/auth/logout', undefined, { ...fixture.loginHeaders, Cookie: cookie, 'X-CSRF-Token': csrf });
    expect(result.status).toBe(204);
    expect(result.headers['set-cookie'][0]).toContain('HttpOnly'); expect(result.headers['set-cookie'][0]).toContain('Path=/');
    expect((await raw('get', '/api/auth/session', undefined, { Cookie: cookie })).status).toBe(401);
    const login = await raw('post', '/api/auth/login', fixture.credentials, fixture.loginHeaders);
    const fresh = login.headers['set-cookie'][0].split(';')[0];
    now += 3600001;
    expect((await raw('post', '/api/charges', {}, { Cookie: fresh })).status).toBe(401);
  });
  it('limits login attempts regardless of spoofed forwarded IPs', async () => {
    for (let i = 0; i < 4; i++) expect((await raw('post', '/api/auth/login', { ...fixture.credentials, password: 'wrong' }, { ...fixture.loginHeaders, 'X-Forwarded-For': `192.0.2.${i}` })).status).toBe(401);
    const blocked = await raw('post', '/api/auth/login', fixture.credentials, { ...fixture.loginHeaders, 'X-Forwarded-For': '192.0.2.99' });
    expect(blocked.status).toBe(429); expect(blocked.headers['retry-after']).toBe('900');
  });
  it('restricts credentialed CORS and exposes no Swagger middleware routes', async () => {
    const allowed = await raw('options', '/api/charges', undefined, { Origin: fixture.loginHeaders.Origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,x-csrf-token' });
    expect(allowed.status).toBe(204); expect(allowed.headers['access-control-allow-origin']).toBe(fixture.loginHeaders.Origin);
    const denied = await raw('get', '/api/members', undefined, { Cookie: cookie, Origin: 'https://evil.invalid' });
    expect(denied.headers['access-control-allow-origin']).not.toBe('https://evil.invalid');
    for (const path of ['/api/docs', '/api/docs-json', '/api/docs-yaml']) expect((await raw('get', path)).status).toBe(404);
  });
});

it('rejects invalid authentication configuration before application database connections', async () => {
  const originalConnect = mongo.MongoClient.prototype.connect;
  let connections = 0;
  const connect = jest.spyOn(mongo.MongoClient.prototype, 'connect').mockImplementation(function (this: mongo.MongoClient) { connections++; return originalConnect.call(this); });
  let atConfiguration = 0;
  try {
    await expect(startTestApp(() => { atConfiguration = connections; process.env.ADMIN_PASSWORD_HASH = 'invalid-secret-marker'; })).rejects.toThrow('configuration');
    // Replica-set startup itself connects; application initialization must add none.
    expect(connections).toBe(atConfiguration);
  } finally { connect.mockRestore(); }
});
