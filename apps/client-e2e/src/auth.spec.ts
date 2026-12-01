import { test as base, expect, type Page } from '@playwright/test';

const deferred = () => { let resolve!: () => void; const promise = new Promise<void>(done => { resolve = done; }); return { promise, resolve }; };
interface State {
  sessionReplies?: { gate: Promise<void>; status: number; token: string }[];
  expiresAt?: string; memberName: string; sessions: number;
  authenticated: boolean; token: string; logins: number; logoutFails: boolean; loginFails: boolean;
  sessionFails: boolean; summaryStatus: number; summaryGate?: Promise<void>; summaries: number;
  memberGate?: Promise<void>; memberStatus: number; members: number; writes: string[]; unexpected: string[];
}
const test = base.extend<{ api: State }>({
  api: async ({ context }, use) => {
    const api: State = { memberName: 'Private', sessions: 0, authenticated: false, token: 'synthetic-csrf-0', logins: 0, logoutFails: false, loginFails: false, sessionFails: false, summaryStatus: 200, summaries: 0, memberStatus: 200, members: 0, writes: [], unexpected: [] };
    await context.route('**/*', async route => {
      const request = route.request(); const url = new URL(request.url());
      if (url.origin === 'http://127.0.0.1:4201' && !url.pathname.startsWith('/api')) return route.continue();
      if (url.origin !== 'http://127.0.0.1:39999') { api.unexpected.push(url.origin); return route.abort(); }
      if (url.pathname === '/api/auth/session') {
        api.sessions++;
        const reply = api.sessionReplies?.shift();
        if (reply) {
          await reply.gate;
          return route.fulfill({ status: reply.status, json: reply.status === 200 ? { username: 'synthetic', csrfToken: reply.token, expiresAt: new Date(Date.now() + 3600000).toISOString() } : { message: 'Unauthorized' } });
        }
        if (api.sessionFails) return route.abort();
        return route.fulfill({ status: api.authenticated ? 200 : 401, json: api.authenticated ? { username: 'synthetic', csrfToken: api.token, expiresAt: api.expiresAt ?? new Date(Date.now() + 3600000).toISOString() } : { message: 'Unauthorized' } });
      }
      if (url.pathname === '/api/auth/login') {
        api.logins++;
        if (api.loginFails) return route.fulfill({ status: 401, json: { message: 'Unauthorized' } });
        api.authenticated = true; api.token = `synthetic-csrf-${api.logins}`;
        return route.fulfill({ json: { username: 'synthetic', csrfToken: api.token, expiresAt: api.expiresAt ?? new Date(Date.now() + 3600000).toISOString() } });
      }
      if (url.pathname === '/api/auth/logout') {
        if (api.logoutFails) return route.abort();
        if (request.headers()['x-csrf-token'] !== api.token) return route.fulfill({ status: 403, json: { message: 'Forbidden' } });
        api.authenticated = false; return route.fulfill({ status: 204 });
      }
      if (!api.authenticated) { api.unexpected.push(`anonymous:${url.pathname}`); return route.fulfill({ status: 401, json: { message: 'Unauthorized' } }); }
      if (request.method() !== 'GET') {
        api.writes.push(url.pathname);
        return route.fulfill({ status: 401, json: { message: 'Unauthorized' } });
      }
      if (url.pathname === '/api/dashboard/summary') {
        api.summaries++; const status = api.summaryStatus; const gate = api.summaryGate;
        await gate;
        return route.fulfill({ status, json: status === 200 ? { balance: 19, openDebts: 0, paidIncome: 19, expenses: 0, membersCount: 1 } : { message: 'Unauthorized' } });
      }
      if (url.pathname === '/api/members') {
        api.members++; const status = api.memberStatus; const gate = api.memberGate; const firstName = api.memberName;
        await gate;
        return route.fulfill({ status, json: status === 200 ? [{ _id: '507f1f77bcf86cd799439011', firstName, lastName: 'Member', phone: '0501234567', notes: '', createdAt: '2026-01-01', updatedAt: '2026-01-01' }] : { message: 'Unauthorized' } });
      }
      if (url.pathname === '/api/history/page') return route.fulfill({ json: { records: [] } });
      if (['/api/charges', '/api/guests/recent', '/api/expenses'].includes(url.pathname)) return route.fulfill({ json: [] });
      api.unexpected.push(url.pathname); return route.abort();
    });
    await use(api);
  },
});
test.afterEach(async ({ api }) => { expect(api.unexpected).toEqual([]); });
async function signIn(page: Page) {
  await page.getByLabel('שם משתמש', { exact: true }).fill('synthetic');
  await page.getByLabel('סיסמה', { exact: true }).fill('Synthetic passphrase only');
  await page.getByRole('button', { name: 'התחבר', exact: true }).click();
}
// Wrap the specific GET promise after Axios processing, without altering its result.
// The next task reports completion after the awaiting application continuations run.
async function observeGet(page: Page, path: string) {
  const outcomes = new Map<number, string>();
  await page.exposeFunction('m9RequestProcessed', (ordinal: number, outcome: string) => { outcomes.set(ordinal, outcome); });
  await page.evaluate(async target => {
    const modulePath = '/src/api/axios-instance.ts';
    const { axiosInstance } = await import(/* @vite-ignore */ modulePath);
    const original = axiosInstance.get.bind(axiosInstance);
    let count = 0;
    axiosInstance.get = async (...args: unknown[]) => {
      const ordinal = args[0] === target ? ++count : 0;
      const report = (outcome: string) => {
        if (ordinal) setTimeout(() => { void Reflect.get(window, 'm9RequestProcessed')(ordinal, outcome); }, 0);
      };
      try { const response = await original(...args); report('success'); return response; }
      catch (error) { report(error instanceof Error ? error.message : 'unknown error'); throw error; }
    };
  }, path);
  return async (ordinal: number) => {
    await expect.poll(() => outcomes.has(ordinal)).toBe(true);
    return outcomes.get(ordinal);
  };
}
async function notifyLogout(page: Page) {
  await page.evaluate(() => {
    const channel = new BroadcastChannel('community-auth'); channel.postMessage('logout'); channel.close();
  });
}
const loginTitle = (page: Page) => page.getByRole('heading', { name: 'התחברות מנהל', exact: true });
const dashboard = (page: Page) => page.getByRole('heading', { name: 'לוח בקרה', exact: true });

