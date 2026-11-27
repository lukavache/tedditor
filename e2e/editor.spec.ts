import { expect, test } from '@playwright/test';

test('renders initial content and clean HTML output', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('.e2-prosemirror h1')).toHaveText('Edit2');
  await expect(page.locator('#output')).toContainText('<h1>Edit2</h1>');
  await expect(page.locator('#output')).toContainText('<strong>CMS and admin panels</strong>');
  await expect(page.locator('.e2-prosemirror table')).toBeVisible();
  await expect(page.locator('#output')).toContainText('<table>');
  await expect(page.locator('#output')).toContainText('data-e2-spacing="lg"');
});

test('inserts a table and reveals the table tools', async ({ page }) => {
  await page.goto('/');

  const addRow = page.locator('.e2-toolbar-row button[data-command="addRow"]');
  await expect(addRow).toBeHidden();

  await page.locator('.e2-prosemirror').click();
  await page.locator('#insert-table').click();

  await expect(page.locator('.e2-prosemirror table')).toHaveCount(2);
  await expect(addRow).toBeVisible();
});

test('inserts a table from the grid picker and edits it with the floating toolbar', async ({
  page,
}) => {
  await page.goto('/');

  await page.locator('.e2-prosemirror').click();
  await page.locator('.e2-toolbar-row button[data-command="table"]').click();
  await expect(page.locator('.e2-table-picker')).toBeVisible();

  await page.locator('.e2-table-picker__cell[data-row="2"][data-column="3"]').click();

  const table = page.locator('.e2-prosemirror table').last();
  await expect(table.locator('tr')).toHaveCount(2);
  await expect(page.locator('.e2-table-toolbar')).toBeVisible();

  await page.locator('.e2-table-toolbar [data-table-command="addRowAfter"]').click();
  await expect(table.locator('tr')).toHaveCount(3);

  await page.locator('.e2-table-toolbar [data-cell-align="center"]').click();
  await expect(page.locator('#output')).toContainText('data-e2-cell-align="center"');

  await page.locator('.e2-table-toolbar [data-table-command="caption"]').click();
  await page.locator('.e2-table-caption-dialog input[name="caption"]').fill('Quarterly revenue');
  await page.locator('.e2-table-caption-dialog button[type="submit"]').click();
  await expect(page.locator('#output')).toContainText('<caption>Quarterly revenue</caption>');
});

test('opens a table actions menu on right-click', async ({ page }) => {
  await page.goto('/');

  await page.locator('.e2-prosemirror').click();
  await page.locator('.e2-toolbar-row button[data-command="table"]').click();
  await page.locator('.e2-table-picker__cell[data-row="2"][data-column="2"]').click();

  const table = page.locator('.e2-prosemirror table').last();
  await table.locator('td').first().click({ button: 'right' });

  const menu = page.locator('.e2-table-context-menu');
  await expect(menu).toBeVisible();

  await menu.locator('[data-table-command="addRowAfter"]').click();
  await expect(table.locator('tr')).toHaveCount(3);
  await expect(menu).toBeHidden();
});

test('imports a table from a CSV file', async ({ page }) => {
  await page.goto('/');

  await page.locator('.e2-prosemirror').click();
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator('.e2-toolbar-row button[data-command="table"]').click();
  await page.locator('.e2-table-picker__import').click();

  const chooser = await chooserPromise;
  await chooser.setFiles({
    name: 'people.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Name,Score\nAda,10\nGrace,12'),
  });

  const table = page.locator('.e2-prosemirror table').last();
  await expect(table.locator('tr')).toHaveCount(3);
  await expect(page.locator('#output')).toContainText('<th><p>Name</p></th>');
  await expect(page.locator('#output')).toContainText('<td><p>Grace</p></td>');
});

test('applies a spacing token from the host UI', async ({ page }) => {
  await page.goto('/');

  await page.locator('.e2-prosemirror p').first().click();
  await page.selectOption('#spacing', 'xl');

  await expect(page.locator('#output')).toContainText('data-e2-spacing="xl"');
});

