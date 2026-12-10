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

test('dialog and toolbar states stay accessible', async ({ page }) => {
  await page.goto('/');
  await page.locator('.td-prosemirror td').first().click();
  await page.locator('.td-toolbar-row button[data-command="link"]').click();
  await expect(page.locator('.td-link-dialog')).toBeVisible();
  await expect(page.locator('.td-table-toolbar')).toBeVisible();

  const results = await new AxeBuilder({ page }).include('.td-editor').withTags(TAGS).analyze();

  expect(results.violations).toEqual([]);
});

test('toolbar pictograms retain distinct accessible names and keyboard activation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  const toolbar = page.getByRole('toolbar').filter({ has: page.locator('.td-toolbar-row') });
  const paths = [];
  for (const name of ['Bullet list', 'Ordered list', 'Task list', 'Insert image', 'Insert table']) {
    const button = toolbar.getByRole('button', { name, exact: true });
    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute('title', name);
    const icon = button.locator('svg[aria-hidden="true"][focusable="false"]');
    await expect(icon).toBeVisible();
    paths.push(await icon.locator('path').getAttribute('d'));
  }
  expect(new Set(paths).size).toBe(paths.length);

  const link = toolbar.getByRole('button', { name: 'Insert or edit link', exact: true });
  await link.focus();
  await link.press('Enter');
  await expect(page.locator('.td-link-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(link).toBeFocused();
});
