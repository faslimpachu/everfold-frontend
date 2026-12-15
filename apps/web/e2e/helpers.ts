import { expect, type Page } from '@playwright/test';

/** OTP login as the seeded super admin (test mode code 123456), honouring the real resend cooldown. */
export async function adminLogin(page: Page, next = '/admin') {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel('Mobile number').fill('9999999999');
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.getByTestId('otp-send').click();
    const codeField = page.getByLabel('6-digit code');
    const cooldown = page.getByText(/Please wait (\d+)s/);
    await expect(codeField.or(cooldown)).toBeVisible({ timeout: 15_000 });
    if (await codeField.isVisible()) break;
    const secs = Number((await cooldown.textContent())?.match(/(\d+)s/)?.[1] ?? 30);
    await page.waitForTimeout((secs + 1) * 1000);
  }
  await page.getByLabel('6-digit code').fill('123456');
  await page.getByTestId('otp-verify').click();
  await expect(page).toHaveURL(new RegExp(next.replace(/\//g, '\\/')), { timeout: 30_000 });
}

/** Guest flow through Quick Customize: first catalogue product, first design, the given photos and cover name.
 *  Returns the new design id once the studio has opened. */
export async function createGuestDesign(page: Page, family: string, photos: string[]) {
  const products = await (await page.request.get('/api/v1/catalog/products/')).json();
  const slug = (Array.isArray(products) ? products : products.results)[0].slug;
  await page.goto(`/create?product=${slug}`);
  await page.locator('[data-testid^="template-"]:not([data-testid^="template-filter-"])').first().click();
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('quick-photo-input').setInputFiles(photos);
  await expect(page.getByText(`Selected ${photos.length} photos`)).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('wizard-next').click();
  await page.getByLabel('Name for the cover').fill(family);
  await page.getByTestId('wizard-next').click();
  await page.getByTestId('wizard-create').click();
  await expect(page).toHaveURL(/\/studio\/[0-9a-f-]{36}/, { timeout: 120_000 });
  return page.url().match(/studio\/([0-9a-f-]{36})/)![1];
}

/** Delete a design as its own guest (cleanup after a test). */
export async function deleteOwnDesign(page: Page, id: string) {
  const csrf = (await page.context().cookies()).find((c) => c.name === 'csrftoken')?.value ?? '';
  return page.request.delete(`/api/v1/designs/${id}/`, { headers: { 'X-CSRFToken': csrf, Origin: new URL(page.url()).origin } });
}
