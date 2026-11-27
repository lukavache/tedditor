import { existsSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const bundle = 'packages/edit2/dist/edit2.global.js';

test('loads the IIFE bundle and registers the custom element', async ({ page }) => {
  test.skip(!existsSync(bundle), 'run `pnpm build` to generate the CDN bundle');

  await page.goto('/cdn-test.html');
  await page.addScriptTag({ path: bundle });

  const result = await page.evaluate(() => {
    const element = document.createElement('edit2-editor');
    element.setAttribute('toolbar', 'minimal');
    element.innerHTML = '<p>From a script tag</p>';
    document.body.append(element);

    return {
      global: typeof (window as unknown as { Edit2?: unknown }).Edit2,
      defined: Boolean(customElements.get('edit2-editor')),
      text: element.querySelector('.e2-prosemirror')?.textContent ?? '',
      value: (element as HTMLElement & { value?: string }).value ?? '',
    };
  });

  expect(result.global).toBe('object');
  expect(result.defined).toBe(true);
  expect(result.text).toContain('From a script tag');
  expect(result.value).toBe('<p>From a script tag</p>');
});
