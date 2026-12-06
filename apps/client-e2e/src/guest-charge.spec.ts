import { mockAuthenticatedSession } from './support/auth';
import { test as base, expect, type Page } from '@playwright/test';

const guest = { _id: '507f1f77bcf86cd799439031', fullName: 'אורח בדיקה', phone: '050-1234567', note: 'הערת בדיקה', lastUsedAt: '2026-01-01T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
type Outcome = 201 | 400 | 500 | 'abort';
interface ApiState {
  unexpected: string[];
  errors: string[];
  guestOutcome: Outcome;
  chargeOutcome: Outcome;
  failRecent: boolean;
  recent: typeof guest[];
  recentGets: number;
  guestGate?: Promise<void>;
  chargeGate?: Promise<void>;
  posts: { path: string; body: Record<string, unknown> }[];
}
const test = base.extend<{ api: ApiState }>({
  api: async ({ context, page }, use) => {
    const api: ApiState = { guestOutcome: 201, chargeOutcome: 201, failRecent: false, recent: [], recentGets: 0, posts: [], unexpected: [], errors: [] };
    const { unexpected, errors } = api;
    page.on('pageerror', error => errors.push(error.message));
    await context.route('**/*', async route => {
      if (await mockAuthenticatedSession(route)) return;
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === 'http://127.0.0.1:4201' && !url.pathname.startsWith('/api')) {
        await route.continue();
        return;
      }
      if (url.origin === 'http://127.0.0.1:39999') {
        if (request.method() === 'GET') {
          if (url.pathname === '/api/guests/recent') {
            api.recentGets++;
            await route.fulfill({ status: api.failRecent ? 500 : 200, json: api.failRecent ? { message: 'Internal server error' } : api.recent });
            return;
          }
          const fixtures: Record<string, unknown> = {
            '/api/dashboard/summary': { balance: 0, openDebts: 0, paidIncome: 0, expenses: 0, membersCount: 0 },
            '/api/members': [], '/api/charges': [], '/api/history': [],
          };
          if (Object.prototype.hasOwnProperty.call(fixtures, url.pathname)) {
            await route.fulfill({ json: fixtures[url.pathname] });
            return;
          }
        }
        if (request.method() === 'POST' && ['/api/guests', '/api/charges'].includes(url.pathname)) {
          const body = request.postDataJSON();
          api.posts.push({ path: url.pathname, body });
          const isGuest = url.pathname === '/api/guests';
          const outcome = isGuest ? api.guestOutcome : api.chargeOutcome;
          await (isGuest ? api.guestGate : api.chargeGate);
          if (outcome === 'abort') await route.abort('failed');
          else await route.fulfill({ status: outcome, json: outcome === 201 ? (isGuest ? guest : { ...body, _id: '507f1f77bcf86cd799439032' }) : { message: outcome === 400 ? ['Request contains invalid or unexpected fields'] : 'Internal server error' } });
          return;
        }
      }
      unexpected.push(`${request.method()} ${url.origin}${url.pathname}`);
      await route.abort();
    });
    await use(api);

  },
});
test.afterEach(async ({ api }) => {
  expect(api.unexpected).toEqual([]);
  expect(api.errors).toEqual([]);
});
function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}
async function open(page: Page) {
  await page.goto('/');
  await page.getByRole('navigation').getByRole('link').filter({ hasText: 'חיובים' }).click();
  await page.getByRole('button', { name: 'הוספת חיוב', exact: true }).click();
}
async function fillNew(page: Page) {
  const drawer = page.getByRole('dialog');
  await drawer.getByRole('radio', { name: 'אורח חדש', exact: true }).check();
  await drawer.getByLabel('שם האורח', { exact: true }).fill(guest.fullName);
  await drawer.getByLabel('טלפון', { exact: true }).fill(guest.phone);
  await drawer.getByLabel('הערה', { exact: true }).fill(guest.note);
  await drawer.getByRole('spinbutton').fill('1.15');
  await drawer.getByLabel('תיאור', { exact: true }).fill('חיוב בדיקה');
}
const submit = (page: Page) => page.getByRole('dialog').getByRole('button', { name: 'הוסף חיוב', exact: true });