test('applies margin and padding from the spacing popover', async ({ page }) => {
  await page.goto('/');

  await page.locator('.e2-prosemirror p').first().click();
  await page.locator('.e2-toolbar-row button[data-command="spacing"]').click();

  const panel = page.locator('.e2-spacing-panel');
  await expect(panel).toBeVisible();

  const top = panel.locator('[data-kind="margin"][data-side="blockStart"]');
  await top.fill('12px');
  await top.press('Enter');
  await expect(page.locator('#output')).toContainText('data-e2-margin="12px 0 0 0"');

  const right = panel.locator('[data-kind="padding"][data-side="inlineEnd"]');
  await right.fill('8px');
  await right.press('Enter');
  await expect(page.locator('#output')).toContainText('data-e2-padding="0 8px 0 0"');

  await panel.locator('[data-breakpoint]').selectOption('md');
  await top.fill('20px');
  await top.press('Enter');
  await expect(page.locator('#output')).toContainText('data-e2-margin-md="20px 0 0 0"');

  await panel.locator('[data-width]').selectOption('narrow');
  await expect(page.locator('#output')).toContainText('data-e2-width="narrow"');

  const css = await page.locator('style[data-e2-spacing]').textContent();
  expect(css).toContain('@container e2-content (min-width: 768px)');
  expect(css).toContain('[data-e2-width="narrow"]');

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
});

test('applies breakpoint spacing as the editor container resizes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  const paragraph = page.locator('.e2-prosemirror p').first();
  await paragraph.click();
  await page.locator('.e2-toolbar-row button[data-command="spacing"]').click();

  const panel = page.locator('.e2-spacing-panel');
  const top = panel.locator('[data-kind="margin"][data-side="blockStart"]');
  await top.fill('8px');
  await top.press('Enter');

  await panel.locator('[data-breakpoint]').selectOption('md');
  await top.fill('24px');
  await top.press('Enter');
  await expect(page.locator('#output')).toContainText('data-e2-margin-md="24px 0 0 0"');

  await panel.locator('[data-width]').selectOption('narrow');
  await page.keyboard.press('Escape');

  await expect(paragraph).toHaveCSS('margin-block-start', '24px');
  await expect(paragraph).toHaveCSS('max-width', '768px');

  // The breakpoint margin rule must not reset the auto inline margins that center a capped block.
  const box = await paragraph.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      width: Number.parseFloat(style.width),
      start: Number.parseFloat(style.marginInlineStart),
      end: Number.parseFloat(style.marginInlineEnd),
    };
  });
  expect(box.width).toBe(768);
  expect(box.start).toBeGreaterThan(0);
  expect(Math.abs(box.start - box.end)).toBeLessThanOrEqual(1);

  await page.setViewportSize({ width: 640, height: 800 });
  await expect(paragraph).toHaveCSS('margin-block-start', '8px');
});

test('mirrors box spacing in RTL layouts', async ({ page }) => {
  await page.goto('/');

  const paragraph = page.locator('.e2-prosemirror p').first();
  await paragraph.click();
  await page.locator('.e2-toolbar-row button[data-command="spacing"]').click();

  const panel = page.locator('.e2-spacing-panel');
  await panel.locator('[data-kind="margin"][data-side="blockStart"]').fill('10px');
  await panel.locator('[data-kind="margin"][data-side="blockStart"]').press('Enter');
  await panel.locator('[data-kind="margin"][data-side="inlineStart"]').fill('30px');
  await panel.locator('[data-kind="margin"][data-side="inlineStart"]').press('Enter');
  await page.keyboard.press('Escape');

  await page.evaluate(() => {
    document.documentElement.dir = 'rtl';
  });

  await expect(paragraph).toHaveCSS('margin-right', '30px');
  await expect(paragraph).toHaveCSS('margin-left', '0px');
});

test('edits content and formats it from the toolbar', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.e2-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Hello Edit2');

  await expect(page.locator('#output')).toContainText('<p>Hello Edit2</p>');

  await page.keyboard.press('ControlOrMeta+A');
  await page.locator('.e2-toolbar-row button[data-command="bold"]').click();
  await expect(page.locator('#output')).toContainText('<strong>Hello Edit2</strong>');

  await page.locator('.e2-toolbar-row button[data-command="h2"]').click();
  await expect(page.locator('.e2-prosemirror h2')).toHaveText('Hello Edit2');
  await expect(page.locator('#output')).toContainText('<h2><strong>Hello Edit2</strong></h2>');
});

test('supports markdown-style input rules', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.e2-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('## A heading');
  await page.keyboard.press('Enter');
  await page.keyboard.type('- first item');
  await page.keyboard.press('Enter');
  await page.keyboard.type('second item');

  await expect(page.locator('.e2-prosemirror h2')).toHaveText('A heading');
  await expect(page.locator('.e2-prosemirror li')).toHaveCount(2);
});

