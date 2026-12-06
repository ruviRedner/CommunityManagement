import { test, expect, type Page } from '@playwright/test';
import type { Charge, HistoryRecord } from '@community-management/shared-types';
import { mockAuthenticatedSession } from './support/auth';

const getCount = (counts: Map<string, number>, path: string) => counts.get(path) ?? 0;
const stamp = '2026-01-02T00:00:00.000Z';
const summaries = [
  { paidIncome: 0, openDebts: 175.65, expenses: 30.25, balance: -30.25, membersCount: 2 },
  { paidIncome: 100.10, openDebts: 75.55, expenses: 30.25, balance: 69.85, membersCount: 2 },
  { paidIncome: 150.30, openDebts: 25.35, expenses: 30.25, balance: 120.05, membersCount: 2 },
  { paidIncome: 150.30, openDebts: 25.35, expenses: 20.15, balance: 130.15, membersCount: 2 },
];
const displays = [
  ['-₪30.25', '₪175.65', '₪0', '₪30.25'],
  ['₪69.85', '₪75.55', '₪100.10', '₪30.25'],
  ['₪120.05', '₪25.35', '₪150.30', '₪30.25'],
  ['₪130.15', '₪25.35', '₪150.30', '₪20.15'],
];
const navigate = (page: Page, label: string) => page.getByRole('navigation').getByRole('link').filter({ hasText: label }).click();

