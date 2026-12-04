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
