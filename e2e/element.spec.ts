import { expect, test } from '@playwright/test';

test.describe('tadditor-editor custom element', () => {
  test('submits editor HTML through a native form', async ({ page }) => {
    await page.goto('/element.html');

    const element = page.locator('tadditor-editor');
    await expect(element.locator('h1')).toHaveText('Custom element');

    await element.locator('.td-prosemirror').click();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('Saved through FormData');

    await page.locator('#save').click();

    await expect(page.locator('#submitted')).toHaveText('<p>Saved through FormData</p>');
    await expect(page.locator('#events')).toContainText('<p>Saved through FormData</p>');
  });

  test('restores initial HTML on form reset', async ({ page }) => {
    await page.goto('/element.html');

    const element = page.locator('tadditor-editor');
    await element.locator('.td-prosemirror').click();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('Changed');
    await expect(element.locator('p')).toHaveText('Changed');

    await page.locator('#reset').click();

    await expect(element.locator('h1')).toHaveText('Custom element');
    await expect(element.locator('p')).toHaveText('Edit this, then save the form.');
  });
});
