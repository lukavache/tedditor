import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

test('custom color pickers match the dropdown height', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const controls = page.locator('.td-toolbar-row .td-color-control:has(input[type="color"])');
  await expect(controls).toHaveCount(2);
  for (const control of await controls.all()) {
    await expect(control.locator('input[type="color"]')).toBeVisible();
    expect(
      await control.evaluate((element) => {
        const select = element.querySelector('select')!;
        const input = element.querySelector('input')!;
        return input.getBoundingClientRect().height - select.getBoundingClientRect().height;
      }),
    ).toBe(0);
  }
});

test('resizes a whole table at the corner and persists its dimensions', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const table = page.locator('.td-prosemirror table');
  const handle = page.getByRole('button', { name: /^Resize table/ });
  await table.hover();
  await expect(handle).toHaveCSS('opacity', '1');
  await handle.scrollIntoViewIfNeeded();
  const corner = (await handle.boundingBox())!;
  const initial = (await table.boundingBox())!;
  const x = corner.x + corner.width / 2;
  const y = corner.y + corner.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 100, y + 50, { steps: 5 });
  expect((await table.boundingBox())!.width).toBeLessThan(initial.width - 70);
  await page.mouse.up();
  expect((await table.boundingBox())!.height).toBeGreaterThan(initial.height + 35);
  await expect(page.locator('#output')).toContainText('data-colwidth=');
  await expect(page.locator('#output')).toContainText('data-td-table-height=');

  const resizedWidth = (await table.boundingBox())!.width;
  await handle.press('ArrowLeft');
  expect((await table.boundingBox())!.width).toBeLessThan(resizedWidth);
  await table.locator('td').first().click();
  await page.keyboard.press('ControlOrMeta+z');
  expect((await table.boundingBox())!.width).toBeCloseTo(resizedWidth, 0);

  const firstColumn = table.locator('col').first();
  const columnWidth = (await firstColumn.boundingBox())!.width;
  const firstCell = (await table.locator('th').first().boundingBox())!;
  const edge = firstCell.x + firstCell.width - 1;
  const rowCenter = firstCell.y + firstCell.height / 2;
  await page.mouse.move(edge, rowCenter);
  await page.mouse.down();
  await page.mouse.move(edge + 30, rowCenter, { steps: 4 });
  await page.mouse.up();
  expect((await firstColumn.boundingBox())!.width).toBeGreaterThan(columnWidth + 20);
});

test('saved HTML renders colors, borders and resized table dimensions', async ({ page }) => {
  await page.goto('/');
  const moduleUrl = `/@fs${resolve(__dirname, '../packages/tedditor/src/index.ts')}`;
  await page.evaluate(async (url) => {
    const { renderHtml } = await import(url);
    const stored = `<p><span data-td-color="red">Palette</span>
      <span data-td-color="#1255aa"><span data-td-highlight="#eeee00">Custom</span></span>
      <span data-td-highlight="yellow">Highlight</span></p>
      <table data-td-bordered="true" data-td-table-height="140"><tbody><tr>
      <td data-colwidth="140" data-td-cell-border="strong"><p>Strong</p></td>
      <td data-colwidth="120"><p>Default</p></td>
      <td data-colwidth="120" data-td-cell-border="none"><p>Hidden</p></td>
      </tr></tbody></table>`;
    document.body.insertAdjacentHTML('beforeend', renderHtml(stored));
  }, moduleUrl);

  const rendered = page.locator('.td-rendered');
  await expect(rendered.getByText('Palette')).toHaveCSS('color', 'rgb(220, 38, 38)');
  await expect(rendered.getByText('Custom')).toHaveCSS('color', 'rgb(18, 85, 170)');
  await expect(rendered.getByText('Custom')).toHaveCSS('background-color', 'rgb(238, 238, 0)');
  await expect(rendered.getByText('Highlight')).toHaveCSS('background-color', 'rgb(254, 240, 138)');
  await expect(rendered.locator('table')).toHaveCSS('border-top-width', '2px');
  await expect(rendered.locator('table')).toHaveCSS('height', '140px');
  await expect(rendered.locator('col').first()).toHaveCSS('width', '140px');
  await expect(rendered.locator('td').nth(0)).toHaveCSS('border-top-width', '2px');
  await expect(rendered.locator('td').nth(1)).toHaveCSS('border-top-width', '1px');
  await expect(rendered.locator('td').nth(2)).toHaveCSS('border-top-style', 'hidden');
});

