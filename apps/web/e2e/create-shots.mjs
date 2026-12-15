// Visual QA for the design step: node e2e/create-shots.mjs → test-results/qa/create-*.png
import { chromium } from '@playwright/test';

const BASE = process.env.BASE || 'http://localhost:3000';
const browser = await chromium.launch();
for (const [name, viewport] of [['m', { width: 390, height: 844 }], ['d', { width: 1440, height: 900 }]]) {
  const page = await browser.newPage({ viewport });
  await page.goto(`${BASE}/create?product=classic-wall-calendar`, { waitUntil: 'networkidle', timeout: 180_000 });
  await page.getByRole('heading', { name: 'Choose your design' }).waitFor({ timeout: 120_000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `test-results/qa/create-${name}-1.png` });
  await page.locator('[data-testid^="template-"]:not([data-testid^="template-filter-"])').nth(5).click();
  await page.getByTestId('wizard-bar').waitFor();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `test-results/qa/create-${name}-2.png` });
  await page.locator('[data-testid^="preview-"]').first().click();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `test-results/qa/create-${name}-3.png` });
  await page.close();
}
await browser.close();
console.log('ok');
