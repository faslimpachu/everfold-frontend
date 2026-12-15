import { expect, test, type Page } from '@playwright/test';
import { adminLogin } from './helpers';

/**
 * Admin asset management: create a creative asset as a draft (hidden from the studio library),
 * publish it (appears), edit its content (version bumps), archive it (hidden again), then delete.
 * Also checks an admin-defined special-date marker style reaches the studio resources feed.
 */
test.use({ viewport: { width: 1440, height: 900 } });

const save = async (page: Page) => {
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 30_000 });
};

async function library(page: Page, key: string) {
  const res = await page.request.get(`/api/v1/studio/assets/?keys=${key}`);
  expect(res.ok()).toBeTruthy();
  const body = (await res.json()) as { results: Array<{ key: string; version: number }> };
  return body.results.find((r) => r.key === key);
}

async function openRow(page: Page, text: string) {
  await page.getByLabel('Search').first().fill(text);
  await page.getByRole('button', { name: 'Search' }).click();
  const row = page.getByRole('row', { name: new RegExp(text) }).first();
  await expect(row).toBeVisible({ timeout: 30_000 });
  return row;
}

test('admin creates, publishes, versions and archives a creative asset', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'Back-office flow is covered on desktop');
  test.setTimeout(180_000);
  await adminLogin(page, '/admin/creative-assets');
  await expect(page.getByRole('heading', { name: 'Creative assets' }).first()).toBeVisible({ timeout: 30_000 });
  // built-in library is listed
  await expect(page.getByRole('row').nth(1)).toBeVisible({ timeout: 30_000 });

  const key = `e2e-badge-${Date.now()}`;
  const data = (label: string) =>
    JSON.stringify({
      box: [60, 20],
      placement: 'center',
      elements: [
        { type: 'shape', name: 'Badge', x: 0, y: 0, width: 60, height: 20, rotation: 0, opacity: 1, locked: false, visible: true, shape: 'rect', fill: '#2F5BEA', stroke: null, strokeWidth: 0, cornerRadius: 10 },
        { type: 'text', name: 'Label', x: 0, y: 5, width: 60, height: 10, rotation: 0, opacity: 1, locked: false, visible: true, text: label, fontFamily: 'Inter', fontWeight: 'bold', fontStyle: 'normal', fontSize: 14, color: '#FFFFFF', align: 'center', lineHeight: 1.1, letterSpacing: 0, uppercase: false, binding: null },
      ],
    });

  await page.getByRole('button', { name: 'Add' }).click();
  await page.getByLabel('Name', { exact: true }).fill('E2E badge');
  await page.getByLabel('Key (unique slug)', { exact: true }).fill(key);
  await page.getByLabel('Collection', { exact: true }).selectOption('symbols');
  await page.getByLabel('Content (JSON)', { exact: true }).fill(data('NEW'));
  await save(page);

  // Draft → not in the studio library
  expect(await library(page, key)).toBeUndefined();

  // Publish → visible
  await (await openRow(page, key)).getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Status', { exact: true }).selectOption('published');
  await save(page);
  const v1 = await library(page, key);
  expect(v1?.version).toBe(1);

  // Edit content → version 2
  await (await openRow(page, key)).getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Content (JSON)', { exact: true }).fill(data('SALE'));
  await save(page);
  expect((await library(page, key))?.version).toBe(2);

  // Archive → hidden again
  await (await openRow(page, key)).getByRole('button', { name: 'Edit' }).click();
  await page.getByLabel('Status', { exact: true }).selectOption('archived');
  await save(page);
  expect(await library(page, key)).toBeUndefined();

  // Clean up
  page.once('dialog', (d) => void d.accept());
  await (await openRow(page, key)).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('row', { name: new RegExp(key) })).toHaveCount(0, { timeout: 30_000 });

  // Special-date marker style defined in Design assets reaches the studio resources feed
  await markerStyle(page);
});

async function markerStyle(page: Page) {
  await page.goto('/admin/design-resources');
  await expect(page.getByRole('row').nth(1)).toBeVisible({ timeout: 30_000 });
  const key = `e2e-marker-${Date.now()}`;
  await page.getByRole('button', { name: 'Add' }).click();
  await page.getByLabel('Type', { exact: true }).selectOption('marker_style');
  await page.getByLabel('Key (unique per type)', { exact: true }).fill(key);
  await page.getByLabel('Name', { exact: true }).fill('E2E pill');
  await page.getByLabel('Definition (JSON)', { exact: true }).fill(JSON.stringify({ markerShape: 'rounded', markerScale: 1.4, labelMaxLines: 1, labelOverflow: 'ellipsis', default: true }));
  await save(page);
  const res = await page.request.get('/api/v1/studio/resources/');
  const body = (await res.json()) as { marker_style?: Array<{ key: string; markerShape: string }> };
  expect(body.marker_style?.find((m) => m.key === key)?.markerShape).toBe('rounded');

  page.once('dialog', (d) => void d.accept());
  await (await openRow(page, key)).getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('row', { name: new RegExp(key) })).toHaveCount(0, { timeout: 30_000 });
}
