import { defineConfig, devices } from '@playwright/test';

/**
 * E2E tests run against the real Next.js app + Django API in test mode
 * (PAYMENT_PROVIDER=mock, OTP_TEST_MODE=true, console email/WhatsApp providers).
 * Start both servers yourself or let Playwright start them (see webServer).
 */
const API_PY = process.platform === 'win32' ? '../api/.venv/Scripts/python.exe' : '../api/.venv/bin/python';

export default defineConfig({
  testDir: './e2e',
  timeout: 300_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 860 } } },
  ],
  // With E2E_BASE_URL (e.g. a production build or staging) nothing is started here.
  webServer: process.env.E2E_BASE_URL ? undefined : [
    {
      command: `${API_PY} ../api/manage.py runserver 127.0.0.1:8000 --noreload`,
      url: 'http://127.0.0.1:8000/api/v1/health/',
      reuseExistingServer: true,
      timeout: 120_000,
    },
    { command: 'npm run dev', url: 'http://localhost:3000', reuseExistingServer: true, timeout: 180_000 },
  ],
});
