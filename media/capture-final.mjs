import { chromium } from '@playwright/test';
import { resolve } from 'node:path';

const base = 'http://127.0.0.1:5173';
const out = resolve(import.meta.dirname, '..', 'assets', 'screenshots');
const browser = await chromium.launch({ channel: 'chrome', headless: true });

const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 2,
  reducedMotion: 'reduce',
});
const page = await context.newPage();

async function ready(heading) {
  await page.locator('.view-head h1').filter({ hasText: heading }).waitFor({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(450);
}

async function shot(name, path, heading) {
  await page.goto(`${base}/#${path}`, { waitUntil: 'networkidle' });
  await ready(heading);
  await page.mouse.move(4, 4);
  await page.screenshot({ path: resolve(out, name) });
  console.log('captured', name);
}

await shot('studio-overview-1440.png', '/studio?pair=demo01&view=overview&job=160', 'A stall becomes a gap.');
await shot('studio-experiment-1440.png', '/studio?pair=demo01&view=experiment&job=160', 'Change the condition, not the conclusion.');
await shot('studio-explorer-1440.png', '/studio?pair=demo01&view=explorer&job=160', 'Every gap has a record.');
await shot('studio-comparison-1440.png', '/studio?pair=demo01&view=comparison&job=160', 'The trade-off, measured.');
await shot('studio-evidence-1440.png', '/studio?pair=demo01&view=evidence&job=160', 'A report a reviewer can check.');

// Stroke-only crop from the explorer.
await page.goto(`${base}/#/studio?pair=demo01&view=explorer&job=160`, { waitUntil: 'networkidle' });
await ready('Every gap has a record.');
await page.mouse.move(4, 4);
await page.waitForTimeout(300);
await page.locator('.stroke-pair').first().screenshot({ path: resolve(out, 'stroke-pair-1440.png') });
console.log('captured stroke-pair-1440.png');

// Timeline + inspector framing.
await page.evaluate(() => {
  const el = document.querySelector('.timeline');
  if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 64, behavior: 'instant' });
});
await page.waitForTimeout(500);
await page.screenshot({ path: resolve(out, 'studio-timeline-1440.png') });
console.log('captured studio-timeline-1440.png');

// Evidence checks and policy builder framing.
await page.goto(`${base}/#/studio?pair=demo01&view=evidence&job=160`, { waitUntil: 'networkidle' });
await ready('A report a reviewer can check.');
await page.getByRole('button', { name: 'Evaluate requirements' }).click();
await page.waitForTimeout(400);
await page.evaluate(() => {
  const section = document.querySelector('.checks-table')?.closest('.report-section');
  section?.scrollIntoView({ block: 'start' });
  window.scrollBy(0, -64);
});
await page.waitForTimeout(500);
await page.screenshot({ path: resolve(out, 'studio-checks-1440.png') });
console.log('captured studio-checks-1440.png');

await page.evaluate(() => {
  const section = document.querySelector('.policy-builder');
  section?.scrollIntoView({ block: 'start' });
  window.scrollBy(0, -64);
});
await page.waitForTimeout(500);
await page.screenshot({ path: resolve(out, 'studio-policy-1440.png') });
console.log('captured studio-policy-1440.png');

// Homepage top.
await page.goto(`${base}/#/`, { waitUntil: 'networkidle' });
await page.locator('h1').filter({ hasText: 'See the deadline' }).waitFor({ timeout: 30_000 });
await page.evaluate(() => document.fonts.ready);
await page.mouse.move(4, 4);
await page.waitForTimeout(450);
await page.screenshot({ path: resolve(out, 'site-1440.png') });
console.log('captured site-1440.png');

// Codelab top.
await page.goto(`${base}/#/docs/codelab`, { waitUntil: 'networkidle' });
await page.locator('h1').filter({ hasText: 'Move a blocking preview' }).waitFor({ timeout: 30_000 });
await page.evaluate(() => document.fonts.ready);
await page.mouse.move(4, 4);
await page.waitForTimeout(450);
await page.screenshot({ path: resolve(out, 'docs-codelab-1440.png') });
console.log('captured docs-codelab-1440.png');

// Responsive evidence shots of the current build.
for (const width of [1024, 768, 390]) {
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
  await page.goto(`${base}/#/`, { waitUntil: 'networkidle' });
  await page.locator('h1').filter({ hasText: 'See the deadline' }).waitFor({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(2, 2);
  await page.waitForTimeout(350);
  await page.screenshot({ path: resolve(out, `site-${width}.png`) });
  console.log('captured', `site-${width}.png`);

  await page.goto(`${base}/#/studio?pair=demo01&view=overview&job=160`, { waitUntil: 'networkidle' });
  await ready('A stall becomes a gap.');
  await page.mouse.move(2, 2);
  await page.waitForTimeout(350);
  await page.screenshot({ path: resolve(out, `studio-${width}.png`) });
  console.log('captured', `studio-${width}.png`);
}

await browser.close();


