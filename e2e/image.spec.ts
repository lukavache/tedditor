import { expect, type Page, test } from '@playwright/test';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAHgAAABQCAYAAADSm7GJAAAA0klEQVR4nO3RMQ0AIADAMMygDPmIABkko0f/JRtz7UPXeB2AwRiMwZ8yOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gLpahuFZii7nLAAAAAElFTkSuQmCC',
  'base64',
);

async function uploadImage(page: Page): Promise<void> {
  const editor = page.locator('.e2-prosemirror');
  await editor.click();

  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator('.e2-toolbar-row button[data-command="image"]').click();
  const chooser = await chooserPromise;
  await chooser.setFiles({ name: 'pixel.png', mimeType: 'image/png', buffer: PNG });

  await expect(page.locator('#upload-status')).toHaveText('Uploaded pixel.png');
  await expect(editor.locator('.e2-image')).toHaveCount(1);
}

test('uploads an image through the toolbar picker', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.e2-prosemirror');
  const image = editor.locator('.e2-image__img');

  await expect(image).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect(image).toHaveAttribute('alt', 'pixel');
  await expect(page.locator('#output')).toContainText('<img src="data:image/png;base64,');
});

test('shows move and resize affordances on the image', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.e2-prosemirror');
  const image = editor.locator('.e2-image__img');
  const handle = editor.locator('.e2-image__handle--se');

  await expect(image).toHaveCSS('cursor', 'grab');
  await expect(handle).toHaveCSS('cursor', 'nwse-resize');
  await expect(handle).toHaveCSS('opacity', '0');

  await image.hover();

  await expect(handle).toHaveCSS('opacity', '1');
  await expect(editor.locator('.e2-image__badge')).toHaveText('120 × 80');
});

test('resizes an image from a corner handle', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.e2-prosemirror');
  const handle = editor.locator('.e2-image__handle--se');
  const image = editor.locator('.e2-image__img');

  await image.hover();
  const box = await handle.boundingBox();
  expect(box).not.toBeNull();

  await page.mouse.move(
    (box?.x ?? 0) + (box?.width ?? 0) / 2,
    (box?.y ?? 0) + (box?.height ?? 0) / 2,
  );
  await page.mouse.down();
  await page.mouse.move((box?.x ?? 0) + 80, (box?.y ?? 0) + 60, { steps: 6 });
  await page.mouse.up();

  const html = (await page.locator('#output').textContent()) ?? '';
  const width = Number(html.match(/width="(\d+)"/)?.[1] ?? 0);
  const height = Number(html.match(/height="(\d+)"/)?.[1] ?? 0);

  expect(width).toBeGreaterThan(24);
  expect(height).toBeGreaterThan(24);
  await expect(image).toHaveCSS('width', `${width}px`);
});

test('moves an image by dragging without duplicating it', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.e2-prosemirror');
  const image = editor.locator('.e2-image__img').first();
  const target = editor.locator('p').nth(1);

  await image.dragTo(target);

  await expect(editor.locator('.e2-image')).toHaveCount(1);
  await expect(target.locator('.e2-image')).toHaveCount(1);

  const html = (await page.locator('#output').textContent()) ?? '';
  expect(html.match(/<img /g) ?? []).toHaveLength(1);
});
