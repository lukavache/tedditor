import { expect, test } from '@playwright/test';

test.describe('edit2-editor custom element', () => {
  test('submits editor HTML through a native form', async ({ page }) => {
    await page.goto('/element.html');

    const element = page.locator('edit2-editor');
    await expect(element.locator('h1')).toHaveText('Custom element');

    await element.locator('.e2-prosemirror').click();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('Saved through FormData');

    await page.locator('#save').click();

    await expect(page.locator('#submitted')).toHaveText('<p>Saved through FormData</p>');
    await expect(page.locator('#events')).toContainText('<p>Saved through FormData</p>');
  });

  test('restores initial HTML on form reset', async ({ page }) => {
    await page.goto('/element.html');

    const element = page.locator('edit2-editor');
    await element.locator('.e2-prosemirror').click();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('Changed');
    await expect(element.locator('p')).toHaveText('Changed');

    await page.locator('#reset').click();

    await expect(element.locator('h1')).toHaveText('Custom element');
    await expect(element.locator('p')).toHaveText('Edit this, then save the form.');
  });
});
