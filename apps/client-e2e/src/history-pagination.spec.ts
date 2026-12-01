import { devices, expect, test, type Page } from '@playwright/test';
import type { HistoryPage } from '@community-management/shared-types';

import { mockAuthenticatedSession } from './support/auth';

const olderLabel = 'טען פעולות קודמות';
const title = (index: number) => `פעולה ${index + 1}`;

async function openHistory(page: Page, count: number, failOlder = false) {
  const requests: (string | null)[] = [];
  let failures = failOlder ? 2 : 0;
  const rows = Array.from({ length: count }, (_, index) => ({
    _id: String(count - index),
    action: 'member_created',
    entityType: 'member',
    entityId: 'same-member',
    title: title(index),
    description: 'פעולת בדיקה',
    createdAt: '2026-01-02T10:00:00.000Z',
  }));

  let releaseFailure!: () => void;
  const firstFailureGate = new Promise<void>((resolve) => {
    releaseFailure = resolve;
  });
  await page.route('http://127.0.0.1:39999/api/**', async (route) => {
    if (await mockAuthenticatedSession(route)) return;
    const url = new URL(route.request().url());
    if (url.pathname === '/api/dashboard/summary') {
      return route.fulfill({
        json: {
          balance: 0,
          openDebts: 0,
          paidIncome: 0,
          expenses: 0,
          membersCount: 0,
        },
      });
    }
    if (url.pathname !== '/api/history/page') return route.abort();

    const cursor = url.searchParams.get('cursor');
    requests.push(cursor);
    if (cursor === '100' && failures > 0) {
      if (failures-- === 2) await firstFailureGate;
      return route.fulfill({
        status: 500,
        json: { message: 'Synthetic request failure' },
      });
    }
    const offset = Number(cursor ?? 0);
    const result: HistoryPage = {
      records: rows.slice(offset, offset + 100),
      ...(offset + 100 < rows.length
        ? { nextCursor: String(offset + 100) }
        : {}),
    };
    return route.fulfill({ json: result });
  });

  await page.goto('/');
  await page
    .getByRole('navigation')
    .getByRole('link', { name: 'היסטוריה' })
    .click();
  await expect(page.getByRole('heading', { name: 'היסטוריה' })).toBeVisible();
  await expect(page.getByText('עד 100 הפעולות האחרונות במערכת')).toHaveCount(0);
  return { requests, releaseFailure };
}

test('empty history has no older actions to load', async ({ page }) => {
  const { requests } = await openHistory(page, 0);
  await expect(page.getByText('עדיין לא בוצעו פעולות')).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(0);
  await expect(page.getByRole('button', { name: olderLabel })).toHaveCount(0);
  expect(requests).toContain(null);
  expect(requests.filter((cursor) => cursor !== null)).toEqual([]);
});

for (const count of [99, 100]) {
  test(`history hides pagination for exactly ${count} actions`, async ({
    page,
  }) => {
    const { requests } = await openHistory(page, count);
    await expect(page.getByRole('article')).toHaveCount(count);
    await expect(page.getByRole('button', { name: olderLabel })).toHaveCount(0);
    expect(requests).toContain(null);
    expect(requests.filter((cursor) => cursor !== null)).toEqual([]);
  });
}

test('the 101st action is reachable and hides the control', async ({
  page,
}) => {
  const { requests } = await openHistory(page, 101);
  const older = page.getByRole('button', { name: olderLabel });
  await expect(page.getByRole('article')).toHaveCount(100);
  await older.click();
  await expect(page.getByRole('article')).toHaveCount(101);
  await expect(older).toHaveCount(0);
  expect(requests).toContain(null);
  expect(requests.filter((cursor) => cursor !== null)).toEqual(['100']);
});

function testAppendingOlderHistory() {
  test('appends 100, 100 and 5 records and retries without losing the list', async ({
    page,
  }) => {
    const { requests, releaseFailure } = await openHistory(page, 205, true);
    const older = page.getByRole('button', { name: olderLabel });
    const articles = page.getByRole('article');
    const main = page.getByRole('main');

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(articles).toHaveCount(100);
    await older.scrollIntoViewIfNeeded();
    expect(await main.evaluate((element) => element.scrollTop)).toBeGreaterThan(
      0,
    );
    await older.click();
    try {
      await expect(older).toBeDisabled();
      await expect(articles).toHaveCount(100);
    } finally {
      releaseFailure();
    }
    const error = page.getByText(
      'לא ניתן לטעון פעולות קודמות. אפשר לנסות שוב.',
    );
    await expect(error).toBeVisible();
    await expect(articles).toHaveCount(100);
    await expect(older).toBeEnabled();

    await older.scrollIntoViewIfNeeded();
    const position = await main.evaluate((element) => element.scrollTop);
    await older.click();
    await expect(articles).toHaveCount(200);
    await expect(error).toHaveCount(0);
    expect(
      Math.abs(
        (await main.evaluate((element) => element.scrollTop)) - position,
      ),
    ).toBeLessThanOrEqual(2);
    await older.click();
    await expect(articles).toHaveCount(205);
    await expect(older).toHaveCount(0);
    await expect(articles.locator('strong')).toHaveText(
      Array.from({ length: 205 }, (_, index) => title(index)),
    );
    expect(requests).toContain(null);
    expect(requests.filter((cursor) => cursor !== null)).toEqual([
      '100',
      '100',
      '100',
      '200',
    ]);
  });
}

test.describe('desktop', () => {
  testAppendingOlderHistory();
});

test.describe('iPhone emulation', () => {
  const { viewport, isMobile, hasTouch, userAgent } = devices['iPhone 13'];
  test.use({ viewport, isMobile, hasTouch, userAgent });
  testAppendingOlderHistory();
});
