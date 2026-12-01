import { mockAuthenticatedSession } from './support/auth';
import { test, expect } from '@playwright/test';
import type { Charge } from '@community-management/shared-types';

test('history renders all known actions, unknown actions and unavailable dates safely', async ({ page, context }) => {
  const actions = ['member_created', 'guest_created', 'charge_created', 'charge_paid', 'expense_created', 'expense_deleted', 'future_action', 'constructor', '__proto__'];
  const icons = ['user-add', 'user', 'plus', 'check-circle', 'dollar', 'delete', 'history', 'history', 'history'];
  const errors: string[] = [];
  const unexpected: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await context.route('**/*', async route => {
      if (await mockAuthenticatedSession(route)) return;
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4201' && !url.pathname.startsWith('/api')) return route.continue();
    if (url.origin === 'http://127.0.0.1:39999' && route.request().method() === 'GET') {
      if (url.pathname === '/api/dashboard/summary') return route.fulfill({ json: { balance: 0, openDebts: 0, paidIncome: 0, expenses: 0, membersCount: 0 } });
      if (url.pathname === '/api/history/page') return route.fulfill({ json: { records: actions.map((action, index) => ({
        _id: String(index), action, entityType: 'expense', entityId: String(index), title: `Record ${index}`, description: `Stored ₪1.150 text ${index}`,
        ...(index === 6 ? {} : { metadata: index === 7 ? null : { extra: ['opaque'] } }),
        ...(index === 6 ? {} : { createdAt: index >= 7 ? 'invalid' : '2026-01-02T00:00:00.000Z' }),
      })) } });
    }
    unexpected.push(url.pathname); return route.abort();
  });
  await page.goto('/');
  await page.getByRole('navigation').getByRole('link').filter({ hasText: 'היסטוריה' }).click();
  await expect(page.getByRole('heading', { name: 'היסטוריה', exact: true })).toBeVisible();
  for (let index = 0; index < actions.length; index++) {
    const item = page.getByRole('article').filter({ has: page.getByText(`Record ${index}`, { exact: true }) });
    await expect(item).toHaveCount(1);
    await expect(item.getByText(`Stored ₪1.150 text ${index}`, { exact: true })).toBeVisible();
    await expect(item.getByRole('img', { name: icons[index], exact: true })).toBeVisible();
    const formattedDate = await page.evaluate(() => new Date('2026-01-02T00:00:00.000Z').toLocaleString('he-IL'));
    const expectedDates = [...Array<string>(6).fill(formattedDate), ...Array<string>(3).fill('תאריך לא זמין')];
    await expect(item.locator('time')).toHaveText(expectedDates[index]);
  }
  expect(errors).toEqual([]); expect(unexpected).toEqual([]);
});

for (const { failed, label } of [{ failed: false, label: 'empty list' }, { failed: true, label: 'failure' }]) {
  test(`history ${label} is explicit`, async ({ page, context }) => {
    const unexpected: string[] = [];
    await context.route('**/*', async route => {
      if (await mockAuthenticatedSession(route)) return;
      const url = new URL(route.request().url());
      if (url.origin === 'http://127.0.0.1:4201' && !url.pathname.startsWith('/api')) return route.continue();
      if (url.origin === 'http://127.0.0.1:39999' && route.request().method() === 'GET') {
        if (url.pathname === '/api/history/page') return route.fulfill({ status: failed ? 500 : 200, json: failed ? { message: 'Internal server error' } : { records: [] } });
        if (url.pathname === '/api/dashboard/summary') return route.fulfill({ json: { balance: 0, openDebts: 0, paidIncome: 0, expenses: 0, membersCount: 0 } });
      }
      unexpected.push(url.pathname); return route.abort();
    });
    await page.goto('/');
    await page.getByRole('navigation').getByRole('link').filter({ hasText: 'היסטוריה' }).click();
    await expect(page.getByText(failed ? 'לא ניתן לטעון את ההיסטוריה' : 'עדיין לא בוצעו פעולות', { exact: true })).toBeVisible();
    await expect(page.getByText(failed ? 'עדיין לא בוצעו פעולות' : 'לא ניתן לטעון את ההיסטוריה', { exact: true })).toHaveCount(0);
    expect(unexpected).toEqual([]);
  });
}

