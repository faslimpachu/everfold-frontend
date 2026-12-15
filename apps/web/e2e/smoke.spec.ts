import { expect, test, type Page } from '@playwright/test';
import { adminLogin } from './helpers';

/**
 * Smoke test: every storefront page and every admin section loads without server errors,
 * error banners or browser console errors. Catches broken pages after refactors.
 */
test.use({ viewport: { width: 1440, height: 900 } });

const STORE = ['/', '/products', '/wall-calendars', '/desk-calendars', '/family-calendars', '/templates', '/products/classic-wall-calendar',
  '/how-it-works', '/about', '/faqs', '/contact', '/privacy-policy', '/terms', '/shipping-policy', '/refund-policy', '/track', '/login', '/cart', '/create'];

const ADMIN = ['/admin', '/admin/orders', '/admin/studio', '/admin/studio/new', '/admin/templates', '/admin/cms', '/admin/customers', '/admin/reports', '/admin/settings',
  ...['products', 'variants', 'product-images', 'categories', 'addons', 'reviews', 'template-categories', 'holiday-sets', 'holidays', 'design-resources',
    'sections', 'banners', 'pages', 'faqs', 'testimonials', 'contact-messages', 'coupons', 'discounts', 'shipping-rates', 'partners', 'print-jobs',
    'notification-templates', 'audit-logs', 'newsletter'].map((r) => `/admin/${r}`)];

// Known, harmless console noise (third-party / dev tooling).
const IGNORED = [/Download the React DevTools/i, /\[Fast Refresh\]/i, /webpack-hmr/i];

function watchConsole(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !IGNORED.some((r) => r.test(m.text()))) errors.push(`${page.url()} :: ${m.text().slice(0, 200)}`);
  });
  page.on('pageerror', (e) => errors.push(`${page.url()} :: ${e.message.slice(0, 200)}`));
  return errors;
}

async function visit(page: Page, path: string) {
  const res = await page.goto(path, { waitUntil: 'networkidle' });
  expect(res?.status(), `${path} HTTP status`).toBeLessThan(400);
  await expect(page.locator('h1').first(), `${path} has a heading`).toBeVisible({ timeout: 30_000 });
  // Error states rendered by ErrorState / Next error pages
  await expect(page.getByText(/Something went wrong|Application error|This page isn't on the calendar/i), `${path} shows no error`).toHaveCount(0);
}

test('storefront pages load cleanly', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'Run once');
  test.setTimeout(240_000);
  const errors = watchConsole(page);
  for (const path of STORE) await visit(page, path);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('every admin section loads cleanly', async ({ page }, info) => {
  test.skip(info.project.name === 'mobile', 'Admin is desktop-first');
  test.setTimeout(300_000);
  await adminLogin(page);
  const errors = watchConsole(page);
  for (const path of ADMIN) await visit(page, path);
  expect(errors, errors.join('\n')).toEqual([]);
});
