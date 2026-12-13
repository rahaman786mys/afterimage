import { chromium } from '@playwright/test';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await page.goto('http://127.0.0.1:5173/#/studio', { waitUntil: 'networkidle' });
await page.getByRole('heading', { name: 'A stall becomes a gap.' }).waitFor();
await page.locator('.stroke-pair').first().screenshot({ path: resolve(root, 'assets', 'screenshots', 'stroke-pair-1440.png') });
await page.getByRole('button', { name: /Trace Explorer/i }).click();
await page.getByRole('heading', { name: 'Every gap has a record.' }).waitFor();
await page.locator('.explorer-grid').screenshot({ path: resolve(root, 'assets', 'screenshots', 'explorer-grid-1440.png') });
await browser.close();
console.log('captured crops');