test('renders initial content and clean HTML output', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('.td-prosemirror h1')).toHaveText('Tedditor');
  await expect(page.locator('#output')).toContainText('<h1>Tedditor</h1>');
  await expect(page.locator('#output')).toContainText('<strong>CMS and admin panels</strong>');
  await expect(page.locator('.td-prosemirror table')).toBeVisible();
  await expect(page.locator('#output')).toContainText('<table>');
  await expect(page.locator('#output')).toContainText('data-td-spacing="lg"');
});

test('inserts a table and reveals the table tools', async ({ page }) => {
  await page.goto('/');

  const addRow = page.locator('.td-toolbar-row button[data-command="addRow"]');
  await expect(addRow).toBeHidden();

  await page.locator('.td-prosemirror').click();
  await page.locator('#insert-table').click();

  await expect(page.locator('.td-prosemirror table')).toHaveCount(2);
  await expect(addRow).toBeVisible();
});

test('inserts a table from the grid picker and edits it with the floating toolbar', async ({
  page,
}) => {
  await page.goto('/');

  await page.locator('.td-prosemirror').click();
  // The sample document already contains a table; click the trailing paragraph so the new table
  // lands after it on every platform. `Control+End` is not a caret binding on macOS.
  await page.locator('.td-prosemirror > p').last().click();
  await page.locator('.td-toolbar-row button[data-command="table"]').click();
  await expect(page.locator('.td-table-picker')).toBeVisible();

  await page.locator('.td-table-picker__cell[data-row="2"][data-column="3"]').click();

  const table = page.locator('.td-prosemirror table').last();
  await expect(table.locator('tr')).toHaveCount(2);
  await expect(page.locator('.td-table-toolbar')).toBeVisible();

  await page.locator('.td-table-toolbar [data-table-command="addRowAfter"]').click();
  await expect(table.locator('tr')).toHaveCount(3);

  await page.locator('.td-table-toolbar [data-cell-align="center"]').click();
  await expect(page.locator('#output')).toContainText('data-td-cell-align="center"');

  await page.locator('.td-table-toolbar [data-table-command="caption"]').click();
  await page.locator('.td-table-caption-dialog input[name="caption"]').fill('Quarterly revenue');
  await page.locator('.td-table-caption-dialog button[type="submit"]').click();
  await expect(page.locator('#output')).toContainText('<caption>Quarterly revenue</caption>');
});

test('opens a table actions menu on right-click', async ({ page }) => {
  await page.goto('/');

  await page.locator('.td-prosemirror').click();
  // The sample document already contains a table; click the trailing paragraph so the new table
  // lands after it on every platform. `Control+End` is not a caret binding on macOS.
  await page.locator('.td-prosemirror > p').last().click();
  await page.locator('.td-toolbar-row button[data-command="table"]').click();
  await page.locator('.td-table-picker__cell[data-row="2"][data-column="2"]').click();

  const table = page.locator('.td-prosemirror table').last();
  await table.locator('td').first().click({ button: 'right' });

  const menu = page.locator('.td-table-context-menu');
  await expect(menu).toBeVisible();

  await menu.locator('[data-table-command="addRowAfter"]').click();
  await expect(table.locator('tr')).toHaveCount(3);
  await expect(menu).toBeHidden();
});