test('new guest submits the existing contracts once and resets after success', async ({ api, page }) => {
  await open(page);
  await fillNew(page);
  await submit(page).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(api.posts).toEqual([
    { path: '/api/guests', body: { fullName: guest.fullName, phone: guest.phone, note: guest.note } },
    { path: '/api/charges', body: { payerType: 'guest', guestId: guest._id, amount: 1.15, description: 'חיוב בדיקה' } },
  ]);
  await page.getByRole('button', { name: 'הוספת חיוב', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('radio', { name: 'חבר קהילה', exact: true })).toBeChecked();
  await expect(page.getByRole('dialog').getByRole('spinbutton')).toHaveValue('');
});

test('existing guest sends no guest POST and refreshes recent guests after charging', async ({ api, page }) => {
  api.recent = [guest];
  await open(page);
  const drawer = page.getByRole('dialog');
  await drawer.getByRole('radio', { name: 'אורח קיים', exact: true }).check();
  await drawer.getByRole('combobox').click();
  await page.locator('.ant-select-dropdown:visible').getByText(`${guest.fullName} — ${guest.phone}`, { exact: true }).click();
  await drawer.getByRole('spinbutton').fill('1.15');
  await drawer.getByLabel('תיאור', { exact: true }).fill('חיוב בדיקה');
  const before = api.recentGets;
  await submit(page).click();
  await expect(drawer).toHaveCount(0);
  await expect.poll(() => api.recentGets).toBeGreaterThan(before);
  expect(api.posts).toEqual([{ path: '/api/charges', body: { payerType: 'guest', guestId: guest._id, amount: 1.15, description: 'חיוב בדיקה' } }]);
});

test('validation rejects whitespace, missing note, invalid phone and amount before either POST', async ({ api, page }) => {
  await open(page);
  await fillNew(page);
  const drawer = page.getByRole('dialog');
  for (const [label, value, error] of [
    ['שם האורח', '   ', 'יש להזין שם אורח'],
    ['טלפון', 'invalid', 'יש להזין מספר טלפון ישראלי תקין'],
    ['הערה', '', 'יש להזין הערה'],
    ['הערה', '   ', 'יש להזין הערה'],
    ['תיאור', '   ', 'יש להזין תיאור'],
  ]) {
    await fillNew(page);
    await drawer.getByLabel(label, { exact: true }).fill(value);
    await submit(page).click();
    await expect(drawer.getByText(error, { exact: true })).toBeVisible();
    expect(api.posts).toHaveLength(0);
  }
  await fillNew(page);
  await drawer.getByRole('spinbutton').fill('1.005');
  await submit(page).click();
  await expect(drawer.getByText('יש להזין סכום בין 1 ל־999,999,999,999.99 עם עד שתי ספרות אחרי הנקודה', { exact: true })).toBeVisible();
  await expect(drawer.getByRole('spinbutton')).toHaveValue('1.005');
  expect(api.posts).toHaveLength(0);
});

test('one synchronous lock covers both POSTs and prevents editing and dismissal', async ({ api, page }) => {
  const guestGate = deferred();
  const chargeGate = deferred();
  api.guestGate = guestGate.promise;
  api.chargeGate = chargeGate.promise;
  try {
    await open(page);
    await fillNew(page);
    // Exercise repeated submit events directly, independent of button loading.
    await page.getByRole('dialog').locator('form').evaluate((element: HTMLFormElement) => {
      element.requestSubmit(); element.requestSubmit(); element.requestSubmit();
    });
    await expect.poll(() => api.posts.length).toBe(1);
    const drawer = page.getByRole('dialog');
    await expect(submit(page)).toBeDisabled();
    await expect(drawer.getByLabel('שם האורח', { exact: true })).toBeDisabled();
    await expect(drawer.getByRole('spinbutton')).toBeDisabled();
    await expect(drawer.getByRole('radio', { name: 'אורח קיים', exact: true })).toBeDisabled();
    await expect(drawer.getByRole('button', { name: /^(סגור|Close)$/ })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.locator('.ant-drawer-mask').dispatchEvent('click');
    await expect(drawer).toBeVisible();
    guestGate.resolve();
    await expect.poll(() => api.posts.length).toBe(2);
    await expect(drawer.getByRole('combobox')).toBeDisabled();
    await drawer.locator('form').evaluate((element: HTMLFormElement) => { element.requestSubmit(); element.requestSubmit(); });
    await page.keyboard.press('Enter');
    chargeGate.resolve();
    await expect(drawer).toHaveCount(0);
    expect(api.posts.map(post => post.path)).toEqual(['/api/guests', '/api/charges']);
  } finally { guestGate.resolve(); chargeGate.resolve(); }
});

test('acknowledged guest survives charge rejection and a failed recent-list refresh', async ({ api, page }) => {
  api.chargeOutcome = 400;
  await open(page);
  await fillNew(page);
  api.failRecent = true;
  await submit(page).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByText(/האורח נשמר ונבחר בטופס.*החיוב נדחה/)).toBeVisible();
  await expect(drawer.getByRole('radio', { name: 'אורח קיים', exact: true })).toBeChecked();
  await expect(drawer.getByText(`${guest.fullName} — ${guest.phone}`, { exact: true })).toBeVisible();
  await expect(drawer.getByRole('spinbutton')).toHaveValue('1.15');
  await expect(drawer.getByLabel('תיאור', { exact: true })).toHaveValue('חיוב בדיקה');
  await expect(drawer.getByText('לא ניתן לטעון את האורחים האחרונים. אורח שכבר נשמר בטופס עדיין זמין.', { exact: true })).toBeVisible();
  api.chargeOutcome = 201;
  await submit(page).click();
  await expect(drawer).toHaveCount(0);
  expect(api.posts.map(post => post.path)).toEqual(['/api/guests', '/api/charges', '/api/charges']);
  expect(api.posts[2].body).toEqual(api.posts[1].body);
});

for (const outcome of ['abort', 500] as const) {
  test(`ambiguous guest outcome (${outcome}) does not automatically retry or send a charge`, async ({ api, page }) => {
    api.guestOutcome = outcome;
    await open(page);
    await fillNew(page);
    await submit(page).click();
    await expect(page.getByRole('dialog').getByText(/לא ניתן לוודא אם האורח נשמר/)).toBeVisible();
    await expect(submit(page)).toBeEnabled();
    expect(api.posts.map(post => post.path)).toEqual(['/api/guests']);
    await expect(page.getByRole('dialog').getByLabel('שם האורח', { exact: true })).toHaveValue(guest.fullName);
  });
}

test('ambiguous charge outcome retains the guest and warns before deliberate retry', async ({ api, page }) => {
  api.chargeOutcome = 'abort';
  await open(page);
  await fillNew(page);
  await submit(page).click();
  await expect(page.getByRole('dialog').getByText(/האורח נשמר ונבחר בטופס.*לא ניתן לוודא אם החיוב נשמר/)).toBeVisible();
  await expect(submit(page)).toBeEnabled();
  expect(api.posts).toHaveLength(2);
  api.chargeOutcome = 201;
  await submit(page).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(api.posts.map(post => post.path)).toEqual(['/api/guests', '/api/charges', '/api/charges']);
});

test('guest validation rejection is definite and recent-list errors have a retry action', async ({ api, page }) => {
  api.guestOutcome = 400;
  api.failRecent = true;
  await open(page);
  await fillNew(page);
  await submit(page).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByText(/פרטי האורח נדחו/)).toBeVisible();
  await expect(drawer.getByText(/לא ניתן לוודא/)).toHaveCount(0);
  expect(api.posts).toHaveLength(1);
  await drawer.getByRole('radio', { name: 'אורח קיים', exact: true }).check();
  const retry = drawer.getByRole('button', { name: 'נסה לטעון שוב', exact: true });
  await expect(retry).toBeVisible();
  api.failRecent = false;
  await retry.click();
  await expect(retry).toHaveCount(0);
  await drawer.getByRole('combobox').click();
  await expect(page.getByText('אין אורחים אחרונים', { exact: true })).toBeVisible();
});