test('anonymous users make no community queries; invalid login is generic; valid login enables navigation', async ({ api, page }) => {
  await page.goto('/'); await expect(loginTitle(page)).toBeVisible();
  expect(api.summaries).toBe(0); expect(api.members).toBe(0);
  api.loginFails = true; await signIn(page);
  await expect(page.getByRole('alert')).toContainText('פרטי ההתחברות שגויים');
  expect(api.summaries).toBe(0);
  api.loginFails = false; await signIn(page);
  await expect(dashboard(page)).toBeVisible();
  await page.getByRole('navigation').getByRole('link').filter({ hasText: 'חברים' }).click();
  await expect(page.getByText('Private Member', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => ({ local: { ...localStorage }, session: { ...sessionStorage } }))).toEqual({ local: {}, session: {} });
});
test('logout removes private data and reload remains unauthenticated', async ({ api, page }) => {
  api.authenticated = true; await page.goto('/'); await expect(dashboard(page)).toBeVisible();
  await page.getByRole('button', { name: 'יציאה', exact: true }).click();
  await expect(loginTitle(page)).toBeVisible();
  expect(api.authenticated).toBe(false);
  await page.reload(); await expect(loginTitle(page)).toBeVisible();
  await expect(dashboard(page)).toHaveCount(0);
});
test('logout network failure hides data without claiming server revocation', async ({ api, page }) => {
  api.authenticated = true; api.logoutFails = true;
  await page.goto('/'); await expect(dashboard(page)).toBeVisible();
  await page.getByRole('button', { name: 'יציאה', exact: true }).click();
  await expect(loginTitle(page)).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('לא ניתן לאשר יציאה מהשרת');
  await expect(dashboard(page)).toHaveCount(0);
  expect(api.authenticated).toBe(true);
});
test('session check network failures have a retry action, not an invalid-password message', async ({ api, page }) => {
  api.sessionFails = true; await page.goto('/');
  await expect(page.getByRole('button', { name: 'נסה שוב', exact: true })).toBeVisible();
  await expect(loginTitle(page)).toHaveCount(0);
  api.sessionFails = false; await page.getByRole('button', { name: 'נסה שוב', exact: true }).click();
  await expect(loginTitle(page)).toBeVisible();
});
test('a protected 401 clears the session without retrying the data request', async ({ api, page }) => {
  api.authenticated = true; api.summaryStatus = 401;
  await page.goto('/'); await expect(loginTitle(page)).toBeVisible();
  expect(api.summaries).toBe(1);
});
test('focus revalidation detects server expiration', async ({ api, page }) => {
  api.authenticated = true; await page.goto('/'); await expect(dashboard(page)).toBeVisible();
  api.authenticated = false;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(loginTitle(page)).toBeVisible(); await expect(dashboard(page)).toHaveCount(0);
});
test('logout notifies another tab without credentials', async ({ api, page, context }) => {
  api.authenticated = true;
  await page.goto('/'); await expect(dashboard(page)).toBeVisible();
  const second = await context.newPage(); await second.goto('/'); await expect(dashboard(second)).toBeVisible();
  const notification = second.evaluate(() => new Promise(resolve => {
    const channel = new BroadcastChannel('community-auth'); channel.onmessage = event => { channel.close(); resolve(event.data); };
  }));
  await page.getByRole('button', { name: 'יציאה', exact: true }).click();
  expect(await notification).toBe('logout');
  await expect(loginTitle(second)).toBeVisible(); await expect(dashboard(second)).toHaveCount(0);
});
for (const status of [200, 401]) {
  test(`old ${status} response cannot restore data or invalidate a new login`, async ({ api, page }) => {
    api.authenticated = true; const gate = deferred(); api.memberGate = gate.promise; api.memberStatus = status; api.memberName = 'Old';
    try {
      await page.goto('/'); await expect(dashboard(page)).toBeVisible();
      const processed = await observeGet(page, '/members');
      await page.getByRole('navigation').getByRole('link').filter({ hasText: 'חברים' }).click();
      await expect.poll(() => api.members).toBe(1);
      await page.getByRole('button', { name: 'יציאה', exact: true }).click();
      await expect(loginTitle(page)).toBeVisible();
      api.memberGate = undefined; api.memberStatus = 200; api.memberName = 'New';
      await signIn(page);
      await expect(dashboard(page)).toBeVisible();
      await page.getByRole('navigation').getByRole('link').filter({ hasText: 'חברים' }).click();
      await expect(page.getByText('New Member', { exact: true })).toBeVisible();
      gate.resolve();
      expect(await processed(1)).toBe('Superseded authentication lifecycle');
      await expect(page.getByRole('button', { name: 'יציאה', exact: true })).toBeVisible();
      await expect(loginTitle(page)).toHaveCount(0);
      await expect(page.getByText('New Member', { exact: true })).toBeVisible();
      await expect(page.getByText('Old Member', { exact: true })).toHaveCount(0);
    } finally { gate.resolve(); }
  });
}
test('a rejected creation POST is never replayed after login', async ({ api, page }) => {
  api.authenticated = true; await page.goto('/'); await expect(dashboard(page)).toBeVisible();
  await page.getByRole('navigation').getByRole('link').filter({ hasText: 'חברים' }).click();
  await page.getByRole('button', { name: 'הוספת חבר', exact: true }).click();
  await page.getByLabel('שם פרטי', { exact: true }).fill('Synthetic');
  await page.getByLabel('שם משפחה', { exact: true }).fill('Test');
  await page.getByLabel('טלפון', { exact: true }).fill('0501234567');
  await page.getByRole('dialog').getByRole('button', { name: 'הוסף חבר', exact: true }).click();
  await expect(loginTitle(page)).toBeVisible();
  expect(api.writes).toEqual(['/api/members']);
  await signIn(page); await expect(page.getByRole('button', { name: 'יציאה', exact: true })).toBeVisible();
  expect(api.writes).toEqual(['/api/members']);
});