test('unresolved payers remain separate and visible with checked amounts and payment behavior', async ({ page, context }) => {
  const inputs: Omit<Charge, 'status' | 'paidAt' | 'createdAt' | 'updatedAt'>[] = [
    { _id: 'orphan1', payerType: 'member', memberId: null, guestId: null, amount: 1.1, description: 'Orphan one' },
    { _id: 'orphan2', payerType: 'member', memberId: null, guestId: null, amount: 2.2, description: 'Orphan two' },
    { _id: 'orphan3', payerType: 'guest', memberId: null, guestId: null, amount: 1.005, description: 'Unsupported guest amount' },
    { _id: 'known', payerType: 'member', memberId: { _id: 'member1', firstName: 'Known', lastName: 'Member', phone: '0501234567' }, guestId: null, amount: 3.3, description: 'Known charge' },
  ];
  const rows: Charge[] = inputs.map(row => ({ ...row, status: 'pending', paidAt: null, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }));
  const payments: string[] = [];
  const unexpected: string[] = [];
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await context.route('**/*', async route => {
      if (await mockAuthenticatedSession(route)) return;
    const url = new URL(route.request().url());
    if (url.origin === 'http://127.0.0.1:4201' && !url.pathname.startsWith('/api')) return route.continue();
    if (url.origin === 'http://127.0.0.1:39999') {
      if (route.request().method() === 'GET') {
        if (url.pathname === '/api/charges') return route.fulfill({ json: rows });
        if (url.pathname === '/api/dashboard/summary') return route.fulfill({ json: { balance: 0, openDebts: 3.3, paidIncome: 0, expenses: 0, membersCount: 1 } });
        if (['/api/members', '/api/guests/recent', '/api/history'].includes(url.pathname)) return route.fulfill({ json: [] });
      }
      if (route.request().method() === 'PATCH' && url.pathname === '/api/charges/orphan1/pay') {
        payments.push(url.pathname); rows[0].status = 'paid'; rows[0].paidAt = '2026-01-03T00:00:00.000Z';
        return route.fulfill({ json: rows[0] });
      }
    }
    unexpected.push(url.pathname); return route.abort();
  });
  await page.goto('/');
  await page.getByRole('navigation').getByRole('link').filter({ hasText: 'חיובים' }).click();
  const card = (description: string) => page.getByRole('article').filter({ has: page.getByText(description, { exact: true }) });
  for (const [description, amount] of [['Orphan one', '₪1.10'], ['Orphan two', '₪2.20']]) {
    await expect(card(description)).toHaveCount(1);
    await expect(card(description).getByText('פרטי משלם לא זמינים', { exact: true })).toBeVisible();
    const amounts = card(description).getByText(amount, { exact: true });
    await expect(amounts).toHaveCount(2);
    for (const element of await amounts.all()) await expect(element).toBeVisible();
  }
  await expect(card('Orphan one').getByText('Orphan two', { exact: true })).toHaveCount(0);
  await expect(card('Unsupported guest amount').getByText('סכום לא זמין — נתונים כספיים לא נתמכים', { exact: true })).toHaveCount(2);
  await expect(card('Known charge').getByText('Known Member', { exact: true })).toBeVisible();
  const knownAmounts = card('Known charge').getByText('₪3.30', { exact: true });
  await expect(knownAmounts).toHaveCount(2);
  for (const element of await knownAmounts.all()) await expect(element).toBeVisible();
  await card('Orphan one').getByRole('button').click();
  await expect(card('Orphan one').getByText('שולם', { exact: true })).toBeVisible();
  expect(payments).toEqual(['/api/charges/orphan1/pay']);
  expect(errors).toEqual([]); expect(unexpected).toEqual([]);
});
