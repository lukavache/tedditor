import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test('editor shell has no detectable WCAG A/AA violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.td-editor')).toBeVisible();

  const results = await new AxeBuilder({ page }).include('.td-editor').withTags(TAGS).analyze();

  expect(results.violations).toEqual([]);
});

test('comparison page has no detectable WCAG A/AA violations', async ({ page }) => {
  await page.goto('/compare.html');
  await expect(page.locator('.compare-table')).toBeVisible();

  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();

  expect(results.violations).toEqual([]);
});

test('playground HTML stays readable without announcing every edit', async ({ page }) => {
  await page.goto('/');
  const output = page.locator('#output');
  await expect(output).toBeVisible();
  expect(await output.evaluate((node) => node.closest('[aria-live]:not([aria-live="off"])'))).toBe(
    null,
  );

  await page.locator('.td-prosemirror').press('End');
  await page.keyboard.insertText('Quiet HTML output');
  await expect(output).toContainText('Quiet HTML output');
});

test('formatting toolbar announces changes when focus returns to the editor', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const editor = page.locator('.td-prosemirror');
  const toolbar = page.locator('.td-toolbar-row');
  const status = page.locator('.td-editor').getByRole('status');
  await editor.getByRole('heading', { name: 'Tedditor', exact: true }).click();

  for (const [command, message] of [
    ['bold', 'Bold on'],
    ['bold', 'Bold off'],
    ['italic', 'Italic on'],
    ['underline', 'Underline on'],
    ['h3', 'Heading 3 applied'],
  ]) {
    await test.step(message, async () => {
      // Allow any toolbar layout queued by the previous edit to finish before focusing a button.
      await toolbar.evaluate(
        () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
      );
      const button = toolbar.locator(`button[data-command="${command}"]`);
      await button.focus();
      await page.keyboard.press('Enter');
      await expect(status).toHaveText(message);
      await expect(editor).toBeFocused();
    });
  }
});

test('dialog and toolbar states stay accessible', async ({ page }) => {
  await page.goto('/');
  await page.locator('.td-prosemirror td').first().click();
  await page.locator('.td-toolbar-row button[data-command="link"]').click();
  await expect(page.locator('.td-link-dialog')).toBeVisible();
  await expect(page.locator('.td-table-toolbar')).toBeVisible();

  const results = await new AxeBuilder({ page }).include('.td-editor').withTags(TAGS).analyze();

  expect(results.violations).toEqual([]);
});

test('undo and redo shortcuts announce completed history actions', async ({ page }) => {
  await page.goto('/');
  const editor = page.locator('.td-prosemirror');
  const status = page.locator('.td-editor').getByRole('status');
  const heading = editor.getByRole('heading', { name: 'Tedditor', exact: true });
  await heading.click();

  await page.keyboard.press('ControlOrMeta+z');
  await expect(status).toBeEmpty();
  await page.keyboard.insertText('History check');
  await expect(editor).toContainText('History check');

  for (const redo of ['ControlOrMeta+Shift+z', 'ControlOrMeta+y']) {
    await page.keyboard.press('ControlOrMeta+z');
    await expect(status).toHaveText('Change undone');
    await expect(editor).not.toContainText('History check');
    await page.keyboard.press(redo);
    await expect(status).toHaveText('Change redone');
    await expect(editor).toContainText('History check');
  }
  await expect(editor).toBeFocused();
});

test('list tools announce changes and expose list items and named task checkboxes', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const editor = page.locator('.td-prosemirror');
  const toolbar = page.locator('.td-toolbar-row');
  const status = page.locator('.td-editor').getByRole('status');
  const listText = 'An open-source, framework-agnostic';
  const paragraph = editor.locator('p').filter({ hasText: listText });

  for (const name of ['Bullet list', 'Ordered list', 'Task list']) {
    await paragraph.click();
    const button = toolbar.getByRole('button', { name, exact: true });
    await button.click();
    await expect(status).toHaveText(`${name} applied`);
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    const list = editor.getByRole('list').filter({ hasText: listText });
    await expect(list.getByRole('listitem').filter({ hasText: listText })).toBeVisible();
    await button.click();
    await expect(status).toHaveText(`${name} removed`);
    await expect(button).toHaveAttribute('aria-pressed', 'false');
  }

  const task = editor.getByRole('checkbox', { name: 'Link dialog', exact: true });
  await expect(task).toBeChecked();
  await task.press('Space');
  await expect(task).not.toBeChecked();
  await expect(status).toHaveText('Task unchecked');
  await task.press('Space');
  await expect(task).toBeChecked();
  await expect(status).toHaveText('Task checked');
});

test('toolbar pictograms retain distinct accessible names and keyboard activation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const toolbar = page.getByRole('toolbar').filter({ has: page.locator('.td-toolbar-row') });
  const paths = [];
  for (const name of [
    'Undo',
    'Redo',
    'Bullet list',
    'Ordered list',
    'Task list',
    'Blockquote',
    'Insert image',
    'Insert table',
  ]) {
    const button = toolbar.getByRole('button', { name, exact: true });
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('title', name);
    const icon = button.locator('svg[aria-hidden="true"][focusable="false"]');
    await expect(icon).toBeVisible();
    paths.push(await icon.locator('path').getAttribute('d'));
  }
  expect(new Set(paths).size).toBe(paths.length);

  const alignment = toolbar.getByRole('combobox', { name: 'Alignment', exact: true });
  const textColor = toolbar.getByRole('combobox', { name: 'Text color', exact: true });
  await alignment.focus();
  await page.keyboard.press('ArrowRight');
  await expect(textColor).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(alignment).toBeFocused();
  expect(
    await alignment.evaluate((select) =>
      select.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
      ),
    ),
  ).toBe(true);

  const link = toolbar.getByRole('button', { name: 'Insert or edit link', exact: true });
  await link.focus();
  await link.press('Enter');
  await expect(page.locator('.td-link-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(link).toBeFocused();
});
