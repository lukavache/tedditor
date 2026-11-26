import { expect, type Page, test } from '@playwright/test';

/**
 * Pixel baselines for layout features that CSS unit tests cannot cover: generated spacing rules,
 * container-query breakpoints, block widths and RTL mirroring.
 *
 * Baselines are platform specific. The committed sets are generated inside the official Playwright
 * image (`pnpm visual:baselines`, Linux) and on Windows (`pnpm test:visual:update`). Run
 * `pnpm test:visual` to compare.
 */

const EDITOR = '.e2-editor';

/** Waits for fonts and moves focus out of the editor so no caret or focus ring is captured. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await page.locator('.hero h1').click();
  await expect(page.locator(EDITOR)).toBeVisible();
}

async function openSpacingPanel(page: Page) {
  await page.locator('.e2-prosemirror p').first().click();
  await page.locator('.e2-toolbar-row button[data-command="spacing"]').click();

  const panel = page.locator('.e2-spacing-panel');
  await expect(panel).toBeVisible();
  return panel;
}

test('renders the default document at desktop width', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('/');
  await expect(page.locator('style[data-e2-spacing]')).toHaveCount(1);

  await settle(page);
  await expect(page.locator(EDITOR)).toHaveScreenshot('default.png');
});

test('renders box spacing, breakpoint overrides and block width', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('/');

  const panel = await openSpacingPanel(page);
  const marginTop = panel.locator('[data-kind="margin"][data-side="blockStart"]');
  const paddingTop = panel.locator('[data-kind="padding"][data-side="blockStart"]');

  await marginTop.fill('16px');
  await marginTop.press('Enter');
  await paddingTop.fill('12px');
  await paddingTop.press('Enter');

  await panel.locator('[data-breakpoint]').selectOption('md');
  await marginTop.fill('32px');
  await marginTop.press('Enter');

  await panel.locator('[data-width]').selectOption('narrow');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();

  await settle(page);
  await expect(page.locator(EDITOR)).toHaveScreenshot('box-spacing.png');

  // Below the md threshold the base margin applies again and narrow blocks fill the container.
  await page.setViewportSize({ width: 640, height: 1000 });
  await settle(page);
  await expect(page.locator(EDITOR)).toHaveScreenshot('box-spacing-narrow.png');
});

test('mirrors logical spacing in right-to-left layouts', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('/');

  const panel = await openSpacingPanel(page);
  const marginStart = panel.locator('[data-kind="margin"][data-side="inlineStart"]');
  await marginStart.fill('24px');
  await marginStart.press('Enter');
  await page.keyboard.press('Escape');

  await page.evaluate(() => {
    document.documentElement.dir = 'rtl';
  });

  await settle(page);
  await expect(page.locator(EDITOR)).toHaveScreenshot('rtl.png');
});