test('imports a table from a CSV file', async ({ page }) => {
  await page.goto('/');

  await page.locator('.td-prosemirror').click();
  // The sample document already contains a table; click the trailing paragraph so the import
  // lands after it on every platform. `Control+End` is not a caret binding on macOS.
  await page.locator('.td-prosemirror > p').last().click();
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator('.td-toolbar-row button[data-command="table"]').click();
  await page.locator('.td-table-picker__import').click();

  const chooser = await chooserPromise;
  await chooser.setFiles({
    name: 'people.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Name,Score\nAda,10\nGrace,12'),
  });

  const table = page.locator('.td-prosemirror table').last();
  await expect(table.locator('tr')).toHaveCount(3);
  await expect(page.locator('#output')).toContainText('<th><p>Name</p></th>');
  await expect(page.locator('#output')).toContainText('<td><p>Grace</p></td>');
});

test('applies a spacing token from the host UI', async ({ page }) => {
  await page.goto('/');

  await page.locator('.td-prosemirror p').first().click();
  await page.selectOption('#spacing', 'xl');

  await expect(page.locator('#output')).toContainText('data-td-spacing="xl"');
});

test('applies margin and padding from the spacing popover', async ({ page }) => {
  await page.goto('/');

  await page.locator('.td-prosemirror p').first().click();
  await page.locator('.td-toolbar-row button[data-command="spacing"]').click();

  const panel = page.locator('.td-spacing-panel');
  await expect(panel).toBeVisible();

  const top = panel.locator('[data-kind="margin"][data-side="blockStart"]');
  await top.fill('12px');
  await top.press('Enter');
  await expect(page.locator('#output')).toContainText('data-td-margin="12px 0 0 0"');

  const right = panel.locator('[data-kind="padding"][data-side="inlineEnd"]');
  await right.fill('8px');
  await right.press('Enter');
  await expect(page.locator('#output')).toContainText('data-td-padding="0 8px 0 0"');

  await panel.locator('[data-breakpoint]').selectOption('md');
  await top.fill('20px');
  await top.press('Enter');
  await expect(page.locator('#output')).toContainText('data-td-margin-md="20px 0 0 0"');

  await panel.locator('[data-width]').selectOption('narrow');
  await expect(page.locator('#output')).toContainText('data-td-width="narrow"');

  const css = await page.locator('style[data-td-spacing]').textContent();
  expect(css).toContain('@container td-content (min-width: 768px)');
  expect(css).toContain('[data-td-width="narrow"]');

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
});

test('applies breakpoint spacing as the editor container resizes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');

  const paragraph = page.locator('.td-prosemirror p').first();
  await paragraph.click();
  await page.locator('.td-toolbar-row button[data-command="spacing"]').click();

  const panel = page.locator('.td-spacing-panel');
  const top = panel.locator('[data-kind="margin"][data-side="blockStart"]');
  await top.fill('8px');
  await top.press('Enter');

  await panel.locator('[data-breakpoint]').selectOption('md');
  await top.fill('24px');
  await top.press('Enter');
  await expect(page.locator('#output')).toContainText('data-td-margin-md="24px 0 0 0"');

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

  const paragraph = page.locator('.td-prosemirror p').first();
  await paragraph.click();
  await page.locator('.td-toolbar-row button[data-command="spacing"]').click();

  const panel = page.locator('.td-spacing-panel');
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

  const editor = page.locator('.td-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Hello Tedditor');

  await expect(page.locator('#output')).toContainText('<p>Hello Tedditor</p>');

  await page.keyboard.press('ControlOrMeta+A');
  await page.locator('.td-toolbar-row button[data-command="bold"]').click();
  await expect(page.locator('#output')).toContainText('<strong>Hello Tedditor</strong>');

  await page.locator('.td-toolbar-row button[data-command="h2"]').click();
  await expect(page.locator('.td-prosemirror h2')).toHaveText('Hello Tedditor');
  await expect(page.locator('#output')).toContainText('<h2><strong>Hello Tedditor</strong></h2>');
});

test('supports markdown-style input rules', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.td-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('## A heading');
  await page.keyboard.press('Enter');
  await page.keyboard.type('- first item');
  await page.keyboard.press('Enter');
  await page.keyboard.type('second item');

  await expect(page.locator('.td-prosemirror h2')).toHaveText('A heading');
  await expect(page.locator('.td-prosemirror li')).toHaveCount(2);
});

