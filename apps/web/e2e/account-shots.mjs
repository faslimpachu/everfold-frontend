// Visual QA for signed-in pages: node e2e/account-shots.mjs  (QA_PHONE, QA_WIDTHS, QA_PATHS=admin,admin/orders to override)  → test-results/qa/acct-*.png
// Logs in with the e2e customer number in OTP test mode (code 123456); needs a local dev stack.
import { chromium } from '@playwright/test';

const BASE = 'http://localhost:3000';
const PHONE = process.env.QA_PHONE ?? '9876501111';
const widths = (process.env.QA_WIDTHS ?? '360,390,1440').split(',').map(Number);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await page.goto(`${BASE}/login?next=/account`);
await page.getByLabel('Mobile number').fill(PHONE);
for (let i = 0; i < 3; i++) {
  await page.getByTestId('otp-send').click();
  const code = page.getByLabel('6-digit code');
  const wait = page.getByText(/Please wait (\d+)s/);
  await code.or(wait).waitFor({ timeout: 15000 });
  if (await code.isVisible()) break;
  const secs = Number((await wait.textContent())?.match(/(\d+)s/)?.[1] ?? 30);
  await page.waitForTimeout((secs + 1) * 1000);
}
await page.getByLabel('6-digit code').fill('123456');
await page.getByTestId('otp-verify').click();
// Match the pathname: the login URL itself contains "?next=/account".
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30000 });

const orders = await page.evaluate(() => fetch('/api/v1/orders/').then((r) => r.json()));
const first = orders.results?.[0];
const paths = process.env.QA_PATHS ? process.env.QA_PATHS.split(',').map((x) => `/${x.replace(/^\/+/, '')}`) : ['/account', '/account/orders', '/account/designs', '/account/addresses'];
if (first && !process.env.QA_PATHS) paths.push(`/account/orders/${first.number}`);
const detail = first ? await page.evaluate((n) => fetch(`/api/v1/orders/${n}/`).then((r) => r.json()), first.number) : null;
if (detail?.tracking_token && !process.env.QA_PATHS) paths.push(`/track/${detail.tracking_token}`);

for (const w of widths) {
  await page.setViewportSize({ width: w, height: w < 768 ? 844 : 900 });
  for (const p of paths) {
    await page.goto(`${BASE}${p}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    const name = p.startsWith('/track/') ? 'track-detail' : p.replace(/\/[A-Z0-9]{8,}$/, '/detail').replace(/[^a-z0-9]+/gi, '_');
    const file = `test-results/qa/acct-${w}${name}.png`;
    await page.screenshot({ path: file, fullPage: true });
    console.log(file);
  }
}
await browser.close();