test('focus replacement cancels the old expiration timer and expires the new session on time', async ({ api, page }) => {
  const now = new Date('2026-01-01T00:00:00Z');
  await page.clock.install({ time: now });
  api.authenticated = true; api.expiresAt = new Date(now.getTime() + 60000).toISOString();
  await page.goto('/'); await expect(dashboard(page)).toBeVisible();
  api.token = 'replacement-csrf'; api.expiresAt = new Date(now.getTime() + 120000).toISOString();
  const summaries = api.summaries;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect.poll(() => api.summaries).toBeGreaterThan(summaries);
  await expect(dashboard(page)).toBeVisible();
  await page.clock.runFor(61000);
  await expect(dashboard(page)).toBeVisible(); await expect(loginTitle(page)).toHaveCount(0);
  await page.clock.runFor(60000);
  await expect(loginTitle(page)).toBeVisible(); await expect(dashboard(page)).toHaveCount(0);
});
test('a delayed credential-free logout notification revalidates without invalidating a newer login', async ({ api, page }) => {
  await page.goto('/'); await expect(loginTitle(page)).toBeVisible();
  await signIn(page); await expect(dashboard(page)).toBeVisible();
  const sessions = api.sessions;
  await page.evaluate(() => {
    const channel = new BroadcastChannel('community-auth');
    channel.postMessage('logout'); channel.close();
  });
  await expect.poll(() => api.sessions).toBeGreaterThan(sessions);
  // A subsequent protected navigation proves the accepted session and cache remain usable.
  await page.getByRole('navigation').getByRole('link').filter({ hasText: 'חברים' }).click();
  await expect(page.getByText('Private Member', { exact: true })).toBeVisible();
  await expect(loginTitle(page)).toHaveCount(0);
});

