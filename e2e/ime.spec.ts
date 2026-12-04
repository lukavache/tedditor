import { expect, test } from '@playwright/test';

/**
 * IME and composition coverage.
 *
 * Chromium can drive the real Input Method Editor path through CDP. Firefox and WebKit use
 * `insertText`, which still exercises composition-style text insertion, CJK code points, emoji
 * sequences and combining marks.
 */
test('commits composed Japanese text', async ({ page, browserName }) => {
  await page.goto('/');

  const editor = page.locator('.td-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');

  if (browserName === 'chromium') {
    const session = await page.context().newCDPSession(page);
    await session.send('Input.imeSetComposition', {
      text: 'にほんご',
      selectionStart: 4,
      selectionEnd: 4,
    });
    await session.send('Input.insertText', { text: '日本語' });
  } else {
    await page.keyboard.insertText('日本語');
  }

  await expect(page.locator('.td-prosemirror')).toContainText('日本語');
  await expect(page.locator('#output')).toContainText('日本語');
});

test('keeps combining characters, flags and emoji sequences intact', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.td-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.insertText('e\u0301 🇬🇪 👩🏽‍💻 中文');

  const text = await editor.textContent();
  expect(text).toContain('e\u0301');
  expect(text).toContain('🇬🇪');
  expect(text).toContain('👩🏽‍💻');
  expect(text).toContain('中文');
});

test('undoes a composition commit as one history step', async ({ page }) => {
  await page.goto('/');

  const editor = page.locator('.td-prosemirror');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');

  if (page.context().browser()?.browserType().name() === 'chromium') {
    const session = await page.context().newCDPSession(page);
    await session.send('Input.imeSetComposition', {
      text: 'かんじ',
      selectionStart: 3,
      selectionEnd: 3,
    });
    await session.send('Input.insertText', { text: '漢字' });
  } else {
    await page.keyboard.insertText('漢字');
  }

  await expect(page.locator('.td-prosemirror')).toContainText('漢字');

  await page.keyboard.press('ControlOrMeta+Z');
  await expect(page.locator('.td-prosemirror')).not.toContainText('漢字');
});
