import { expect, test, type Page } from '@playwright/test';
import { adminLogin } from './helpers';

test.use({ viewport: { width: 1440, height: 900 } });

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/assets-${name}.png` });

async function layerCount(page: Page) {
  await page.getByTestId('tab-layers').click();
  const n = await page.getByRole('list', { name: 'Layers' }).first().getByRole('listitem').count();
  await page.getByTestId('tab-assets').click();
  return n;
}

test('designer inserts editable assets, edits a pattern, saves, reopens and exports', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'The design studio is a desktop tool');
  test.setTimeout(300_000);
  await adminLogin(page, '/admin/templates');

  // Open a real calendar template in the studio
  await page.getByLabel('Format').selectOption('A4P');
  await page.getByLabel('Search templates').fill('Minimal Cream');
  const card = page.getByRole('listitem').filter({ hasText: 'Minimal Cream' }).first();
  await expect(card).toBeVisible({ timeout: 30_000 });
  await card.getByRole('button', { name: 'Design' }).click();
  await expect(page).toHaveURL(/\/design-studio\//, { timeout: 60_000 });
  await expect(page.getByTestId('editor-canvas')).toBeVisible({ timeout: 60_000 });
  // go to a month page
  await page.getByRole('button', { name: /^(Jan|January|Page 2)/ }).first().click().catch(() => undefined);

  await page.getByTestId('tab-assets').click();
  await expect(page.getByTestId('assets-panel')).toBeVisible();
  await expect(page.getByTestId('collection-number-styles')).toBeVisible({ timeout: 30_000 });
  await shot(page, '01-home');
  const before = await layerCount(page);

  // Year style (bound to the calendar year)
  await page.getByTestId('collection-number-styles').click();
  await page.getByTestId('asset-year-luxury-editorial').click();
  await expect(page.getByText(/added/).first()).toBeVisible();
  await shot(page, '02-year');

  // Search across collections → text combination
  await page.getByRole('button', { name: 'Back to all collections' }).click();
  await page.getByLabel('Search assets').fill('anniversary');
  await page.getByTestId('asset-text-anniversary').click();

  // Pattern → appears with its own editing controls
  await page.getByLabel('Search assets').fill('');
  await page.getByTestId('collection-patterns').click();
  await page.getByTestId('asset-pat-leaves').click();
  await expect(page.getByText('Pattern', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('combobox', { name: /^Pattern/ })).toHaveValue('motif');
  await shot(page, '03-pattern');

  const withAssets = await layerCount(page);
  expect(withAssets).toBeGreaterThan(before + 6);

  // Composition replaces the page layout (3 photo frames + calendar grid, all editable) — one undo step
  await page.getByRole('button', { name: 'Back to all collections' }).click();
  await page.getByTestId('collection-compositions').click();
  await page.getByTestId('asset-comp-collage-grid').click();
  await expect(page.getByText(/Layout applied/).first()).toBeVisible();
  await shot(page, '04-composition');
  expect(await layerCount(page)).toBe(4);
  await page.locator('body').click({ position: { x: 5, y: 5 } }).catch(() => undefined);
  await page.keyboard.press('Control+z');
  expect(await layerCount(page)).toBe(withAssets);
  await page.keyboard.press('Control+Shift+z');
  const after = await layerCount(page);
  expect(after).toBe(4);

  // Special-date marker presets on the composition's calendar grid (Alt+click selects one member of the group)
  await page.getByTestId('tab-layers').click();
  await page.getByRole('list', { name: 'Layers' }).first().getByRole('button', { name: 'Calendar grid' }).first().click({ modifiers: ['Alt'] });
  await page.getByTestId('marker-style-soft-tile').click();
  await expect(page.getByTestId('marker-style-soft-tile')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('marker-apply-all').click();
  await expect(page.getByText(/Special-date style applied to \d+ calendar grids/).first()).toBeVisible();
  await shot(page, '05-markers');
  await page.getByTestId('tab-assets').click();

  // Autosave → reload → still there
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved', { timeout: 30_000 });
  await page.reload();
  await expect(page.getByTestId('editor-canvas')).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: /^(Jan|January|Page 2)/ }).first().click(); // the studio reopens on the cover
  await page.getByTestId('tab-assets').click();
  expect(await layerCount(page)).toBe(after);

  // Print export includes the new vectors/patterns without errors
  const exportResponse = page.waitForResponse((r) => r.url().includes('/export-pdf/') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Export' }).hover();
  await page.getByTestId('export-pdf').click();
  const res = await exportResponse;
  expect(res.status()).toBe(200);
});