test('autolinks a URL followed by a space', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.td-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('See https://example.com ');

  await expect(page.locator('#output')).toContainText(
    '<a href="https://example.com">https://example.com</a>',
  );
});

test('inserts plain text when Shift is held while pasting', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.td-prosemirror');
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
    document.querySelector('.td-prosemirror')?.dispatchEvent(event);
  });
  await page.keyboard.up('Shift');

  await expect(page.locator('.td-prosemirror b')).toHaveCount(0);
  await expect(page.locator('#output')).toContainText('&lt;b&gt;plain&lt;/b&gt;');
});

test('formats a selection from the bubble menu', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.td-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Bubble');
  await page.keyboard.press('ControlOrMeta+A');

  const bubble = page.locator('.td-bubble-menu');
  await expect(bubble).toBeVisible();
  await bubble.locator('button[data-bubble-command="underline"]').click();

  await expect(page.locator('#output')).toContainText('<u>Bubble</u>');
});

test('inserts and removes a link with the link dialog', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.td-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Link me');
  await page.keyboard.press('ControlOrMeta+A');

  await page.locator('.td-toolbar-row button[data-command="link"]').click();
  await page.locator('.td-link-dialog input[name="href"]').fill('https://example.com/docs');
  await page.locator('.td-link-dialog button[type="submit"]').click();

  await expect(page.locator('#output')).toContainText(
    '<a href="https://example.com/docs">Link me</a>',
  );

  await page.keyboard.press('ControlOrMeta+A');
  await page.locator('.td-toolbar-row button[data-command="link"]').click();
  await page.locator('.td-link-dialog button[data-action="remove"]').click();

  await expect(page.locator('#output')).toContainText('<p>Link me</p>');
});

test('creates and checks a task list', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.td-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Ship Phase 1');
  await page.keyboard.press('ControlOrMeta+A');
  await page.locator('.td-toolbar-row button[data-command="taskList"]').click();

  const checkbox = page.locator('.td-task-item input[type="checkbox"]');
  await expect(checkbox).toBeVisible();
  await expect(page.locator('#output')).toContainText('data-td-task-list="true"');

  await checkbox.click();

  await expect(page.locator('#output')).toContainText('data-td-checked="true"');
});

test('applies alignment and text color from toolbar selects', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.td-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Styled text');
  await page.keyboard.press('ControlOrMeta+A');

  await page.selectOption('select[data-select="align"]', 'center');
  await expect(page.locator('#output')).toContainText('data-td-align="center"');

  await page.selectOption('select[data-select="color"]', 'red');
  await expect(page.locator('#output')).toContainText('data-td-color="red"');

  await page.locator('input[data-color-input="color"]').evaluate((input) => {
    (input as HTMLInputElement).value = '#ff5500';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  await expect(page.locator('#output')).toContainText('data-td-color="#ff5500"');
  await expect
    .poll(async () => page.locator('style[data-td-spacing]').textContent())
    .toContain('[data-td-color="#ff5500"] { color: #ff5500; }');
  await expect(page.locator('.td-prosemirror [data-td-color="#ff5500"]')).toHaveCSS(
    'color',
    'rgb(255, 85, 0)',
  );
});

test('collapses toolbar items into a More menu on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  const more = page.locator('.td-toolbar-more');
  await expect(more).toBeVisible();
  await expect(page.locator('.td-toolbar-overflow')).toBeHidden();

  await more.click();
  await expect(page.locator('.td-toolbar-overflow')).toBeVisible();

  await page.locator('.td-toolbar-overflow button[data-command="source"]').click();
  await expect(page.locator('.td-source')).toBeVisible();
});

test('read-only mode blocks editing', async ({ page }) => {
  await page.goto('/');

  await page.locator('#toggle-readonly').click();
  await expect(page.locator('#toggle-readonly')).toHaveText('Enable editing');

  const before = await page.locator('#output').textContent();
  await page.locator('.td-prosemirror').click();
  await page.keyboard.type('should not appear');

  await expect(page.locator('#output')).toHaveText(before ?? '');
});

