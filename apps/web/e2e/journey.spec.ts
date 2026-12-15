import { expect, test, type Page } from '@playwright/test';
import { adminLogin } from './helpers';
import path from 'node:path';

const SAMPLES = [1, 2, 3].map((n) => path.resolve(__dirname, `../public/samples/sample-${n}.jpg`));
const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${test.info().project.name}-${name}.png`, fullPage: false });

async function login(page: Page, phone: string) {
  await page.getByLabel('Mobile number').fill(phone);
  await page.getByTestId('otp-send').click();
  await page.getByLabel('6-digit code').fill('123456');
  await page.getByTestId('otp-verify').click();
}

test('guest designs a calendar, checks out with OTP, pays (test mode) and admin fulfils it', async ({ page, browser }, info) => {
  const phone = info.project.name === 'mobile' ? '9876501111' : '9876502222';

  // 1. Browse without logging in
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
  await shot(page, '01-home');

  // 2. Select a product
  await page.goto('/products/classic-wall-calendar');
  await expect(page.getByRole('heading', { name: 'Classic Wall Calendar' })).toBeVisible();
  await shot(page, '02-product');
  await page.getByTestId('personalise-cta').click();

  // 3. Quick Customize: template → photos → name → dates
  await expect(page).toHaveURL(/\/create/);
  await page.locator('[data-testid^="template-"]:not([data-testid^="template-filter-"])').first().click();
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('quick-photo-input').setInputFiles(SAMPLES);
  await expect(page.getByText('Selected 3 photos')).toBeVisible({ timeout: 60_000 });
  await shot(page, '03-photos');
  await page.getByTestId('wizard-next').click();
  await page.getByLabel('Name for the cover').fill('The Menon Family');
  await page.getByTestId('wizard-next').click();
  await page.getByRole('button', { name: 'Add a date' }).click();
  await page.getByLabel('Name', { exact: true }).fill("Amma's birthday");
  await page.getByRole('textbox', { name: 'Date' }).fill('2027-03-14');
  await page.getByRole('button', { name: 'Save date' }).click();
  await expect(page.getByText("Amma's birthday")).toBeVisible();
  await page.getByTestId('wizard-create').click();

  // 4. Studio opens with a full preview of every month
  await expect(page).toHaveURL(/\/studio\//, { timeout: 120_000 });
  await expect(page.getByText(/Preview ·/)).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  await shot(page, '04-preview');
  await page.getByRole('button', { name: 'Next page' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('editor-canvas')).toBeVisible();
  await page.waitForTimeout(1500);
  await shot(page, '05-studio');

  // An idle editor must not keep autosaving
  let puts = 0;
  page.on('request', (r) => {
    if (r.method() === 'PUT' && r.url().includes('/api/v1/designs/')) puts++;
  });
  await page.waitForTimeout(6000);
  expect(puts).toBe(0);

  // 5. Edit: change a design setting and confirm autosave + undo/redo
  if (info.project.name === 'mobile') {
    await page.getByRole('button', { name: 'Dates' }).click();
  } else {
    await page.getByRole('button', { name: 'Dates' }).first().click();
  }
  await page.getByRole('radio', { name: 'Sunday' }).click();
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved', { timeout: 20_000 });
  if (info.project.name === 'mobile') await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Redo' })).toBeEnabled();
  await page.getByRole('button', { name: 'Redo' }).click();
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved', { timeout: 20_000 });

  // Persistence: a reload restores the design from the server
  await page.reload();
  await expect(page.getByTestId('editor-canvas')).toBeVisible({ timeout: 60_000 });

  // 6. Add to cart
  await page.getByTestId('add-to-cart').click();
  const anyway = page.getByRole('button', { name: 'Continue anyway' });
  if (await anyway.isVisible({ timeout: 4000 }).catch(() => false)) await anyway.click();
  await expect(page).toHaveURL(/\/cart/, { timeout: 90_000 });
  await expect(page.getByTestId('cart-item')).toHaveCount(1);
  await shot(page, '06-cart');

  // 7. Checkout requires OTP login (guest cart survives)
  await page.getByTestId('go-checkout').click();
  await expect(page).toHaveURL(/\/login/, { timeout: 30_000 }); // first visit compiles /checkout in dev
  await login(page, phone);
  await expect(page).toHaveURL(/\/checkout/, { timeout: 30_000 });
  await page.getByLabel('Full name').fill('Asha Nair');
  await page.locator('#email').fill('asha@example.com');
  await page.getByLabel('Recipient name').fill('Asha Nair');
  await page.getByLabel('Recipient mobile').fill(phone);
  await page.getByLabel('House / flat, street').fill('12 MG Road, Panampilly Nagar');
  await page.getByLabel('PIN code').fill('682036');
  await page.getByLabel('City').fill('Kochi');
  await page.getByLabel('State').selectOption('Kerala');
  await page.locator('label[for="accept_rights"]').click();
  await page.locator('label[for="accept_terms"]').click();
  await expect(page.getByTestId('order-total')).toContainText('₹');
  await shot(page, '07-checkout');

  // 8. Pay (test mode simulator → backend signature + server-side verification)
  await page.getByTestId('place-order').click();
  await expect(page.getByText('Payments are in TEST MODE')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('mock-pay-success').click();

  // 9. Confirmation generated from backend-verified payment
  await expect(page).toHaveURL(/\/orders\/CAL\w+\/confirmation/, { timeout: 30_000 });
  await expect(page.getByText(/Thank you/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('payment-id')).toContainText('pay_mock');
  await shot(page, '08-confirmation');
  const orderNumber = (await page.getByTestId('order-number').textContent())?.trim() ?? '';
  expect(orderNumber).toMatch(/^CAL/);

  // 10. Admin views the order, reviews the generated print PDF and runs fulfilment
  const admin = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  await adminLogin(admin); // shared helper: waits out the OTP resend cooldown if another spec just logged in
  await admin.goto(`/admin/orders?`);
  await admin.getByLabel('Search orders').fill(orderNumber);
  await admin.getByRole('button', { name: 'Search' }).click();
  await admin.getByTestId('admin-order-link').first().click();
  await expect(admin.getByRole('heading', { name: `Order ${orderNumber}` })).toBeVisible({ timeout: 30_000 }); // first visit compiles the route in dev
  await expect(admin.getByText('Preflight passed')).toBeVisible({ timeout: 60_000 });
  await expect(admin.getByTestId('download-pdf')).toBeVisible();
  await admin.screenshot({ path: `test-results/shots/${info.project.name}-09-admin-order.png` });
  await admin.getByTestId('approve-job').click();
  await expect(admin.getByText('Ready for printing').first()).toBeVisible();
  for (const label of ['Mark sent to printer', 'Mark printing', 'Mark printed']) {
    await admin.getByRole('button', { name: label }).click();
    await expect(admin.getByRole('button', { name: label })).toHaveCount(0);
  }
  await admin.getByLabel('Quality check passed').click();
  await expect(admin.getByLabel('Quality check passed')).toBeChecked();
  await admin.getByLabel('Packed', { exact: true }).click();
  await expect(admin.getByLabel('Packed', { exact: true })).toBeChecked();
  await expect(admin.getByText('Packed').first()).toBeVisible();
  await admin.getByRole('button', { name: 'Add shipment' }).click();
  await admin.getByLabel('Courier', { exact: true }).fill('Test Courier');
  await admin.getByLabel('Tracking number (AWB)').fill('AWB123456');
  await admin.getByRole('button', { name: 'Save shipment' }).click();
  await expect(admin.getByText('Dispatched').first()).toBeVisible({ timeout: 15_000 });
  await admin.close();
});
