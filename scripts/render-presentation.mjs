import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const deck = resolve(root, 'presentation', 'index.html');
const outDir = resolve(root, 'assets', 'screenshots');
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await page.goto(`file:///${deck.replaceAll('\\', '/')}`, { waitUntil: 'load' });
await page.waitForTimeout(1200);

const slides = page.locator('.slide');
const count = await slides.count();
for (let i = 0; i < count; i += 1) {
  await slides.nth(i).screenshot({ path: resolve(outDir, `deck-slide-${i + 1}.png`) });
}

await page.emulateMedia({ media: 'print' });
await page.pdf({
  path: resolve(root, 'presentation', 'afterimage-deck.pdf'),
  width: '13.333in',
  height: '7.5in',
  printBackground: true,
  pageRanges: `1-${count}`,
});
await browser.close();
console.log(`rendered ${count} slides`);
