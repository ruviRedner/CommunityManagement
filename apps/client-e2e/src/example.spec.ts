import { mockAuthenticatedSession } from './support/auth';
import { test, expect, type Page } from '@playwright/test';
import type { DashboardSummary, Member } from '@community-management/shared-types';

const summary: DashboardSummary = {
  balance: 70, openDebts: 50, paidIncome: 100, expenses: 30, membersCount: 1,
};
const member: Member = {
  _id: '507f1f77bcf86cd799439011', firstName: 'בדיקה', lastName: 'קהילה',
  phone: '0501234567', notes: '', createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

test('dashboard, member navigation and add-member form work with mocked data', async ({ context, page }) => {
  const unexpected: string[] = [];
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await context.route('**/*', async route => {
      if (await mockAuthenticatedSession(route)) return;
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === 'http://127.0.0.1:39999') {
      const fixtures: Record<string, unknown> = {
        '/api/dashboard/summary': summary, '/api/members': [member], '/api/charges': [],
      };
      if (request.method() === 'GET' && Object.prototype.hasOwnProperty.call(fixtures, url.pathname)) {
        await route.fulfill({ json: fixtures[url.pathname] });
        return;
      }
    } else if (url.origin === 'http://127.0.0.1:4201' && !url.pathname.startsWith('/api')) {
      await route.continue();
      return;
    }
    unexpected.push(`${request.method()} ${url.origin}${url.pathname}`);
    await route.abort();
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'לוח בקרה' })).toBeVisible();
  for (const [label, amount] of [
    ['יתרה בקופה', '₪70'],
    ['חובות פתוחים', '₪50'],
    ['הכנסות ששולמו', '₪100'],
    ['סה״כ הוצאות', '₪30'],
  ]) {
    const card = page.getByRole('article').filter({
      has: page.getByText(label, { exact: true }),
    });
    await expect(card).toHaveCount(1);
    await expect(card.getByText(amount, { exact: true })).toBeVisible();
  }
  await page.getByRole('navigation').getByRole('link').filter({ hasText: 'חברים' }).click();
  await expect(page).toHaveURL(/\/members$/);
  await expect(page.getByRole('heading', { name: 'חברי הקהילה' })).toBeVisible();
  await expect(page.getByText('בדיקה קהילה', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'הוספת חבר', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByLabel('שם פרטי')).toBeVisible();
  expect(unexpected).toEqual([]);
  expect(pageErrors).toEqual([]);
});

const financialMember = { ...member };
const financialCharges = (amounts: number[]) => amounts.map((amount, index) => ({
  _id: `507f1f77bcf86cd79943902${String(index).padStart(2, '0')}`,
  payerType: 'member', memberId: financialMember, guestId: null, amount,
  description: `חיוב בדיקה ${index + 1}`, status: 'pending', paidAt: null,
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
}));

