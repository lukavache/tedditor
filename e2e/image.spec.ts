import { expect, test } from '@playwright/test';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

test('uploads an image through the toolbar picker', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.e2-prosemirror');
  await editor.click();

  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator('button[data-command="image"]').click();
  const chooser = await chooserPromise;
  await chooser.setFiles({
    name: 'pixel.png',
    mimeType: 'image/png',
    buffer: PNG,
  });

  const image = editor.locator('img:not(.ProseMirror-separator)');
  await expect(image).toHaveCount(1);
  await expect(image).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect(image).toHaveAttribute('alt', 'pixel');
  await expect(page.locator('#upload-status')).toHaveText('Uploaded pixel.png');
  await expect(page.locator('#output')).toContainText('<img src="data:image/png;base64,');
});