for (const { stage, gateKey, path, count } of [
  { stage: 'guest', gateKey: 'guestGate', path: '/api/guests', count: 1 },
  { stage: 'charge', gateKey: 'chargeGate', path: '/api/charges', count: 2 },
] as const) {
  test(`leaving during ${stage} POST cannot close or reset a newly opened form`, async ({ api, page }) => {
    const gate = deferred();
    api[gateKey] = gate.promise;
    try {
      await open(page);
      await fillNew(page);
      await submit(page).click();
      await expect.poll(() => api.posts.length).toBe(count);
      await page.goBack();
      await expect(page).toHaveURL(/\/$/);
      await page.getByRole('navigation').getByRole('link').filter({ hasText: 'חיובים' }).click();
      await page.getByRole('button', { name: 'הוספת חיוב', exact: true }).click();
      const drawer = page.getByRole('dialog');
      await drawer.getByLabel('תיאור', { exact: true }).fill('טיוטה חדשה');
      const response = page.waitForResponse(result => result.url().endsWith(path) && result.request().method() === 'POST');
      const recentBefore = api.recentGets;
      gate.resolve();
      await response;
      await expect.poll(() => api.recentGets).toBeGreaterThan(recentBefore);
      // Observe the old response and its query invalidation before checking the new form.
      await expect(submit(page)).toBeEnabled();
      await expect(drawer).toBeVisible();
      await expect(drawer.getByLabel('תיאור', { exact: true })).toHaveValue('טיוטה חדשה');
      await expect(drawer.getByRole('radio', { name: 'חבר קהילה', exact: true })).toBeChecked();
      expect(api.posts).toHaveLength(count);
    } finally { gate.resolve(); }
  });
}
