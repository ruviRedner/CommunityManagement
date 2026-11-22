import { test, expect } from '@playwright/test';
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
