import { devices, expect, test } from '@playwright/test';

const localDemo = process.env['WHATSAPP_LOCAL_UI'] === '1';
const appOrigin = 'http://127.0.0.1:4310';
const apiOrigin = 'http://127.0.0.1:4311';
const action = 'שלח תזכורת בוואטסאפ';

test.skip(!localDemo, 'Requires the isolated local WhatsApp demo.');

for (const viewport of ['Desktop', 'iPhone 13'] as const) {
  test(`local reminder through React and NestJS at ${viewport} viewport`, async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    const settings =
      viewport === 'Desktop' ? devices['Desktop Chrome'] : devices['iPhone 13'];
    const context = await browser.newContext(settings);
    const page = await context.newPage();
    try {
      page.setDefaultTimeout(12_000);
      await page.goto(appOrigin);
      await page.getByLabel('שם משתמש').fill('whatsapp-demo');
      await page.getByLabel('סיסמה').fill('synthetic-whatsapp-demo');
      const login = page.waitForResponse(
        (response) => response.url() === `${apiOrigin}/api/auth/login`,
      );
      await page.getByRole('button', { name: 'התחבר' }).click();
      const csrf = (await (await login).json()).csrfToken;
      const headers = { Origin: appOrigin, 'X-CSRF-Token': csrf };
      const firstName = `סינתטי ${viewport} ${Date.now()}`;
      const member = await page.request.post(`${apiOrigin}/api/members`, {
        headers,
        data: { firstName, lastName: 'בדיקה', phone: '0505550100' },
      });
      expect(member.status()).toBe(201);
      const memberId = (await member.json())._id;
      await page.getByRole('link', { name: 'חברים' }).click();
      await page
        .getByRole('article')
        .filter({ hasText: firstName })
        .getByRole('button', { name: 'פרטים' })
        .click();
      const drawer = page.getByRole('dialog');
      await expect(drawer.getByText('אין הסכמה מתועדת')).toBeVisible();

      await drawer.getByLabel('מספר לתזכורות').fill('050-5550101');
      await drawer.getByRole('button', { name: 'שמור מספר' }).click();
      await expect(drawer.getByLabel('מספר לתזכורות')).toHaveValue(
        '+972505550101',
      );
      await drawer
        .getByLabel('מקור ואסמכתה להסכמה שכבר ניתנה')
        .fill('אישור סינתטי');
      await drawer.getByLabel('מועד מתן ההסכמה').fill('2025-01-01T10:00');
      await drawer.getByRole('button', { name: 'תעד הסכמה' }).click();
      await expect(drawer.getByText('קיימת הסכמה מתועדת')).toBeVisible();

      const createCharge = async (amount: number, description: string) => {
        const response = await page.request.post(`${apiOrigin}/api/charges`, {
          headers,
          data: { payerType: 'member', memberId, amount, description },
        });
        expect(response.status()).toBe(201);
        return (await response.json())._id as string;
      };
      const success = `חיוב מוצלח ${firstName}`;
      await createCharge(125.5, success);
      await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden();
      const freshCharges = async () => {
        await page.goto(appOrigin);
        await page.getByRole('link', { name: 'חיובים' }).click();
        await expect(
          page.getByRole('heading', { name: 'חיובים', exact: true }),
        ).toBeVisible();
      };
      await freshCharges();
      await expect(page.getByText(success, { exact: true })).toBeVisible();
      const chargeRow = (description: string) =>
        page.getByText(description, { exact: true }).locator('xpath=../..');
      const successAction = chargeRow(success).getByRole('button', {
        name: action,
      });
      await successAction.click();
      const confirm = page.getByRole('dialog', {
        name: 'תזכורת בוואטסאפ · סימולציה מקומית',
      });
      await expect(
        confirm.getByText(`נמען: ${firstName}`, { exact: false }),
      ).toBeVisible();
      await expect(confirm.getByText('••••0101')).toBeVisible();
      await expect(confirm.getByText(/לגבי חיוב בסך ₪125.5/)).toBeVisible();
      await expect(confirm.getByText(success, { exact: false })).toBeVisible();
      await confirm.getByRole('button', { name: 'אשר שליחה מדומה' }).click();
      await expect(
        chargeRow(success).getByText('הספק המדומה קיבל את התזכורת לעיבוד'),
      ).toBeVisible();
      await freshCharges();
      await expect(successAction).toBeDisabled();

      const ambiguousA = `עמימות א ${firstName}`;
      const ambiguousB = `עמימות ב ${firstName}`;
      await createCharge(210, ambiguousA);
      await createCharge(210, ambiguousB);
      const raced = `תשלום מקביל ${firstName}`;
      const paidId = await createCharge(330, raced);
      await freshCharges();
      await page
        .getByText(firstName, { exact: false })
        .filter({ hasText: 'בדיקה' })
        .click();
      for (const description of [ambiguousA, ambiguousB]) {
        await expect(
          chargeRow(description).getByRole('button', { name: action }),
        ).toBeDisabled();
        await expect(
          chargeRow(description).getByText('יש כמה חיובים עם אותו סכום ותאריך'),
        ).toBeVisible();
      }
      await chargeRow(raced).getByRole('button', { name: action }).click();
      expect(
        (
          await page.request.patch(`${apiOrigin}/api/charges/${paidId}/pay`, {
            headers,
          })
        ).status(),
      ).toBe(200);
      await confirm.getByRole('button', { name: 'אשר שליחה מדומה' }).click();
      // Refetch can update the row inside the still-open group.
      await expect(
        chargeRow(raced).getByText('שולם', { exact: true }),
      ).toBeVisible();
      await expect(
        chargeRow(raced).getByRole('button', { name: action }),
      ).toHaveCount(0);

      await page.getByRole('link', { name: 'חברים' }).click();
      await page
        .getByRole('article')
        .filter({ hasText: firstName })
        .getByRole('button', { name: 'פרטים' })
        .click();
      await drawer.getByRole('button', { name: 'בטל הסכמה' }).click();
      await expect(drawer.getByText('ההסכמה בוטלה')).toBeVisible();
    } catch (error) {
      await test.info().attach('viewport state', {
        body: await page.locator('body').ariaSnapshot(),
        contentType: 'text/plain',
      });
      throw error;
    } finally {
      await context.close();
    }
  });
}