test('autolinks a URL followed by a space', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.e2-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('See https://example.com ');

  await expect(page.locator('#output')).toContainText(
    '<a href="https://example.com">https://example.com</a>',
  );
});

test('inserts plain text when Shift is held while pasting', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.e2-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Start');

  await page.keyboard.down('Shift');
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData('text/plain', '<b>plain</b>');
    data.setData('text/html', '<b>html</b>');
    const event = new ClipboardEvent('paste', {
      clipboardData: data,
      bubbles: true,
      cancelable: true,
    });
    document.querySelector('.e2-prosemirror')?.dispatchEvent(event);
  });
  await page.keyboard.up('Shift');

  await expect(page.locator('.e2-prosemirror b')).toHaveCount(0);
  await expect(page.locator('#output')).toContainText('&lt;b&gt;plain&lt;/b&gt;');
});

test('formats a selection from the bubble menu', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.e2-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Bubble');
  await page.keyboard.press('ControlOrMeta+A');

  const bubble = page.locator('.e2-bubble-menu');
  await expect(bubble).toBeVisible();
  await bubble.locator('button[data-bubble-command="underline"]').click();

  await expect(page.locator('#output')).toContainText('<u>Bubble</u>');
});

test('inserts and removes a link with the link dialog', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.e2-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Link me');
  await page.keyboard.press('ControlOrMeta+A');

  await page.locator('.e2-toolbar-row button[data-command="link"]').click();
  await page.locator('.e2-link-dialog input[name="href"]').fill('https://example.com/docs');
  await page.locator('.e2-link-dialog button[type="submit"]').click();

  await expect(page.locator('#output')).toContainText(
    '<a href="https://example.com/docs">Link me</a>',
  );

  await page.keyboard.press('ControlOrMeta+A');
  await page.locator('.e2-toolbar-row button[data-command="link"]').click();
  await page.locator('.e2-link-dialog button[data-action="remove"]').click();

  await expect(page.locator('#output')).toContainText('<p>Link me</p>');
});

test('creates and checks a task list', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.e2-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Ship Phase 1');
  await page.keyboard.press('ControlOrMeta+A');
  await page.locator('.e2-toolbar-row button[data-command="taskList"]').click();

  const checkbox = page.locator('.e2-task-item input[type="checkbox"]');
  await expect(checkbox).toBeVisible();
  await expect(page.locator('#output')).toContainText('data-e2-task-list="true"');

  await checkbox.click();

  await expect(page.locator('#output')).toContainText('data-e2-checked="true"');
});

test('applies alignment and text color from toolbar selects', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.e2-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Styled text');
  await page.keyboard.press('ControlOrMeta+A');

  await page.selectOption('select[data-select="align"]', 'center');
  await expect(page.locator('#output')).toContainText('data-e2-align="center"');

  await page.selectOption('select[data-select="color"]', 'red');
  await expect(page.locator('#output')).toContainText('data-e2-color="red"');

  await page.locator('input[data-color-input="color"]').evaluate((input) => {
    (input as HTMLInputElement).value = '#ff5500';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  await expect(page.locator('#output')).toContainText('data-e2-color="#ff5500"');
  await expect
    .poll(async () => page.locator('style[data-e2-spacing]').textContent())
    .toContain('[data-e2-color="#ff5500"] { color: #ff5500; }');
  await expect(page.locator('.e2-prosemirror [data-e2-color="#ff5500"]')).toHaveCSS(
    'color',
    'rgb(255, 85, 0)',
  );
});

test('collapses toolbar items into a More menu on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  const more = page.locator('.e2-toolbar-more');
  await expect(more).toBeVisible();
  await expect(page.locator('.e2-toolbar-overflow')).toBeHidden();

  await more.click();
  await expect(page.locator('.e2-toolbar-overflow')).toBeVisible();

  await page.locator('.e2-toolbar-overflow button[data-command="source"]').click();
  await expect(page.locator('.e2-source')).toBeVisible();
});

test('read-only mode blocks editing', async ({ page }) => {
  await page.goto('/');

  await page.locator('#toggle-readonly').click();
  await expect(page.locator('#toggle-readonly')).toHaveText('Enable editing');

  const before = await page.locator('#output').textContent();
  await page.locator('.e2-prosemirror').click();
  await page.keyboard.type('should not appear');

  await expect(page.locator('#output')).toHaveText(before ?? '');
});