for (const scenario of [
  { name: 'older-success', steps: [{ ordinal: 1, outcome: 'success', loggedOut: false }, { ordinal: 2, outcome: 'Request failed with status code 401', loggedOut: true }] },
  { name: 'newer-401', steps: [{ ordinal: 2, outcome: 'Request failed with status code 401', loggedOut: true }, { ordinal: 1, outcome: 'Superseded authentication lifecycle', loggedOut: true }] },
]) {
  test(`overlapping revalidation clears protected state with ${scenario.name} delivered first`, async ({ api, page }) => {
    api.authenticated = true;
    await page.goto('/'); await expect(dashboard(page)).toBeVisible();
    await page.getByRole('navigation').getByRole('link').filter({ hasText: 'חברים' }).click();
    await expect(page.getByText('Private Member', { exact: true })).toBeVisible();
    const processed = await observeGet(page, '/auth/session');
    const older = deferred(); const newer = deferred();
    api.sessionReplies = [
      { gate: older.promise, status: 200, token: 'replacement-session' },
      { gate: newer.promise, status: 401, token: '' },
    ];
    const sessions = api.sessions;
    try {
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await expect.poll(() => api.sessions).toBe(sessions + 1);
      api.authenticated = false;
      await notifyLogout(page);
      await expect.poll(() => api.sessions).toBe(sessions + 2);
      for (const step of scenario.steps) {
        [older, newer][step.ordinal - 1].resolve();
        expect(await processed(step.ordinal)).toBe(step.outcome);
        await expect(loginTitle(page)).toBeVisible({ visible: step.loggedOut });
      }
      await expect(loginTitle(page)).toBeVisible();
      await expect(page.getByText('Private Member', { exact: true })).toHaveCount(0);
      const members = api.members; api.memberName = 'New';
      await signIn(page); await expect(dashboard(page)).toBeVisible();
      await page.getByRole('navigation').getByRole('link').filter({ hasText: 'חברים' }).click();
      await expect(page.getByText('New Member', { exact: true })).toBeVisible();
      expect(api.members).toBeGreaterThan(members);
      await expect(page.getByText('Private Member', { exact: true })).toHaveCount(0);
    } finally { older.resolve(); newer.resolve(); }
  });
}
for (const status of [200, 401]) {
  test(`pending revalidation ${status} cannot undo failed logout or a newer login`, async ({ api, page }) => {
    api.authenticated = true;
    await page.goto('/'); await expect(dashboard(page)).toBeVisible();
    const processed = await observeGet(page, '/auth/session');
    const gate = deferred();
    api.sessionReplies = [{ gate: gate.promise, status, token: 'obsolete-session' }];
    const sessions = api.sessions;
    try {
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await expect.poll(() => api.sessions).toBe(sessions + 1);
      api.logoutFails = true;
      await page.getByRole('button', { name: 'יציאה', exact: true }).click();
      await expect(loginTitle(page)).toBeVisible();
      await expect(page.getByRole('alert')).toContainText('לא ניתן לאשר יציאה מהשרת');
      await signIn(page); await expect(dashboard(page)).toBeVisible();
      gate.resolve(); expect(await processed(1)).toBe('Superseded authentication lifecycle');
      await expect(dashboard(page)).toBeVisible(); await expect(loginTitle(page)).toHaveCount(0);
    } finally { gate.resolve(); }
  });
}
