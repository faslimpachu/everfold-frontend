import { expect, test } from '@playwright/test';
import { adminLogin } from './helpers';

/**
 * Admin order page: notification channel choice (Email + WhatsApp / Email only / WhatsApp only / Don't notify).
 * Opt-in, because Resend really sends: run only against an API whose messaging providers are "console".
 *   ADMIN_NOTIFY_E2E=1 E2E_BASE_URL=http://localhost:3100 npx playwright test admin-notify --project=desktop
 */
test('admin chooses notification channels on the order page', async ({ page }, info) => {
  test.skip(process.env.ADMIN_NOTIFY_E2E !== '1', 'Opt-in: sends notifications');
  test.skip(info.project.name === 'mobile', 'Run once');
  test.setTimeout(240_000);

  await adminLogin(page);
  const list = await (await page.request.get('/api/v1/admin/orders/?payment_status=paid')).json();
  const orders = Array.isArray(list) ? list : list.results;
  test.skip(!orders?.length, 'Needs a paid order');
  const number: string = orders[0].number;
  const detail = await (await page.request.get(`/api/v1/admin/orders/${number}/`)).json();
  const reachable: string[] = detail.notification_channels;

  await page.goto(`/admin/orders/${number}`);
  const channel = page.getByLabel('Channel', { exact: true });
  await expect(channel).toBeVisible({ timeout: 60_000 });

  const option = (v: string) => channel.locator(`option[value="${v}"]`);
  const before = detail.notifications.length;
  await page.getByLabel('Template').selectOption('payment_confirmation');

  if (!(detail.notification_channels_enabled as string[]).includes('email')) {
    // WhatsApp-only setup: the picker offers WhatsApp alone, and resend goes to the sign-in number
    await expect(option('email')).toHaveCount(0);
    await expect(option('all')).toHaveCount(0);
    await expect(channel).toHaveValue('whatsapp');
    await page.getByRole('button', { name: 'Resend' }).click();
    await expect(page.getByText(/Notification sent\. WhatsApp: sent/)).toBeVisible({ timeout: 30_000 });
    const after = await (await page.request.get(`/api/v1/admin/orders/${number}/`)).json();
    expect(after.notifications.length).toBe(before + 1);
    expect(after.notifications[0]).toMatchObject({ template: 'payment_confirmation', channel: 'whatsapp', status: 'sent' });
    await page.getByRole('heading', { name: 'Notifications' }).locator('..').screenshot({ path: test.info().outputPath('resend-whatsapp.png') });
    return;
  }

  // Options match what the customer can receive (WhatsApp needs their opt-in)
  await expect(option('email')).toBeEnabled();
  if (reachable.includes('whatsapp')) {
    await expect(option('whatsapp')).toBeEnabled();
    await expect(channel).toHaveValue('all');
  } else {
    await expect(option('whatsapp')).toBeDisabled();
    await expect(option('whatsapp')).toContainText('not opted in');
    await expect(option('all')).toBeDisabled();
    await expect(channel).toHaveValue('email');
  }

  // Resend by email only: one new email row, nothing for WhatsApp, and the toast reports the outcome
  await channel.selectOption('email');
  await page.getByRole('button', { name: 'Resend' }).click();
  await expect(page.getByText(/Notification sent\. Email: sent/)).toBeVisible({ timeout: 30_000 });
  const after = await (await page.request.get(`/api/v1/admin/orders/${number}/`)).json();
  expect(after.notifications.length).toBe(before + 1);
  expect(after.notifications[0]).toMatchObject({ template: 'payment_confirmation', channel: 'email', status: 'sent' });
  await page.getByRole('heading', { name: 'Notifications' }).locator('..').screenshot({ path: test.info().outputPath('resend-email.png') });

  // A status that notifies the customer shows the channel picker; one that doesn't, hides it
  const move = page.getByLabel('Move order to');
  const notifying = (detail.allowed_transitions as { value: string; notifies: string }[]).find((t) => t.notifies);
  const silent = (detail.allowed_transitions as { value: string; notifies: string }[]).find((t) => !t.notifies);
  if (silent) {
    await move.selectOption(silent.value);
    await expect(page.getByLabel('Notify customer by')).toHaveCount(0);
  }
  if (notifying) {
    await move.selectOption(notifying.value);
    const picker = page.getByLabel('Notify customer by');
    await expect(picker).toBeVisible();
    await expect(picker.locator('option[value="none"]')).toHaveText("Don't notify");
    await page.getByRole('heading', { name: 'Order status' }).locator('..').screenshot({ path: test.info().outputPath('status-picker.png') });
  }
  await move.selectOption('');
});
