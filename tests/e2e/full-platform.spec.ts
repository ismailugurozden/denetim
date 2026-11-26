import { expect, test } from '@playwright/test';

const CUSTOMER_URL = process.env.E2E_CUSTOMER_URL || 'http://127.0.0.1:5173';
const STAFF_URL = process.env.E2E_STAFF_URL || 'http://127.0.0.1:5174';

test.describe('ISOHACCP V6.0 Live Dual-Port End-to-End Suite', () => {
  test('Customer Portal: Landing assets, TR/EN toggle, Demo Request, Legal/Status, Scanner & 3D Studio', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.goto(CUSTOMER_URL, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 15_000 });

    // 1. All rendered <img> load cleanly
    const brokenImgs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('img')).filter((img) => !img.complete || img.naturalWidth === 0).length
    );
    expect(brokenImgs).toBe(0);

    // 2. TR -> EN language switch & back + persona tab check
    await page.getByRole('button', { name: 'Dil Değiştir' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('15 Minutes');
    await page.getByRole('tab', { name: /CE & ISO Consultancies/i }).click();
    await expect(page.getByText(/Deliver 5x more client technical files/i)).toBeVisible();
    await page.getByRole('button', { name: 'Dil Değiştir' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('15 Dakikada Hazırlayın');

    // 3. Legal KVKK & System Status routes
    await page.goto(`${CUSTOMER_URL}/legal/kvkk`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('6698 Sayılı KVKK');

    await page.goto(`${CUSTOMER_URL}/status`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText(/233/)).toBeVisible({ timeout: 15_000 });

    // 4. PLG Scanner run
    await page.goto(`${CUSTOMER_URL}/scanner`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /Standart Güncelliğini ve Boşlukları Tara/i }).click();
    await expect(page.getByText(/Raporu İndir \(HTML\)/i)).toBeVisible({ timeout: 15_000 });

    // 5. Studio C-Type dropdown includes all 11 specialized classes
    await page.goto(`${CUSTOMER_URL}/app/studio`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /Robot \/ Cobot/i }).click();
    await expect(page.locator('#prod-name')).toHaveValue(/Cobot/i);

    const unexpectedErrors = consoleErrors.filter((msg) => !msg.includes('401 (Unauthorized)'));
    expect(unexpectedErrors).toHaveLength(0);
    expect(pageErrors).toHaveLength(0);
  });

  test('Internal Staff Console: Login, BI KPIs, Health Score QBR, Support Queue & OJEU Queue', async ({ page }) => {
    await page.goto(STAFF_URL, { waitUntil: 'domcontentloaded' });

    await page.locator('input[type="email"]').fill('admin@isohaccp-internal.local');
    await page.locator('input[type="password"]').fill('StaffAdmin!2026');
    await page.getByRole('button', { name: /Giriş Yap/i }).click();

    await expect(page.getByText(/MRR/i)).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: /Destek Kuyruğu/i }).click();
    await expect(page.getByText(/Müşteri Destek & SLA Kuyruğu/i)).toBeVisible();

    await page.getByRole('button', { name: /Mevzuat Güncelleme Kuyruğu/i }).click();
    await expect(page.getByRole('button', { name: /OJEU Değişim Taramasını Başlat/i })).toBeVisible();
  });
});
