import { expect, test } from '@playwright/test';

/**
 * Touch and small-viewport coverage. Playwright runs this file with the Pixel 7 (Chromium) and
 * iPhone 14 (WebKit) profiles, so `pointer: coarse` and the mobile viewport are both active.
 */
test('collapses the toolbar and exposes it through the overflow menu', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('.td-toolbar-more')).toBeVisible();
  await expect(page.locator('.td-toolbar-overflow')).toBeHidden();

  await page.locator('.td-toolbar-more').tap();
  await expect(page.locator('.td-toolbar-overflow')).toBeVisible();

  await page.locator('.td-toolbar-overflow button[data-command="source"]').tap();
  await expect(page.locator('.td-source')).toBeVisible();
});

test('uses touch-sized toolbar targets', async ({ page }) => {
  await page.goto('/');

  const smallest = await page
    .locator('.td-toolbar .td-button:visible')
    .evaluateAll((buttons) =>
      Math.min(
        ...buttons.map((button) =>
          Math.min(button.getBoundingClientRect().width, button.getBoundingClientRect().height),
        ),
      ),
    );

  expect(smallest).toBeGreaterThanOrEqual(42);
});

test('keeps the toolbar visible while the page scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto('/');

  const toolbar = page.locator('.td-toolbar');
  await expect(toolbar).toHaveCSS('position', 'sticky');

  // Align the editor top with the viewport, then scroll past it so the toolbar has to stick.
  await page.evaluate(() => {
    const editor = document.querySelector('.td-editor');
    if (!editor) throw new Error('Editor is missing.');
    window.scrollTo(0, window.scrollY + editor.getBoundingClientRect().top);
  });
  await page.evaluate(() => window.scrollBy(0, 160));

  await expect(toolbar).toBeInViewport();
  const top = await toolbar.evaluate((element) => element.getBoundingClientRect().top);
  expect(top).toBeLessThanOrEqual(1);
});

test('accepts touch typing, CJK text and emoji', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.td-prosemirror');
  await editor.tap();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('日本語 👩🏽‍💻 e\u0301');

  const output = page.locator('#output');
  await expect(output).toContainText('日本語');
  await expect(output).toContainText('👩🏽‍💻');
});

test('scrolls a wide table inside the content area instead of the page', async ({ page }) => {
  await page.goto('/');

  await page.locator('.td-prosemirror').tap();
  await page.locator('.td-prosemirror > p').last().tap();
  await page.locator('.td-toolbar-more').tap();
  await page.locator('.td-toolbar-overflow button[data-command="table"]').tap();
  await page.locator('.td-table-picker__cell[data-row="2"][data-column="5"]').tap();

  const content = page.locator('.td-content');
  const overflow = await content.evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(overflow).toBeGreaterThan(0);
});