test('payments and expense deletion refresh fresh dashboard/history caches without reloading', async ({ page, context }) => {
  // Freeze Date only, not timers: natural staleTime expiry cannot make this test pass.
  await page.clock.setFixedTime(new Date());
  const members = [
    { _id: 'member1', firstName: 'Synthetic', lastName: 'Member', phone: '0501234567', notes: '', createdAt: stamp, updatedAt: stamp },
    { _id: 'member2', firstName: 'Second', lastName: 'Member', phone: '0501234568', notes: '', createdAt: stamp, updatedAt: stamp },
  ];
  const guest = { _id: 'guest1', fullName: 'Synthetic Guest', phone: '0501234569', note: 'Synthetic visit' };
  const rows: Charge[] = [
    { _id: 'charge1', payerType: 'member', memberId: members[0], guestId: null, amount: 100.10, description: 'Member event', status: 'pending', paidAt: null, createdAt: stamp, updatedAt: stamp },
    { _id: 'charge2', payerType: 'guest', memberId: null, guestId: guest, amount: 50.20, description: 'Guest event', status: 'pending', paidAt: null, createdAt: stamp, updatedAt: stamp },
    { _id: 'charge3', payerType: 'member', memberId: members[1], guestId: null, amount: 25.35, description: 'Pending event', status: 'pending', paidAt: null, createdAt: stamp, updatedAt: stamp },
  ];
  let expenses = [
    { _id: 'expense1', title: 'Expense A', amount: 20.15, description: 'Synthetic supplies', expenseDate: stamp, createdAt: stamp, updatedAt: stamp },
    { _id: 'expense2', title: 'Expense B', amount: 10.10, description: 'Synthetic supplies', expenseDate: stamp, createdAt: stamp, updatedAt: stamp },
  ];
  const history: HistoryRecord[] = [
    { _id: 'history-member1', action: 'member_created', entityType: 'member', entityId: 'member1', title: 'נוסף חבר חדש', description: 'Synthetic Member נוסף לרשימת חברי הקהילה', metadata: { phone: '0501234567' }, createdAt: stamp },
    { _id: 'history-member2', action: 'member_created', entityType: 'member', entityId: 'member2', title: 'נוסף חבר חדש', description: 'Second Member נוסף לרשימת חברי הקהילה', metadata: { phone: '0501234568' }, createdAt: stamp },
    { _id: 'history-guest', action: 'guest_created', entityType: 'guest', entityId: 'guest1', title: 'נוסף אורח חדש', description: 'Synthetic Guest נוסף לרשימת האורחים', metadata: { phone: '0501234569', note: 'Synthetic visit' }, createdAt: stamp },
    { _id: 'history-charge1', action: 'charge_created', entityType: 'charge', entityId: 'charge1', title: 'נוצר חיוב חדש', description: 'נוצר חיוב בסך ₪100.1 עבור Synthetic Member: Member event', metadata: { amount: 100.10, payerType: 'member' }, createdAt: stamp },
    { _id: 'history-charge2', action: 'charge_created', entityType: 'charge', entityId: 'charge2', title: 'נוצר חיוב חדש', description: 'נוצר חיוב בסך ₪50.2 עבור Synthetic Guest: Guest event', metadata: { amount: 50.20, payerType: 'guest' }, createdAt: stamp },
    { _id: 'history-charge3', action: 'charge_created', entityType: 'charge', entityId: 'charge3', title: 'נוצר חיוב חדש', description: 'נוצר חיוב בסך ₪25.35 עבור Second Member: Pending event', metadata: { amount: 25.35, payerType: 'member' }, createdAt: stamp },
    { _id: 'history-a', action: 'expense_created', entityType: 'expense', entityId: 'expense1', title: 'נוספה הוצאה', description: 'נוספה הוצאה בסך ₪20.15 עבור Expense A', metadata: { amount: 20.15, description: 'Synthetic supplies', expenseDate: stamp }, createdAt: stamp },
    { _id: 'history-b', action: 'expense_created', entityType: 'expense', entityId: 'expense2', title: 'נוספה הוצאה', description: 'נוספה הוצאה בסך ₪10.1 עבור Expense B', metadata: { amount: 10.10, description: 'Synthetic supplies', expenseDate: stamp }, createdAt: stamp },
  ];
  const additions = [
    { _id: 'history-pay1', action: 'charge_paid', entityType: 'charge', entityId: 'charge1', title: 'חיוב סומן כשולם', description: 'Synthetic Member שילם ₪100.1 עבור Member event', metadata: { amount: 100.10, paidAt: stamp }, createdAt: stamp },
    { _id: 'history-pay2', action: 'charge_paid', entityType: 'charge', entityId: 'charge2', title: 'חיוב סומן כשולם', description: 'Synthetic Guest שילם ₪50.2 עבור Guest event', metadata: { amount: 50.20, paidAt: stamp }, createdAt: stamp },
    { _id: 'history-delete', action: 'expense_deleted', entityType: 'expense', entityId: 'expense2', title: 'הוצאה נמחקה', description: 'Expense B — ₪10.1', metadata: { amount: 10.10, title: 'Expense B' }, createdAt: stamp },
  ];
  let stage = 0;
  const gets = new Map<string, number>();
  const mutations: { method: string; path: string; csrf?: string; body: string | null }[] = [];
  const unexpected: string[] = []; const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await context.route('**/*', async route => {
    if (await mockAuthenticatedSession(route)) return;
    const request = route.request(); const url = new URL(request.url());
    if (url.origin === 'http://127.0.0.1:4201' && !url.pathname.startsWith('/api')) return route.continue();
    if (url.origin === 'http://127.0.0.1:39999') {
      if (request.method() === 'GET') {
        gets.set(url.pathname, (gets.get(url.pathname) ?? 0) + 1);
        const responses: Record<string, unknown> = { '/api/dashboard/summary': summaries[stage], '/api/charges': rows, '/api/expenses': expenses, '/api/history/page': { records: history }, '/api/members': members, '/api/guests/recent': [guest] };
        if (Object.prototype.hasOwnProperty.call(responses, url.pathname)) return route.fulfill({ json: responses[url.pathname] });
      }
      const expected = [{ method: 'PATCH', path: '/api/charges/charge1/pay' }, { method: 'PATCH', path: '/api/charges/charge2/pay' }, { method: 'DELETE', path: '/api/expenses/expense2' }][stage];
      if (expected && request.method() === expected.method && url.pathname === expected.path) {
        mutations.push({ ...expected, csrf: request.headers()['x-csrf-token'], body: request.postData() });
        history.unshift(additions[stage]);
        if (stage < 2) {
          const row = rows[stage]; row.status = 'paid'; row.paidAt = stamp;
          stage++;
          return route.fulfill({ json: { ...row, memberId: row.memberId?._id ?? null, guestId: row.guestId?._id ?? null } });
        }
        expenses = expenses.filter(row => row._id !== 'expense2'); stage++;
        return route.fulfill({ status: 200, body: '' });
      }
    }
    unexpected.push(`${request.method()} ${url.origin}${url.pathname}`); return route.abort();
  });
  const checkDashboard = async (index: number) => {
    await expect(page.getByRole('heading', { name: 'לוח בקרה', exact: true })).toBeVisible();
    const labels = ['יתרה בקופה', 'חובות פתוחים', 'הכנסות ששולמו', 'סה״כ הוצאות'];
    for (let column = 0; column < labels.length; column++) {
      const card = page.getByRole('article').filter({ has: page.getByText(labels[column], { exact: true }) });
      await expect(card.getByText(displays[index][column], { exact: true })).toBeVisible();
    }
  };
  await page.goto('/'); await checkDashboard(0);
  await navigate(page, 'היסטוריה');
  await expect(page.getByText('נוספה הוצאה בסך ₪10.1 עבור Expense B', { exact: true })).toBeVisible();
  const initialSummaryGets = gets.get('/api/dashboard/summary');
  await navigate(page, 'בית'); await checkDashboard(0);
  expect(gets.get('/api/dashboard/summary')).toBe(initialSummaryGets);
  for (const [index, description] of ['Member event', 'Guest event'].entries()) {
    const previousSummary = getCount(gets, '/api/dashboard/summary');
    const previousHistory = getCount(gets, '/api/history/page');
    await navigate(page, 'חיובים');
    const card = page.getByRole('article').filter({ has: page.getByText(description, { exact: true }) });
    // Rendering the pending card proves the initial GET has been consumed.
    await expect(card.getByRole('button', { name: 'סמן כשולם', exact: true })).toBeVisible();
    const previousCharges = getCount(gets, '/api/charges');
    expect(previousCharges).toBeGreaterThan(0);
    const refreshedCharges = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/api/charges' && response.request().method() === 'GET');
    await card.getByRole('button', { name: 'סמן כשולם', exact: true }).click();
    const refreshed = await refreshedCharges;
    expect(refreshed.status()).toBe(200);
    expect(await refreshed.finished()).toBeNull();
    await expect(card.getByText('שולם', { exact: true })).toBeVisible();
    expect(gets.get('/api/charges')).toBeGreaterThan(previousCharges);
    await navigate(page, 'בית'); await checkDashboard(index + 1);
    expect(gets.get('/api/dashboard/summary')).toBeGreaterThan(previousSummary);
    await navigate(page, 'היסטוריה');
    await expect(page.getByText(additions[index].description, { exact: true })).toBeVisible();
    await expect(page.getByText(additions[index].description, { exact: true })).toHaveCount(1);
    expect(gets.get('/api/history/page')).toBeGreaterThan(previousHistory);
  }
  const previousSummary = getCount(gets, '/api/dashboard/summary');
  const previousHistory = getCount(gets, '/api/history/page');
  await navigate(page, 'הוצאות');
  await expect(page.getByRole('article').filter({ hasText: 'Expense B' })).toBeVisible();
  const previousExpenses = getCount(gets, '/api/expenses');
  await page.getByRole('button', { name: 'מחיקת ההוצאה Expense B', exact: true }).click();
  await page.getByRole('button', { name: 'מחק', exact: true }).click();
  await expect(page.getByRole('article').filter({ hasText: 'Expense B' })).toHaveCount(0);
  expect(gets.get('/api/expenses')).toBeGreaterThan(previousExpenses);
  await navigate(page, 'בית'); await checkDashboard(3);
  expect(gets.get('/api/dashboard/summary')).toBeGreaterThan(previousSummary);
  await navigate(page, 'היסטוריה');
  await expect(page.getByText(additions[2].description, { exact: true })).toBeVisible();
  await expect(page.getByText('נוספה הוצאה בסך ₪10.1 עבור Expense B', { exact: true })).toBeVisible();
  expect(gets.get('/api/history/page')).toBeGreaterThan(previousHistory);
  await expect(page.getByRole('article')).toHaveCount(11);
  expect(mutations).toEqual([
    { method: 'PATCH', path: '/api/charges/charge1/pay', csrf: 'synthetic-csrf', body: null },
    { method: 'PATCH', path: '/api/charges/charge2/pay', csrf: 'synthetic-csrf', body: null },
    { method: 'DELETE', path: '/api/expenses/expense2', csrf: 'synthetic-csrf', body: null },
  ]);
  expect(errors).toEqual([]); expect(unexpected).toEqual([]);
});
