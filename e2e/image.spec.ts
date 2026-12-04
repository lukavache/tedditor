import { expect, type Page, test } from '@playwright/test';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAHgAAABQCAYAAADSm7GJAAAA0klEQVR4nO3RMQ0AIADAMMygDPmIABkko0f/JRtz7UPXeB2AwRiMwZ8yOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gOIPjDI4zOM7gLpahuFZii7nLAAAAAElFTkSuQmCC',
  'base64',
);

async function uploadImage(page: Page): Promise<void> {
  const editor = page.locator('.td-prosemirror');
  await editor.locator('p').first().click();

  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator('.td-toolbar-row button[data-command="image"]').click();
  const chooser = await chooserPromise;
  await chooser.setFiles({ name: 'pixel.png', mimeType: 'image/png', buffer: PNG });

  await expect(page.locator('#upload-status')).toHaveText('Uploaded pixel.png');
  await expect(editor.locator('.td-image')).toHaveCount(1);
}

test('uploads an image through the toolbar picker', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.td-prosemirror');
  const image = editor.locator('.td-image__img');

  await expect(image).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect(image).toHaveAttribute('alt', 'pixel');
  await expect(image).toHaveAttribute('loading', 'lazy');
  await expect(page.locator('#output')).toContainText('<img src="data:image/png;base64,');
  await expect(page.locator('#output')).toContainText('loading="lazy"');
});

test('undoes and redoes a finished upload in a single step', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.td-prosemirror');
  await editor.locator('p').last().click();
  await page.keyboard.press('ControlOrMeta+z');

  await expect(editor.locator('.td-image')).toHaveCount(0);
  await expect(page.locator('#output')).not.toContainText('<img');

  await page.keyboard.press('ControlOrMeta+Shift+z');

  await expect(editor.locator('.td-image')).toHaveCount(1);
  await expect(editor.locator('.td-image__img')).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect(page.locator('#output')).toContainText('<img src="data:image/png;base64,');
});

test('shows move and resize affordances on the image', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.td-prosemirror');
  const image = editor.locator('.td-image__img');
  const handle = editor.locator('.td-image__handle--se');

  await expect(image).toHaveCSS('cursor', 'grab');
  await expect(handle).toHaveCSS('cursor', 'nwse-resize');
  await expect(handle).toHaveCSS('opacity', '0');

  await image.hover();

  await expect(handle).toHaveCSS('opacity', '1');
  await expect(editor.locator('.td-image__badge')).toHaveText('120 × 80');
});

test('resizes an image from a corner handle', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.td-prosemirror');
  const handle = editor.locator('.td-image__handle--se');
  const image = editor.locator('.td-image__img');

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

test('aligns a selected image from the floating toolbar', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.td-prosemirror');
  await editor.locator('.td-image__img').click();

  const toolbar = page.locator('.td-image-toolbar');
  await expect(toolbar).toBeVisible();

  await toolbar.locator('[data-image-align="center"]').click();

  await expect(editor.locator('.td-image')).toHaveAttribute('data-td-align', 'center');
  await expect(toolbar.locator('[data-image-align="center"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('#output')).toContainText('data-td-align="center"');
});

test('floats a selected image so text wraps around it', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.td-prosemirror');
  await editor.locator('.td-image__img').click();

  const toolbar = page.locator('.td-image-toolbar');
  const floatLeft = toolbar.locator('[data-image-float="left"]');
  await floatLeft.click();

  await expect(editor.locator('.td-image')).toHaveAttribute('data-td-float', 'left');
  await expect(floatLeft).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#output')).toContainText('data-td-float="left"');

  await floatLeft.click();
  await expect(editor.locator('.td-image')).not.toHaveAttribute('data-td-float');
  await expect(page.locator('#output')).not.toContainText('data-td-float');
});

test('adds and edits a caption from the image toolbar', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.td-prosemirror');
  await editor.locator('.td-image__img').click();
  await page.locator('.td-image-toolbar [data-image-action="caption"]').click();

  const caption = editor.locator('figcaption');
  await expect(caption).toBeVisible();
  await caption.click();
  await page.keyboard.type('A test image');

  await expect(page.locator('#output')).toContainText('<figcaption>A test image</figcaption>');

  await editor.locator('.td-image__img').click();
  const toolbar = page.locator('.td-image-toolbar');
  await expect(toolbar.locator('[data-image-action="caption"]')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await toolbar.locator('[data-image-action="caption"]').click();

  await expect(editor.locator('figure')).toHaveCount(0);
  await expect(page.locator('#output')).toContainText('<p>A test image</p>');
});

test('edits alt text from the image toolbar', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.td-prosemirror');
  await editor.locator('.td-image__img').click();
  await page.locator('.td-image-toolbar [data-image-action="alt"]').click();

  const dialog = page.locator('.td-image-dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('input[name="alt"]').fill('A 120 by 80 pixel test image');
  await dialog.locator('button[type="submit"]').click();

  await expect(dialog).toBeHidden();
  await expect(editor.locator('.td-image__img')).toHaveAttribute(
    'alt',
    'A 120 by 80 pixel test image',
  );
  await expect(page.locator('#output')).toContainText('alt="A 120 by 80 pixel test image"');
});

test('edits an external image URL and layout from the dialog', async ({ page }) => {
  await page.route('https://example.com/cat.png', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: PNG }),
  );

  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.td-prosemirror');
  await editor.locator('.td-image__img').click();
  await page.locator('.td-image-toolbar [data-image-action="alt"]').click();

  const dialog = page.locator('.td-image-dialog');
  await expect(dialog).toBeVisible();

  await dialog.locator('input[name="src"]').fill('example.com/cat.png');
  await dialog.locator('input[name="width"]').fill('200');
  await dialog.locator('select[name="alignment"]').selectOption('center');
  await dialog.locator('select[name="float"]').selectOption('right');
  await dialog.locator('button[type="submit"]').click();

  await expect(dialog).toBeHidden();
  await expect(editor.locator('.td-image__img')).toHaveAttribute(
    'src',
    'https://example.com/cat.png',
  );
  await expect(editor.locator('.td-image__img')).toHaveCSS('width', '200px');
  await expect(editor.locator('.td-image')).toHaveAttribute('data-td-align', 'center');
  await expect(editor.locator('.td-image')).toHaveAttribute('data-td-float', 'right');
  await expect(page.locator('#output')).toContainText('src="https://example.com/cat.png"');
});

