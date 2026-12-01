import { expect, test } from '@playwright/test';

test.describe('color theme', () => {
  // Light is the default even when the operating system prefers dark.
  test.use({ colorScheme: 'dark' });

  test('starts light and remembers an explicit dark choice', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    await page.locator('[data-theme-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#140e09');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});
