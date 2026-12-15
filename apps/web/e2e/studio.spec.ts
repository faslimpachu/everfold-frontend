import { expect, test, type Page } from '@playwright/test';
import { adminLogin } from './helpers';

test.use({ viewport: { width: 1440, height: 900 } });

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/studio-${name}.png` });


test('designer creates a custom poster with frames, grids, graphics, text presets, styles; saves, exports and publishes', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'The Creative Design Studio is a desktop/tablet tool');
  await adminLogin(page, '/admin/studio');
  await page.getByTestId('new-design').click();

  // Guided New Design workflow
  await page.getByTestId('cat-poster').click();
  await page.getByTestId('new-next').click();
  await page.getByTestId('size-custom').click();
  await page.getByTestId('new-next').click();
  await page.getByLabel('Width').fill('300');
  await page.getByLabel('Height').fill('400');
  await page.getByLabel('Design name').fill('E2E Monsoon Poster');
  await expect(page.getByText('300 × 400 mm')).toBeVisible();
  await page.getByTestId('new-next').click();
  await page.getByTestId('start-blank').click();
  await page.getByTestId('open-studio').click();

  await expect(page).toHaveURL(/\/design-studio\//, { timeout: 60_000 });
  await expect(page.getByTestId('editor-canvas')).toBeVisible({ timeout: 60_000 });

  // Text preset (grouped editable layers)
  await page.getByTestId('tab-text').click();
  await page.getByTestId('preset-editorial-headline').click();
  // Frame, grid, graphic, shape
  await page.getByTestId('tab-frames').click();
  await page.getByTestId('frame-arch').click();
  await page.getByTestId('tab-grids').click();
  await page.getByTestId('grid-masonry').click();
  await page.getByTestId('tab-graphics').click();
  await page.getByTestId('graphic-palm').click();
  await page.getByTestId('tab-shapes').click();
  await page.getByTestId('shape-Star').click();
  // Apply a style collection
  await page.getByTestId('tab-styles').click();
  await page.getByRole('button', { name: /Kerala Heritage/ }).click();
  // Layers
  await page.getByTestId('tab-layers').click();
  await expect(page.getByRole('list', { name: 'Layers' }).first().getByRole('listitem')).toHaveCount(12); // 3 preset texts + 1 arch frame + 6 masonry cells + 1 graphic + 1 star
  await page.waitForTimeout(800);
  await shot(page, '01-editor');

  // Undo/redo and autosave
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+Shift+z');
  await expect(page.getByTestId('save-status')).toHaveAttribute('data-status', 'saved', { timeout: 20_000 });

  // Reopen restores the design from the server
  await page.reload();
  await expect(page.getByTestId('editor-canvas')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('tab-layers').click();
  await expect(page.getByRole('list', { name: 'Layers' }).first().getByRole("listitem")).toHaveCount(12);

  // Print-ready PDF export through the production renderer
  const exportResponse = page.waitForResponse((r) => r.url().includes('/export-pdf/') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Export' }).hover();
  await page.getByTestId('export-pdf').click();
  const res = await exportResponse;
  expect(res.status()).toBe(200);
  const { url } = (await res.json()) as { url: string };
  const pdf = await page.request.get(url);
  expect((await pdf.body()).subarray(0, 4).toString()).toBe('%PDF');

  // Publish as a new (draft) template
  await page.getByTestId('publish').click();
  await page.getByRole('button', { name: 'Publish', exact: true }).last().click();
  await expect(page).toHaveURL(/\/admin\/templates/, { timeout: 30_000 });
  await expect(page.getByText('E2E Monsoon Poster').first()).toBeVisible();
  await shot(page, '02-templates');
});
