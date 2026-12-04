import { expect, test } from '@playwright/test';

/**
 * Cross-browser smoke suite. The full editor suite runs on Chromium; Firefox and WebKit run this
 * focused set so a browser engine regression fails the matrix without tripling the whole suite.
 */
test('renders, edits and formats content', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('.td-prosemirror h1')).toHaveText('Tedditor');

  const editor = page.locator('.td-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Cross browser');

  await expect(page.locator('#output')).toContainText('<p>Cross browser</p>');

  await page.keyboard.press('ControlOrMeta+A');
  await page.locator('.td-toolbar-row button[data-command="bold"]').click();

  await expect(page.locator('#output')).toContainText('<strong>Cross browser</strong>');
});

test('undoes and redoes a change', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.td-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('History');

  await expect(page.locator('#output')).toContainText('<p>History</p>');

  await page.keyboard.press('ControlOrMeta+Z');
  await expect(page.locator('#output')).not.toContainText('<p>History</p>');

  await page.keyboard.press('ControlOrMeta+Shift+Z');
  await expect(page.locator('#output')).toContainText('<p>History</p>');
});

test('inserts a table and serializes clean HTML', async ({ page }) => {
  await page.goto('/');

  await page.locator('.td-prosemirror').click();
  // Click the trailing paragraph so the table lands after the sample table on every platform.
  await page.locator('.td-prosemirror > p').last().click();
  await page.locator('.td-toolbar-row button[data-command="table"]').click();
  await page.locator('.td-table-picker__cell[data-row="2"][data-column="2"]').click();

  const table = page.locator('.td-prosemirror table').last();
  await expect(table.locator('tr')).toHaveCount(2);
  await expect(page.locator('#output')).toContainText('<table>');
});

test('sanitizes pasted HTML and never executes scripts', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.td-prosemirror');
  await editor.locator(':scope > p').last().click();
  await editor.evaluate((element) => {
    const data = new DataTransfer();
    data.setData(
      'text/html',
      '<p onclick="window.__tedditorPwned = true">Safe</p>' +
        '<script>window.__tedditorPwned = true</script>' +
        '<a href="javascript:alert(1)">bad link</a>',
    );
    const event = new ClipboardEvent('paste', { bubbles: true, cancelable: true });
    // Firefox does not reliably attach clipboard data from a synthetic event's initializer.
    Object.defineProperty(event, 'clipboardData', { value: data });
    element.dispatchEvent(event);
  });

  await expect(editor).toContainText('Safe');
  await expect(editor.locator('script')).toHaveCount(0);

  const pwned = await page.evaluate(
    () => (window as unknown as { __tedditorPwned?: boolean }).__tedditorPwned,
  );
  expect(pwned).toBeUndefined();
});
