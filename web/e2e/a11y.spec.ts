import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

function formatViolations(violations: Awaited<ReturnType<AxeBuilder['analyze']>>['violations']) {
  return violations
    .map((violation) => `${violation.impact}: ${violation.id} — ${violation.nodes.length} node(s): ${violation.help}`)
    .join('\n');
}

for (const [name, path] of [
  ['homepage', '/'],
  ['studio', '/#/studio'],
] as const) {
  test(`${name} has no serious or critical accessibility violations`, async ({ page }) => {
    await page.goto(path);
    await page.waitForTimeout(1200);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    const severe = results.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical',
    );
    expect(severe, formatViolations(severe)).toEqual([]);
  });
}