test('edits HTML in source mode and applies it', async ({ page }) => {
  await page.goto('/');

  await page.locator('.td-toolbar-row button[data-command="source"]').click();

  const source = page.locator('.td-source .cm-content');
  await expect(source).toBeVisible();
  await expect(page.locator('.td-prosemirror')).toBeHidden();
  expect(await page.locator('.td-source .cm-line').count()).toBeGreaterThan(1);

  await source.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('<h1>From source</h1><p>Edited in CodeMirror</p>');
  await expect(page.locator('#output')).toContainText('<h1>From source</h1>');

  await page.keyboard.press('ControlOrMeta+Enter');

  await expect(page.locator('.td-prosemirror h1')).toHaveText('From source');
  await expect(page.locator('.td-prosemirror p')).toHaveText('Edited in CodeMirror');
  await expect(source).toBeHidden();
});

test('discards source edits on cancel', async ({ page }) => {
  await page.goto('/');

  const before = await page.locator('#output').textContent();
  await page.locator('.td-toolbar-row button[data-command="source"]').click();

  const source = page.locator('.td-source .cm-content');
  await expect(source).toBeVisible();
  await source.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('<h1>Discard me</h1>');
  await expect(page.locator('#output')).toContainText('Discard me');

  await page.keyboard.press('Escape');

  await expect(page.locator('.td-source')).toBeHidden();
  await expect(page.locator('.td-prosemirror h1').first()).toHaveText('Tedditor');
  await expect(page.locator('#output')).toHaveText(before ?? '');
});

test('warns about unsupported markup and never runs scripts', async ({ page }) => {
  await page.goto('/');
  await page.locator('.td-toolbar-row button[data-command="source"]').click();

  const source = page.locator('.td-source .cm-content');
  await source.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('<p>Safe</p><script>window.__tedditorPwned = true</script>');

  await expect(page.locator('.td-source-warning')).toBeVisible();
  await page.locator('[data-source-action="apply"]').click();

  await expect(page.locator('.td-prosemirror p').first()).toHaveText('Safe');
  await expect(page.locator('.td-prosemirror script')).toHaveCount(0);

  const pwned = await page.evaluate(
    () => (window as unknown as { __tedditorPwned?: boolean }).__tedditorPwned,
  );
  expect(pwned).toBeUndefined();
});

test('expands Emmet abbreviations in source mode', async ({ page }) => {
  await page.goto('/');
  await page.locator('.td-toolbar-row button[data-command="source"]').click();

  const source = page.locator('.td-source .cm-content');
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
  await page.locator('.td-toolbar-row button[data-command="source"]').click();

  const preview = page.frameLocator('.td-source-preview');
  await expect(preview.locator('h1').first()).toHaveText('Tedditor');

  const source = page.locator('.td-source .cm-content');
  await source.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText(
    '<h1>Live preview</h1><script>window.parent.__tedditorPreviewPwned = true</script>',
  );

  await expect(preview.locator('h1')).toHaveText('Live preview');
  const pwned = await page.evaluate(
    () => (window as unknown as { __tedditorPreviewPwned?: boolean }).__tedditorPreviewPwned,
  );
  expect(pwned).toBeUndefined();

  await page.locator('[data-source-action="preview"]').click();
  await expect(page.locator('.td-source-preview')).toBeHidden();
});

test('inserts a breakpoint block from the source toolbar', async ({ page }) => {
  await page.goto('/');
  await page.locator('.td-toolbar-row button[data-command="source"]').click();

  const source = page.locator('.td-source .cm-content');
  await source.click();
  await page.locator('[data-source-action="breakpoint"]').click();

  await expect(source).toContainText('@media (min-width: 768px)');
});

test('formats HTML from the source toolbar', async ({ page }) => {
  await page.goto('/');
  await page.locator('.td-toolbar-row button[data-command="source"]').click();

  const source = page.locator('.td-source .cm-content');
  await source.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('<p>One</p><p>Two</p><p>Three</p>');
  await page.locator('[data-source-action="format"]').click();

  await expect.poll(() => page.locator('.td-source .cm-line').count()).toBeGreaterThan(1);
});
