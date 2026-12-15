// Copies the shared print fonts (assets/fonts) into public/fonts so the browser preview
// renders with the exact same TTF files as the production PDF renderer.
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../../../assets/fonts');
const dest = resolve(here, '../public/fonts');
if (!existsSync(src)) {
  console.warn(`[sync-fonts] ${src} not found — run scripts/fetch_fonts.py first`);
  process.exit(0);
}
mkdirSync(dest, { recursive: true });
let n = 0;
for (const f of readdirSync(src)) {
  if (f.endsWith('.ttf')) {
    copyFileSync(join(src, f), join(dest, f));
    n++;
  }
}
console.log(`[sync-fonts] copied ${n} fonts`);
