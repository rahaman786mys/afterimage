import { expect, test } from '@playwright/test';

async function expectNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const size = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(size.scrollWidth).toBeLessThanOrEqual(size.innerWidth + 1);
}

test('homepage loads with real paired evidence', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/AFTERIMAGE/);
  await expect(page.getByText('See the deadline')).toBeVisible();
  await expect(page.getByText('SYNTHETIC').first()).toBeVisible();
  await expect(page.getByText('1 missed deadline')).toBeVisible();
  await expect(page.getByText('8 skipped releases')).toBeVisible();
  await expect(page.getByText('4 preview drops · 0 late')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('studio exposes the late job and skipped releases', async ({ page }) => {
  await page.goto('/#/studio');
  await expect(page.getByRole('heading', { name: 'A stall becomes a gap.' })).toBeVisible();
  await expect(page.getByText('1', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: /Trace Explorer/i }).click();
  await expect(page.getByRole('heading', { name: 'Every gap has a record.' })).toBeVisible();
  await page.locator('g.segment--late').first().click();
  await expect(page.getByRole('heading', { name: 'JOB 160' })).toBeVisible();
  await expect(page.locator('.inspector .status').first()).toHaveText(/late/i);
  await expect(page.locator('rect.timeline__block--skipped')).toHaveCount(8);
  await expectNoHorizontalOverflow(page);
});

test('experiment lab generates a real native command', async ({ page }) => {
  await page.goto('/#/studio');
  await page.getByRole('button', { name: /Experiment/i }).click();
  await expect(page.getByRole('heading', { name: 'Change the condition, not the conclusion.' })).toBeVisible();
  await expect(page.getByText('--mode sync').first()).toBeVisible();
  await expect(page.getByText('--mode queued').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy both commands' })).toBeVisible();
});

test('imports a paired NDJSON and keeps provenance', async ({ page }) => {
  await page.goto('/#/studio');
  await page.getByRole('button', { name: /Experiment/i }).click();
  const files = page.locator('input[type=file]');
  await files.nth(0).setInputFiles('public/fixtures/sync.ndjson');
  await files.nth(1).setInputFiles('public/fixtures/queued.ndjson');
  await page.getByRole('button', { name: 'Import pair' }).click();
  await expect(page.getByRole('heading', { name: 'Every gap has a record.' })).toBeVisible();
  await expect(page.getByText('SYNTHETIC').first()).toBeVisible();
  await expect(page.getByText('Imported pair')).toHaveCount(0);
});

test('all target viewports avoid horizontal overflow', async ({ page }) => {
  for (const width of [320, 768, 1024, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByText('See the deadline')).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.goto('/#/studio');
    await expect(page.getByRole('heading', { name: 'A stall becomes a gap.' })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  }
});

test('deep links restore the pair, view and selected job', async ({ page }) => {
  await page.goto('/#/studio?pair=demo01&view=explorer&job=160');
  await expect(page.getByRole('heading', { name: 'Every gap has a record.' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'JOB 160' })).toBeVisible();
  await expect(page).toHaveURL(/job=160/);
  await page.locator('.failure-nav').getByRole('button', { name: 'Next failure' }).click();
  await expect(page.getByRole('heading', { name: 'JOB 161' })).toBeVisible();
  await expect(page).toHaveURL(/job=161/);
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('website and studio do not overflow at 390px', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('See the deadline')).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.goto('/#/studio');
    await expect(page.getByRole('heading', { name: 'A stall becomes a gap.' })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
});
