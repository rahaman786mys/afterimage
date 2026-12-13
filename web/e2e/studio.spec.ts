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

test('evidence view runs independent trace checks', async ({ page }) => {
  await page.goto('/#/studio');
  await page.getByRole('button', { name: /Evidence/i }).click();
  await expect(page.getByRole('heading', { name: 'A report a reviewer can check.' })).toBeVisible();
  await expect(page.getByText('Independent trace checks')).toBeVisible();
  await expect(page.getByRole('rowheader', { name: 'Deadline arithmetic' })).toBeVisible();
  await expect(page.getByRole('rowheader', { name: 'Kernel provenance' })).toBeVisible();
  await expect(page.locator('.checks-table .status').filter({ hasText: 'INCONCLUSIVE' }).first()).toBeVisible();
});

test('guided tour uses the actual Studio and can exit', async ({ page }) => {
  await page.goto('/#/studio?tour=1');
  await expect(page.getByRole('dialog', { name: 'AFTERIMAGE guided tour' })).toBeVisible();
  await expect(page.getByText('Every segment is a scheduled job.')).toBeVisible();
  await page.locator('.tour').getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByText('One request stalls for 80 ms.')).toBeVisible();
  await page.locator('.tour').getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByText('A gap is a record, not a decoration.')).toBeVisible();
  await page.getByRole('button', { name: 'Skip tour' }).click();
  await expect(page.getByRole('dialog', { name: 'AFTERIMAGE guided tour' })).toHaveCount(0);
});

test('hash navigation updates the Studio without a reload', async ({ page }) => {
  await page.goto('/#/studio');
  await expect(page.getByRole('heading', { name: 'A stall becomes a gap.' })).toBeVisible();
  await page.evaluate(() => { window.location.hash = '#/studio?pair=demo01&view=comparison&job=160'; });
  await expect(page.getByRole('heading', { name: 'The trade-off, measured.' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'JOB 160' })).toHaveCount(0);
});

test('Studio wordmark and documentation links leave the Studio', async ({ page }) => {
  await page.goto('/#/studio?pair=demo01&view=evidence');
  await page.locator('.studio-nav__brand').click();
  await expect(page.getByRole('heading', { name: /See the deadline/ })).toBeVisible();
  await expect(page).toHaveURL(/#\/$/);

  await page.goto('/#/studio?pair=demo01&view=evidence');
  await page.getByRole('link', { name: 'Documentation' }).click();
  await expect(page.getByRole('heading', { name: 'An observatory for real-time timing decisions.' })).toBeVisible();
  await expect(page).toHaveURL(/#\/docs/);
});

test('interactive failure lab changes outcomes', async ({ page }) => {
  await page.goto('/#/studio');
  await page.getByRole('button', { name: /Experiment/i }).click();
  await page.getByRole('button', { name: 'Run simulation' }).click();
  await expect(page.getByText('SYNTHETIC — INTERACTIVE SIMULATION · NOT QNX EVIDENCE')).toBeVisible();
  await expect(page.locator('.lab-sim-metrics')).toContainText(/Sync late\s*1/i);
  await page.getByLabel('Stall duration (ms)').fill('0');
  await page.getByRole('button', { name: 'Run simulation' }).click();
  await expect(page.locator('.lab-sim-metrics')).toContainText(/Sync late\s*0/i);
  await page.getByRole('button', { name: 'Open in Studio' }).click();
  await expect(page.getByRole('heading', { name: 'Every gap has a record.' })).toBeVisible();
});

test('policy builder uses the same evaluator as the CLI', async ({ page }) => {
  await page.goto('/#/studio?pair=demo01&view=evidence&job=160');
  await expect(page.getByText('Timing requirements')).toBeVisible();
  await page.getByRole('button', { name: 'Evaluate requirements' }).click();
  await expect(page.locator('.policy-result')).toHaveCount(2);
  await expect(page.locator('.policy-result').nth(0).locator('.status').first()).toHaveText(/FAIL/i);
  await expect(page.locator('.policy-result').nth(1).locator('.status').first()).toHaveText(/PASS/i);
  await page.locator('.policy-builder__grid').getByRole('spinbutton').first().fill('-1');
  await page.getByRole('button', { name: 'Evaluate requirements' }).click();
  await expect(page.getByText(/non-negative/i)).toBeVisible();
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
