// Visual QA helper: node e2e/shots.mjs <path> [<path> ...]  → test-results/qa/*.png (mobile 390 + desktop 1440)
import { chromium } from '@playwright/test';

// Pass paths without a leading slash (Git Bash rewrites "/x" into a Windows path); "home" = "/".
const paths = process.argv.slice(2).map((p) => (p === 'home' ? '/' : `/${p.replace(/^\/+/, '')}`));
const browser = await chromium.launch();
for (const [name, viewport] of [['m', { width: 390, height: 844 }], ['d', { width: 1440, height: 900 }]]) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  for (const p of paths) {
    await page.goto(`${process.env.BASE || 'http://localhost:3000'}${p}`, { waitUntil: 'networkidle', timeout: 180_000 });
    await page.waitForTimeout(800);
    if (process.env.FULL === '1') {
      // Scroll through so lazy previews (IntersectionObserver) render before the full-page capture.
      const h = await page.evaluate(() => document.body.scrollHeight);
      for (let y = 0; y < h; y += 500) {
        await page.evaluate((top) => window.scrollTo(0, top), y);
        await page.waitForTimeout(120);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    await page.waitForTimeout(1200);
    const file = `test-results/qa/${name}${p.replace(/[^a-z0-9]+/gi, '_') || '_home'}.png`;
    await page.screenshot({ path: file, fullPage: process.env.FULL === '1' });
    console.log(file);
  }
  await page.close();
}
await browser.close();