test('configures a caption from the image dialog', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.td-prosemirror');
  await editor.locator('.td-image__img').click();
  await page.locator('.td-image-toolbar [data-image-action="alt"]').click();

  const dialog = page.locator('.td-image-dialog');
  await dialog.locator('input[name="captionEnabled"]').check();

  const float = dialog.locator('select[name="float"]');
  await expect(float).toBeDisabled();

  await dialog.locator('input[name="caption"]').fill('A caption from the dialog');
  await dialog.locator('button[type="submit"]').click();

  await expect(dialog).toBeHidden();
  await expect(editor.locator('figcaption')).toHaveText('A caption from the dialog');
  await expect(editor.locator('.td-image')).not.toHaveAttribute('data-td-float');
  await expect(page.locator('#output')).toContainText(
    '<figcaption>A caption from the dialog</figcaption>',
  );
});

test('warns about a missing alt text and removes the image', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.td-prosemirror');
  const image = editor.locator('.td-image__img').first();
  await image.click();
  await page.locator('.td-image-toolbar [data-image-action="alt"]').click();

  const dialog = page.locator('.td-image-dialog');
  await dialog.locator('input[name="alt"]').fill('');
  await dialog.locator('button[type="submit"]').click();
  await expect(dialog).toBeHidden();

  await expect(editor.locator('.td-image__alt-warning')).toBeAttached();

  await image.click();
  await page.locator('.td-image-toolbar [data-image-action="delete"]').click();

  await expect(editor.locator('.td-image')).toHaveCount(0);
  await expect(page.locator('#output')).not.toContainText('<img');
});

test('browses and inserts a file from the built-in media browser', async ({ page }) => {
  await page.goto('/');
  await page.locator('#browse-media').click();

  const dialog = page.locator('.td-browse');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.td-browse__card')).toHaveCount(2);

  await dialog.locator('.td-browse__card').first().click();
  await expect(dialog.locator('.td-browse__count')).toHaveText('1 selected');
  await dialog.locator('[data-action="confirm"]').click();

  await expect(dialog).toBeHidden();
  await expect(page.locator('.td-prosemirror .td-image')).toHaveCount(1);
  await expect(page.locator('#output')).toContainText('alt="Sample cat"');
});

test('moves an image by dragging without duplicating it', async ({ page }) => {
  await page.goto('/');
  await uploadImage(page);

  const editor = page.locator('.td-prosemirror');
  const image = editor.locator('.td-image__img').first();
  const target = editor.locator('p').nth(1);

  await image.dragTo(target);

  await expect(editor.locator('.td-image')).toHaveCount(1);
  await expect(target.locator('.td-image')).toHaveCount(1);

  const html = (await page.locator('#output').textContent()) ?? '';
  expect(html.match(/<img /g) ?? []).toHaveLength(1);
});
