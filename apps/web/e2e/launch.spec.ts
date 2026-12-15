import { expect, test, type Page } from '@playwright/test';
import path from 'node:path';
import { createGuestDesign, deleteOwnDesign } from './helpers';

/**
 * Launch scope (ordering, OTP and payments off), run against a PRODUCTION build:
 *   E2E_BASE_URL=http://localhost:3200 npx playwright test launch
 * Skips itself when the target has ordering switched on (development servers).
 */

const SAMPLES = [1, 2].map((n) => path.resolve(__dirname, `../public/samples/sample-${n}.jpg`));

async function orderingIsOff(page: Page) {
  const res = await page.request.get('/api/v1/cart/');
  return res.status() === 404 && (await res.json()).error?.code === 'not_available';
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  test.skip(!(await orderingIsOff(page)), 'Target has ordering switched on: launch-scope checks do not apply');
});

test('ordering, accounts and tracking are closed everywhere', async ({ page }) => {
  for (const p of ['/cart', '/checkout', '/login', '/account', '/orders/X1', '/track']) {
    await page.goto(p);
    await expect(page, p).toHaveURL(/\/templates$/);
  }
  await page.goto('/');
  const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href') || ''));
  const commerce = hrefs.filter((h) => /^\/(cart|checkout|login|account|orders|track)(\/|$|\?)/.test(h));
  expect(commerce).toEqual([]);
  for (const api of ['/api/v1/cart/', '/api/v1/orders/', '/api/v1/track/lookup/']) {
    const r = await page.request.get(api);
    expect(r.status(), api).toBe(404);
  }
  const otp = await page.request.post('/api/v1/auth/otp/request/', { data: { phone: '9812300501' } });
  expect([403, 404]).toContain(otp.status()); // 403 = CSRF first; either way no code is sent
});

test('guest designs a calendar, it persists across reloads, and ordering is announced as coming soon', async ({ page }, info) => {
  test.setTimeout(240_000);
  const family = `Launch ${info.project.name} ${Date.now() % 100000}`;
  const id = await createGuestDesign(page, family, SAMPLES);
  // Desktop: note in the header. Phones open on the full-screen preview, which carries the note instead.
  const soon = info.project.name === 'mobile' ? 'ordering-soon-preview' : 'ordering-soon';
  await expect(page.getByTestId(soon)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: /order|add to cart|checkout/i })).toHaveCount(0);

  const read = async () => (await page.request.get(`/api/v1/designs/${id}/`)).json();
  const saved = await read();
  expect(saved.document.meta.familyName).toBe(family);
  const photos = saved.document.pages.flatMap((p: { elements: { type: string; assetId?: string }[] }) => p.elements)
    .filter((e: { type: string; assetId?: string }) => e.type === 'image' && e.assetId);
  expect(photos.length).toBeGreaterThan(0);

  // Same guest, new page load: the design is still there and still theirs
  await page.reload();
  if (info.project.name === 'mobile') {
    // The preview opens by itself only on the first visit; later it is one tap away.
    await expect(page.getByTestId('editor-canvas')).toBeVisible({ timeout: 60_000 });
    if (!(await page.getByTestId(soon).isVisible())) await page.getByRole('button', { name: 'Preview', exact: true }).first().click();
  }
  await expect(page.getByTestId(soon)).toBeVisible({ timeout: 60_000 });
  expect((await read()).revision).toBeGreaterThanOrEqual(saved.revision);

  // A different visitor (fresh cookies) cannot open it
  const stranger = await page.context().browser()!.newContext();
  const r = await stranger.request.get(new URL(`/api/v1/designs/${id}/`, page.url()).toString());
  expect(r.status()).toBe(404);
  await stranger.close();

  // Clean up: the guest deletes their own test design
  const del = await deleteOwnDesign(page, id);
  expect(del.status()).toBe(204);
});

test('staff area requires the staff login with an authenticator code', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/staff\/login/, { timeout: 30_000 });
  await expect(page.getByLabel(/authenticator/i)).toBeVisible();
  const admin = await page.request.get('/api/v1/admin/dashboard/');
  expect([401, 403]).toContain(admin.status());
  expect((await page.request.get('/django-admin/')).status()).toBe(404);
});

test('pages are hardened and kept out of search engines until production', async ({ page }) => {
  const res = await page.request.get('/');
  const h = res.headers();
  expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['referrer-policy']).toBeTruthy();
  const robots = await (await page.request.get('/robots.txt')).text();
  const isProd = !/Disallow: \/\s*$/m.test(robots);
  if (!isProd) expect(h['x-robots-tag']).toContain('noindex');
});

test('storefront and studio fit the screen without sideways scrolling', async ({ page }) => {
  for (const p of ['/', '/templates', '/create']) {
    await page.goto(p);
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, p).toBeLessThanOrEqual(1);
  }
});