test('edits HTML in source mode and applies it', async ({ page }) => {
  await page.goto('/');

  await page.locator('.e2-toolbar-row button[data-command="source"]').click();

  const source = page.locator('.e2-source .cm-content');
  await expect(source).toBeVisible();
  await expect(page.locator('.e2-prosemirror')).toBeHidden();
  expect(await page.locator('.e2-source .cm-line').count()).toBeGreaterThan(1);

  await source.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('<h1>From source</h1><p>Edited in CodeMirror</p>');
  await expect(page.locator('#output')).toContainText('<h1>From source</h1>');

  await page.keyboard.press('ControlOrMeta+Enter');

  await expect(page.locator('.e2-prosemirror h1')).toHaveText('From source');
  await expect(page.locator('.e2-prosemirror p')).toHaveText('Edited in CodeMirror');
  await expect(source).toBeHidden();
});

test('discards source edits on cancel', async ({ page }) => {
  await page.goto('/');

  const before = await page.locator('#output').textContent();
  await page.locator('.e2-toolbar-row button[data-command="source"]').click();

  const source = page.locator('.e2-source .cm-content');
  await expect(source).toBeVisible();
  await source.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('<h1>Discard me</h1>');
  await expect(page.locator('#output')).toContainText('Discard me');

  await page.keyboard.press('Escape');

  await expect(page.locator('.e2-source')).toBeHidden();
  await expect(page.locator('.e2-prosemirror h1').first()).toHaveText('Edit2');
  await expect(page.locator('#output')).toHaveText(before ?? '');
});

test('warns about unsupported markup and never runs scripts', async ({ page }) => {
  await page.goto('/');
  await page.locator('.e2-toolbar-row button[data-command="source"]').click();

  const source = page.locator('.e2-source .cm-content');
  await source.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('<p>Safe</p><script>window.__e2Pwned = true</script>');

  await expect(page.locator('.e2-source-warning')).toBeVisible();
  await page.locator('[data-source-action="apply"]').click();

  await expect(page.locator('.e2-prosemirror p').first()).toHaveText('Safe');
  await expect(page.locator('.e2-prosemirror script')).toHaveCount(0);

  const pwned = await page.evaluate(() => (window as unknown as { __e2Pwned?: boolean }).__e2Pwned);
  expect(pwned).toBeUndefined();
});

test('expands Emmet abbreviations in source mode', async ({ page }) => {
  await page.goto('/');
  await page.locator('.e2-toolbar-row button[data-command="source"]').click();

  const source = page.locator('.e2-source .cm-content');
  await source.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('div.card>p');
  await page.keyboard.press('Tab');

  await expect(source).toContainText('<div class="card">');
  await expect(source).toContainText('<p></p>');
  await expect(source).toContainText('</div>');
});

test('renders a sandboxed live preview', async ({ page }) => {
  await page.goto('/');
  await page.locator('.e2-toolbar-row button[data-command="source"]').click();

  const preview = page.frameLocator('.e2-source-preview');
  await expect(preview.locator('h1').first()).toHaveText('Edit2');

  const source = page.locator('.e2-source .cm-content');
  await source.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText(
    '<h1>Live preview</h1><script>window.parent.__e2PreviewPwned = true</script>',
  );

  await expect(preview.locator('h1')).toHaveText('Live preview');
  const pwned = await page.evaluate(
    () => (window as unknown as { __e2PreviewPwned?: boolean }).__e2PreviewPwned,
  );
  expect(pwned).toBeUndefined();

  await page.locator('[data-source-action="preview"]').click();
  await expect(page.locator('.e2-source-preview')).toBeHidden();
});

test('inserts a breakpoint block from the source toolbar', async ({ page }) => {
  await page.goto('/');
  await page.locator('.e2-toolbar-row button[data-command="source"]').click();

  const source = page.locator('.e2-source .cm-content');
  await source.click();
  await page.locator('[data-source-action="breakpoint"]').click();

  await expect(source).toContainText('@media (min-width: 768px)');
});

test('formats HTML from the source toolbar', async ({ page }) => {
  await page.goto('/');
  await page.locator('.e2-toolbar-row button[data-command="source"]').click();

  const source = page.locator('.e2-source .cm-content');
  await source.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('<p>One</p><p>Two</p><p>Three</p>');
  await page.locator('[data-source-action="format"]').click();

  await expect.poll(() => page.locator('.e2-source .cm-line').count()).toBeGreaterThan(1);
});
