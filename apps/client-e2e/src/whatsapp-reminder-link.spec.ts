import { devices, expect, test } from '@playwright/test';
import type { Charge, ChargeMember } from '@community-management/shared-types';

import { mockAuthenticatedSession } from './support/auth';

const action = 'פתח תזכורת בוואטסאפ';
const timestamp = '2026-01-01T00:00:00.000Z';

function member(id: string, firstName: string, phone: string): ChargeMember {
  return { _id: id, firstName, lastName: 'בדיקה', phone };
}

function charge(
  id: string,
  payer: ChargeMember | null,
  amount: number,
  status: Charge['status'] = 'pending',
): Charge {
  return {
    _id: id,
    payerType: 'member',
    memberId: payer,
    guestId: null,
    description: id,
    amount,
    status,
    paidAt: status === 'paid' ? timestamp : null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

for (const layout of ['desktop', 'mobile'] as const) {
  test(`opens a per-charge draft in the ${layout} layout without sending`, async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext(
      layout === 'mobile' ? devices['iPhone 13'] : devices['Desktop Chrome'],
    );
    try {
      const page = await context.newPage();
      const payer = member('multi', 'חבר מרובה', '050-5550100');
      const rows = [
        charge('חיוב ראשון', payer, 125.5),
        charge('חיוב שני', payer, 210),
        charge('חיוב ששולם', payer, 310, 'paid'),
        charge(
          'חיוב יחיד בינלאומי',
          member('international', 'בינלאומי', '+972 52-5550101'),
          80,
        ),
        charge('חיוב יחיד מקומי', member('local', 'מקומי', '0545550102'), 40),
        charge(
          'טלפון שגוי',
          member('invalid', 'שגוי', '050-5550100 ext 9'),
          53,
        ),
        charge('טלפון חסר', member('missing', 'חסר', ''), 54),
        charge('חבר חסר', null, 56),
        {
          ...charge('חיוב אורח', null, 55),
          payerType: 'guest',
          guestId: {
            _id: 'guest',
            fullName: 'אורח בדיקה',
            phone: '0505550100',
            note: '',
          },
        },
      ];
      const externalRequests: string[] = [];
      const writes: string[] = [];
      await context.route('**/*', async (route) => {
        if (await mockAuthenticatedSession(route)) return;
        const url = new URL(route.request().url());
        if (url.origin === baseURL) return route.continue();
        if (
          url.origin === 'http://127.0.0.1:39999' &&
          route.request().method() === 'GET'
        ) {
          if (url.pathname === '/api/charges')
            return route.fulfill({ json: rows });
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
        }
        if (url.hostname === 'wa.me') externalRequests.push(url.href);
        else if (route.request().method() !== 'GET') writes.push(url.pathname);
        return route.abort();
      });

      await page.goto(baseURL ?? 'http://127.0.0.1:4201');
      await page.getByRole('link', { name: 'חיובים' }).click();
      await page.getByText('חבר מרובה בדיקה', { exact: true }).click();
      const row = (description: string) =>
        page.getByText(description, { exact: true }).locator('xpath=../..');

      for (const [description, recipient, amount] of [
        ['חיוב ראשון', '972505550100', '₪125.50'],
        ['חיוב שני', '972505550100', '₪210'],
        ['חיוב יחיד בינלאומי', '972525550101', '₪80'],
        ['חיוב יחיד מקומי', '972545550102', '₪40'],
      ]) {
        const link = row(description).getByRole('link', { name: action });
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute('target', '_blank');
        const url = new URL((await link.getAttribute('href')) ?? '');
        expect(url.origin).toBe('https://wa.me');
        expect(url.pathname).toBe(`/${recipient}`);
        expect(url.searchParams.get('text')).toBe(
          `שלום, רצינו להזכיר שיש לך חיוב פתוח בסך ${amount} בקהילה. אם כבר שילמת, אפשר לעדכן אותנו כאן. תודה!`,
        );
        const bounds = await link.boundingBox();
        expect(bounds?.height).toBeGreaterThanOrEqual(44);
        expect(bounds?.x).toBeGreaterThanOrEqual(0);
        if (layout === 'mobile' && bounds)
          expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
      }

      for (const description of [
        'חיוב ששולם',
        'טלפון שגוי',
        'טלפון חסר',
        'חבר חסר',
        'חיוב אורח',
      ]) {
        await expect(
          row(description).getByRole('link', { name: action }),
        ).toHaveCount(0);
      }
      expect(externalRequests).toEqual([]);
      const firstLink = row('חיוב ראשון').getByRole('link', { name: action });
      const draftUrl = await firstLink.getAttribute('href');
      // Abort navigation at the browser context, before any request reaches WhatsApp.
      await firstLink.click();
      await expect.poll(() => externalRequests).toEqual([draftUrl]);
      expect(writes).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
