import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('auth screen has no critical accessibility violations', async ({ page }) => {
  await page.goto('http://localhost:8081');
  await page.setViewportSize({ width: 320, height: 720 });

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  const critical = results.violations.filter(
    (violation) => violation.impact === 'critical' || violation.impact === 'serious',
  );

  expect(critical).toEqual([]);
});

test('reflows at 320px without horizontal page overflow', async ({ page }) => {
  await page.goto('http://localhost:8081');
  await page.setViewportSize({ width: 320, height: 720 });

  const dimensions = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));

  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
});