async function mockFinancialApi(context: import('@playwright/test').BrowserContext, amounts = [1.1, 2.2]) {
  const unexpected: string[] = [];
  const posts: { path: string; body: Record<string, unknown> }[] = [];
  await context.route('**/*', async route => {
      if (await mockAuthenticatedSession(route)) return;
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === 'http://127.0.0.1:39999') {
      const fixtures: Record<string, unknown> = {
        '/api/dashboard/summary': { balance: 2.1, openDebts: 3.3, paidIncome: 3.3, expenses: 1.2, membersCount: 1 },
        '/api/members': [financialMember],
        '/api/guests/recent': [],
        '/api/charges': financialCharges(amounts),
        '/api/expenses': [{ _id: '507f1f77bcf86cd799439099', title: 'הוצאה לבדיקה', description: 'בדיקה', amount: 1.2, expenseDate: '2026-01-01T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }],
      };
      if (request.method() === 'GET' && Object.prototype.hasOwnProperty.call(fixtures, url.pathname)) {
        await route.fulfill({ json: fixtures[url.pathname] });
        return;
      }
      if (request.method() === 'POST' && ['/api/charges', '/api/expenses'].includes(url.pathname)) {
        const body = request.postDataJSON();
        posts.push({ path: url.pathname, body });
        await route.fulfill({ status: 201, json: { ...body, _id: '507f1f77bcf86cd799439098' } });
        return;
      }
    } else if (url.origin === 'http://127.0.0.1:4201' && !url.pathname.startsWith('/api')) {
      await route.continue();
      return;
    }
    unexpected.push(`${request.method()} ${url.origin}${url.pathname}`);
    await route.abort();
  });
  return { posts, unexpected };
}

async function navigateTo(page: Page, destination: 'members' | 'charges' | 'expenses') {
  const labels = { members: 'חברים', charges: 'חיובים', expenses: 'הוצאות' };
  await page.goto('/');
  await page.getByRole('navigation').getByRole('link').filter({ hasText: labels[destination] }).click();
  await expect(page).toHaveURL(new RegExp(`/${destination}$`));
}

test('fractional money agrees across dashboard, member details, charge groups and expenses', async ({ context, page }) => {
  const { unexpected } = await mockFinancialApi(context);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  for (const [label, amount] of [['יתרה בקופה', '₪2.10'], ['חובות פתוחים', '₪3.30'], ['הכנסות ששולמו', '₪3.30'], ['סה״כ הוצאות', '₪1.20']]) {
    const card = page.getByRole('article').filter({ has: page.getByText(label, { exact: true }) });
    await expect(card.getByText(amount, { exact: true })).toBeVisible();
  }
  await navigateTo(page, 'members');
  const memberCard = page.getByRole('article').filter({ hasText: 'בדיקה קהילה' });
  await expect(memberCard.getByText('חוב פתוח: ₪3.30', { exact: true })).toBeVisible();
  await memberCard.getByRole('button', { name: 'פרטים', exact: true }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByText('₪3.30', { exact: true })).toBeVisible();
  await expect(drawer.getByText('₪1.10', { exact: true })).toBeVisible();
  await expect(drawer.getByText('₪2.20', { exact: true })).toBeVisible();
  await navigateTo(page, 'charges');
  await expect(page.getByRole('heading', { name: 'חיובים', exact: true })).toBeVisible();
  const chargeGroup = page.getByRole('button').filter({
    has: page.getByText('בדיקה קהילה', { exact: true }),
  });
  await expect(chargeGroup.getByText('₪3.30', { exact: true })).toBeVisible();
  await chargeGroup.click();
  await expect(page.getByText('₪1.10', { exact: true })).toBeVisible();
  await expect(page.getByText('₪2.20', { exact: true })).toBeVisible();
  await navigateTo(page, 'expenses');
  const expenseCard = page.getByRole('article').filter({ hasText: 'הוצאה לבדיקה' });
  await expect(expenseCard.getByText('₪1.20', { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
  expect(unexpected).toEqual([]);
});

for (const amounts of [[1.005, 1], [999999999999.99, 1]]) {
  test(`unsupported member and group totals stay unavailable (${amounts[0]})`, async ({ context, page }) => {
    const { unexpected } = await mockFinancialApi(context, amounts);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await navigateTo(page, 'members');
    const card = page.getByRole('article').filter({ hasText: 'בדיקה קהילה' });
    await expect(card.getByText('סכום לא זמין — נתונים כספיים לא נתמכים', { exact: true })).toBeVisible();
    await expect(card.getByText('אין חוב פתוח', { exact: true })).toHaveCount(0);
    await card.getByRole('button', { name: 'פרטים', exact: true }).click();
    await expect(page.getByRole('dialog').getByText('סכום לא זמין — נתונים כספיים לא נתמכים', { exact: true }).first()).toBeVisible();
    await navigateTo(page, 'charges');
    await expect(page.getByText('סכום לא זמין — נתונים כספיים לא נתמכים', { exact: true }).first()).toBeVisible();
    expect(errors).toEqual([]);
    expect(unexpected).toEqual([]);
  });
}

const formCases = [
  {
    kind: 'charges' as const, openLabel: 'הוספת חיוב', submitLabel: 'הוסף חיוב',
    prepare: async (page: Page) => {
      await page.getByRole('dialog').getByRole('combobox').click();
      await page.locator('.ant-select-dropdown:visible').getByText('בדיקה קהילה', { exact: true }).click();
    },
  },
  {
    kind: 'expenses' as const, openLabel: 'הוספת הוצאה', submitLabel: 'הוסף הוצאה',
    prepare: async (page: Page) => {
      const drawer = page.getByRole('dialog');
      await drawer.getByLabel('כותרת', { exact: true }).fill('הוצאה סינתטית');
      await drawer.getByLabel('תאריך ההוצאה', { exact: true }).click();
      await page.locator('.ant-picker-cell-in-view .ant-picker-cell-inner').first().click();
    },
  },
];

for (const { kind, openLabel, submitLabel, prepare } of formCases) {
  test(`${kind} form rejects fractional agorot without rounding and submits numeric shekels`, async ({ context, page }) => {
    const { posts, unexpected } = await mockFinancialApi(context);
    await navigateTo(page, kind);
    await page.getByRole('button', { name: openLabel, exact: true }).click();
    const drawer = page.getByRole('dialog');
    await prepare(page);
    await drawer.getByLabel('תיאור', { exact: true }).fill('בדיקת דיוק');
    const input = drawer.getByRole('spinbutton');
    await input.fill('1.005');
    const submit = drawer.getByRole('button', { name: submitLabel, exact: true });
    await submit.click();
    await expect(drawer.getByText('יש להזין סכום בין 1 ל־999,999,999,999.99 עם עד שתי ספרות אחרי הנקודה', { exact: true })).toBeVisible();
    await expect(input).toHaveValue('1.005');
    expect(posts).toHaveLength(0);
    await input.fill('1000000000000');
    await submit.click();
    await expect(drawer.getByText('יש להזין סכום בין 1 ל־999,999,999,999.99 עם עד שתי ספרות אחרי הנקודה', { exact: true })).toBeVisible();
    expect(posts).toHaveLength(0);
    await input.fill('1.15');
    await submit.click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(posts).toHaveLength(1);
    expect(posts[0].path).toBe(`/api/${kind}`);
    expect(posts[0].body.amount).toBe(1.15);
    expect(posts[0].body).not.toHaveProperty('amountMinor');
    expect(unexpected).toEqual([]);
  });
}
