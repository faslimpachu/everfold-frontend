import { expect, test, type Frame, type Page } from '@playwright/test';
import path from 'node:path';
import { createGuestDesign } from './helpers';

/**
 * Real Razorpay checkout in TEST mode (rzp_test_ keys; no money moves). Opt-in only, because it calls Razorpay:
 *   RAZORPAY_E2E=1 E2E_BASE_URL=http://localhost:3100 npx playwright test razorpay --project=desktop
 * The API must run with PAYMENT_PROVIDER=razorpay + test keys, ordering on, OTP test mode and console messaging.
 */

const SAMPLES = [1, 2].map((n) => path.resolve(__dirname, `../public/samples/sample-${n}.jpg`));
const PHONE = '9812300601'; // test number: OTP test mode, console messaging only

async function razorpayFrame(page: Page): Promise<Frame> {
  const handle = await page.waitForSelector('iframe.razorpay-checkout-frame', { timeout: 60_000 });
  const frame = await handle.contentFrame();
  if (!frame) throw new Error('Razorpay frame did not load');
  await frame.waitForLoadState('domcontentloaded');
  return frame;
}

test('guest designs, checks out and pays with Razorpay test mode', async ({ page }, info) => {
  test.skip(process.env.RAZORPAY_E2E !== '1', 'Opt-in: calls Razorpay test mode');
  test.skip(info.project.name === 'mobile', 'Run once');
  test.setTimeout(420_000);
  const shot = (name: string) => page.screenshot({ path: test.info().outputPath(`${name}.png`) });

  await createGuestDesign(page, 'The Razorpay Test Family', SAMPLES);
  await expect(page.getByTestId('editor-canvas').or(page.getByRole('dialog')).first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByTestId('add-to-cart').click();
  const anyway = page.getByRole('button', { name: /add anyway|continue anyway/i });
  if (await anyway.isVisible({ timeout: 4000 }).catch(() => false)) await anyway.click();
  await expect(page).toHaveURL(/\/cart/, { timeout: 90_000 });

  await page.getByTestId('go-checkout').click();
  await expect(page).toHaveURL(/\/login/, { timeout: 60_000 });
  await page.getByLabel('Mobile number').fill(PHONE);
  await page.getByTestId('otp-send').click();
  await page.getByLabel('6-digit code').fill('123456');
  await page.getByTestId('otp-verify').click();
  await expect(page).toHaveURL(/\/checkout/, { timeout: 60_000 });

  // Order updates go on WhatsApp to the number verified at sign-in: a notice when WhatsApp is the only channel,
  // otherwise a pre-selected checkbox
  const notice = page.getByTestId('whatsapp-updates-notice');
  const wa = page.locator('label[for="whatsapp_opt_in"]');
  await expect(notice.or(wa)).toContainText('+91 98123 00601, the number you signed in with', { timeout: 30_000 });
  if (await wa.isVisible()) await expect(page.locator('#whatsapp_opt_in')).toBeChecked();
  else await expect(page.getByText('Email (optional)')).toBeVisible();
  if (process.env.CHECKOUT_ONLY === '1') {
    await page.locator('section[aria-labelledby="consent-h"]').screenshot({ path: test.info().outputPath('consent.png') });
    return;
  }

  await page.getByLabel('Full name').fill('Test Customer');
  await page.locator('#email').fill('test.customer@example.com');
  await page.getByLabel('Recipient name').fill('Test Customer');
  await page.getByLabel('Recipient mobile').fill(PHONE);
  await page.getByLabel('House / flat, street').fill('1 Test Street');
  await page.getByLabel('PIN code').fill('682036');
  await page.getByLabel('City').fill('Kochi');
  await page.getByLabel('State').selectOption('Kerala');
  await page.locator('label[for="accept_rights"]').click();
  await page.locator('label[for="accept_terms"]').click();
  await expect(page.getByTestId('order-total')).toContainText('₹');
  await page.getByTestId('place-order').click();

  const frame = await razorpayFrame(page);
  await page.waitForTimeout(4000);
  await shot('razorpay-open');
  console.log('RAZORPAY FRAME TEXT:\n' + (await frame.locator('body').innerText()).slice(0, 1500));
  if (process.env.RAZORPAY_STOP_AT_POPUP === '1') return;

  // Test-mode netbanking: Razorpay's simulated bank page offers Success / Failure. No card details involved.
  await frame.getByText('Netbanking', { exact: true }).click();
  await page.waitForTimeout(1500);
  await shot('razorpay-netbanking');
  const bank = frame.getByRole('button', { name: /SBI|State Bank|HDFC|ICICI|Axis/i }).or(frame.getByText(/^(SBI|HDFC|ICICI|Axis)/)).first();
  const popupPromise = page.context().waitForEvent('page', { timeout: 60_000 }).catch(() => null);
  await bank.click();
  const pay = frame.getByRole('button', { name: /^Pay|Continue|Proceed/i }).first();
  if (await pay.isVisible({ timeout: 5000 }).catch(() => false)) await pay.click();
  const bankPage = await popupPromise;
  if (!bankPage) throw new Error('Razorpay test bank page did not open');
  await bankPage.waitForLoadState('domcontentloaded');
  await bankPage.screenshot({ path: test.info().outputPath('razorpay-bank.png') });
  await bankPage.getByRole('button', { name: /success/i }).click();

  // Back on our site: confirmation generated from the backend-verified Razorpay payment
  await expect(page).toHaveURL(/\/orders\/CAL\w+\/confirmation/, { timeout: 90_000 });
  await shot('confirmation');
  const paymentId = (await page.getByTestId('payment-id').textContent())?.trim() ?? '';
  const orderNumber = (await page.getByTestId('order-number').textContent())?.trim() ?? '';
  console.log(`RESULT order=${orderNumber} payment=${paymentId}`);
  expect(paymentId).toMatch(/pay_[A-Za-z0-9]+/);
  expect(paymentId).not.toContain('pay_mock');
});
