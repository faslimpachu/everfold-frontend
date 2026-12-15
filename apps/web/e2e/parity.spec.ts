import { expect, test, type Page } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createGuestDesign, deleteOwnDesign } from './helpers';

/**
 * What the customer sees in the editor preview must match what is printed.
 * Captures the preview canvas (Cover, January, June) of a fresh design with real photos, then asks the API's
 * `parity_check` command to render the print PDF and compare. Needs the API's database on this machine,
 * so it runs against local servers only (dev or production build).
 */

const API_DIR = path.resolve(__dirname, '../../api');
const API_PY = path.join(API_DIR, process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python');
const SAMPLES = [1, 2, 3].map((n) => path.resolve(__dirname, `../public/samples/sample-${n}.jpg`));
const PAGES: [number, string][] = [[0, 'Cover'], [1, 'January'], [6, 'June']];

// Measured on 11 Dec 2026: mean 2.96-3.15, over48 0.59-1.46 %, no shift, cast < 1 level. Thresholds leave room
// for anti-aliasing differences between machines, and fail on a moved, missing or recoloured element.
const MAX_MEAN = 6;
const MAX_OVER48 = 0.03;
const MAX_CAST = 3;

async function capture(page: Page, label: string) {
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: label, exact: true }).click();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2500); // fonts and photos finish drawing on the canvas
  return dialog.evaluate((root) => {
    const canvases = Array.from(root.querySelectorAll('canvas'));
    const big = canvases.sort((a, b) => b.width * b.height - a.width * a.height)[0];
    return big?.toDataURL('image/png') ?? null;
  });
}

test('editor preview matches the print PDF', async ({ page, baseURL }, info) => {
  test.skip(info.project.name === 'mobile', 'Rendering is the same code on every device; run once');
  test.skip(!/localhost|127\.0\.0\.1/.test(baseURL ?? ''), 'Needs the API database on this machine');
  test.skip(!fs.existsSync(API_PY), 'API virtualenv not found');
  test.setTimeout(300_000);

  const id = await createGuestDesign(page, 'The Parity Family', SAMPLES);
  const dir = test.info().outputPath('parity');
  fs.mkdirSync(dir, { recursive: true });

  const dialog = page.getByRole('dialog');
  await expect(page.getByTestId('editor-canvas').or(dialog).first()).toBeVisible({ timeout: 60_000 });
  await expect(async () => {
    if (!(await dialog.isVisible())) await page.getByRole('button', { name: 'Preview', exact: true }).first().click();
    await expect(dialog).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  for (const [idx, label] of PAGES) {
    const url = await capture(page, label);
    expect(url, `preview canvas for ${label}`).toMatch(/^data:image\/png;base64,/);
    fs.writeFileSync(path.join(dir, `page-${idx}.png`), Buffer.from(url!.split(',')[1], 'base64'));
  }

  const run = spawnSync(API_PY, ['-W', 'ignore', 'manage.py', 'parity_check', id, '--editor-dir', dir, '--pages', PAGES.map(([i]) => i).join(',')], {
    cwd: API_DIR,
    encoding: 'utf8',
    timeout: 240_000,
  });
  expect(run.status, run.stderr).toBe(0);
  const report = JSON.parse(run.stdout.trim().split('\n').pop()!);
  await test.info().attach('parity.json', { body: JSON.stringify(report, null, 2), contentType: 'application/json' });
  for (const p of report.pages) {
    const where = `page ${p.page} (${p.kind}): ${JSON.stringify(p)}`;
    expect(p.mean, where).toBeLessThan(MAX_MEAN);
    expect(p.over48, where).toBeLessThan(MAX_OVER48);
    expect(Math.max(...p.shift.map(Math.abs)), where).toBeLessThanOrEqual(1);
    expect(Math.max(...p.cast.map(Math.abs)), where).toBeLessThan(MAX_CAST);
  }
  expect((await deleteOwnDesign(page, id)).status()).toBe(204);
});
