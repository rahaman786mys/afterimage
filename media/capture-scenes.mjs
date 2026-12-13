import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto(`file:///${resolve(root, 'media', 'scenes.html').replaceAll('\\', '/')}`, { waitUntil: 'load' });
await page.waitForTimeout(1200);
mkdirSync(resolve(root, 'media', 'scenes'), { recursive: true });
const scenes = page.locator('.scene');
const count = await scenes.count();
for (let i = 0; i < count; i += 1) {
  await scenes.nth(i).screenshot({ path: resolve(root, 'media', 'scenes', `scene-${i + 1}.png`) });
}
await browser.close();
console.log(`captured ${count} scenes`);
