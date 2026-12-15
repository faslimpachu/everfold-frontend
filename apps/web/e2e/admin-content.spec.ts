import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { adminLogin } from './helpers';

/**
 * Admin dashboard → API → storefront round trip:
 * every change made in the dashboard must be visible on the storefront straight away
 * (on-demand cache revalidation), and images must be uploadable, replaceable and removable.
 */
test.use({ viewport: { width: 1440, height: 900 } });

const IMAGE = { name: 'e2e-category.jpg', mimeType: 'image/jpeg', buffer: readFileSync('public/samples/sample-3.jpg') };
const BANNER = { name: 'e2e-banner.jpg', mimeType: 'image/jpeg', buffer: readFileSync('public/samples/sample-5.jpg') };

/**
 * Storefront pages are cached and refreshed on demand. A view that coincides with a render already in
 * flight (e.g. a link prefetch) can be a few seconds behind, so check by reloading for up to ~20 s.
 */
async function expectOnStorefront(page: Page, path: string, check: () => Promise<void>) {
  await expect(async () => {
    await page.goto(path);
    await check();
  }).toPass({ timeout: 20_000, intervals: [1_000, 2_000, 3_000] });
}

async function editRow(page: Page, resource: string, rowText: string) {
  await page.goto(`/admin/${resource}`);
  const row = page.getByRole('row', { name: new RegExp(rowText) }).first();
  await expect(row).toBeVisible({ timeout: 30_000 });
  await row.getByRole('button', { name: 'Edit' }).click();
}

async function save(page: Page) {
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved').first()).toBeVisible({ timeout: 30_000 });
}

test('dashboard edits and images reach the storefront immediately', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'Admin dashboard flow is covered on desktop');
  page.on('dialog', (d) => d.accept());
  await adminLogin(page);

  // 1. Category image: upload → shown on the listing page
  await editRow(page, 'categories', 'Wall Calendars');
  await page.getByLabel('Image', { exact: true }).setInputFiles(IMAGE);
  await save(page);
  await expectOnStorefront(page, '/wall-calendars', () => expect(page.locator('img[src*="/media/categories/"]').first()).toBeVisible({ timeout: 3_000 }));

  // 2. Text edit: product tagline → product page
  const tagline = `E2E tagline ${Date.now()}`;
  await editRow(page, 'products', 'Classic Wall Calendar');
  const field = page.getByLabel('Tagline', { exact: true });
  const original = await field.inputValue();
  await field.fill(tagline);
  await save(page);
  await expectOnStorefront(page, '/products/classic-wall-calendar', () => expect(page.getByText(tagline).first()).toBeVisible({ timeout: 3_000 }));

  // 3. Homepage banner with image → homepage
  const title = `E2E offer ${Date.now()}`;
  await page.goto('/admin/banners');
  await page.getByRole('button', { name: 'Add' }).click();
  await page.getByLabel('Title', { exact: true }).fill(title);
  await page.getByLabel('Placement', { exact: true }).selectOption('home');
  await page.getByLabel('Image', { exact: true }).setInputFiles(BANNER);
  await save(page);
  await expectOnStorefront(page, '/', () => expect(page.getByText(title)).toBeVisible({ timeout: 3_000 }));
  await expect(page.locator('img[src*="/media/banners/"]').first()).toBeVisible();

  // Clean up: delete banner, restore tagline, remove category image (and check removal reaches the storefront)
  await page.goto('/admin/banners');
  await page.getByRole('row', { name: new RegExp(title) }).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('row', { name: new RegExp(title) })).toHaveCount(0, { timeout: 30_000 });
  await expectOnStorefront(page, '/', () => expect(page.getByText(title)).toHaveCount(0, { timeout: 3_000 }));

  await editRow(page, 'products', 'Classic Wall Calendar');
  await page.getByLabel('Tagline', { exact: true }).fill(original);
  await save(page);

  await editRow(page, 'categories', 'Wall Calendars');
  await page.getByLabel('Remove image').check();
  await save(page);
  await expectOnStorefront(page, '/wall-calendars', () => expect(page.locator('img[src*="/media/categories/"]')).toHaveCount(0, { timeout: 3_000 }));
});
