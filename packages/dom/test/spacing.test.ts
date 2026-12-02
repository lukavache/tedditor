import { describe, expect, it } from 'vitest';
import { createEditor } from '../src';

function mount(
  html = '<p>Intro</p>',
  options: Parameters<typeof createEditor>[0] extends infer T ? Partial<T> : never = {},
) {
  const container = document.createElement('div');
  document.body.append(container);

  return createEditor({ target: container, content: html, ...options });
}

function spacingStyle(editor: ReturnType<typeof mount>): HTMLStyleElement {
  const style = editor.root.querySelector<HTMLStyleElement>('style[data-td-spacing]');
  if (!style) throw new Error('missing spacing stylesheet');
  return style;
}

describe('box spacing', () => {
  it('sets margin and padding through the public API', () => {
    const editor = mount();

    expect(editor.setBoxSpacing('margin', '8px 0')).toBe(true);
    expect(editor.setBoxSpacing('padding', '4px 12px')).toBe(true);

    expect(editor.getBoxSpacing()).toEqual({
      margin: '8px 0 8px 0',
      padding: '4px 12px 4px 12px',
    });
    expect(editor.getHTML()).toContain('data-td-margin="8px 0 8px 0"');
    expect(editor.getHTML()).toContain('data-td-padding="4px 12px 4px 12px"');

    editor.destroy();
  });

  it('generates scoped rules for the values in the document', () => {
    const editor = mount('<p data-td-margin="8px 0" data-td-padding="4px">Body</p>');
    const style = spacingStyle(editor);
    const css = style.textContent ?? '';

    expect(css).toContain('[data-td-instance="');
    expect(css).toContain('[data-td-margin="8px 0 8px 0"]');
    expect(css).toContain('margin-block-start: 8px');
    expect(css).toContain('margin-inline-end: 0');
    expect(css).toContain('margin-block-end: 8px');
    expect(css).toContain('margin-inline-start: 0');
    expect(css).toContain('padding-inline-end: 4px');

    editor.destroy();
  });

  it('generates scoped rules for custom text and highlight colors', () => {
    const editor = mount(
      '<p><span data-td-color="#FF5500"><span data-td-highlight="#00ff00">Hi</span></span></p>',
    );
    const css = spacingStyle(editor).textContent ?? '';

    expect(css).toContain('[data-td-color="#ff5500"] { color: #ff5500; }');
    expect(css).toContain('[data-td-highlight="#00ff00"] { background-color: #00ff00; }');

    editor.destroy();
  });

  it('updates the stylesheet when spacing changes', () => {
    const editor = mount();
    const style = spacingStyle(editor);
    expect(style.textContent).not.toContain('12px');

    editor.setBoxSpacing('margin', '12px');

    expect(style.textContent).toContain('margin-block-start: 12px');
    expect(style.textContent).not.toContain('8px');

    editor.destroy();
  });

  it('applies a CSP nonce to the generated stylesheet', () => {
    const editor = mount('<p>Intro</p>', { cspNonce: 'nonce-123' });

    expect(spacingStyle(editor).nonce).toBe('nonce-123');

    editor.destroy();
  });

  it('removes the stylesheet on destroy', () => {
    const editor = mount();
    const style = spacingStyle(editor);

    editor.destroy();

    expect(style.isConnected).toBe(false);
  });

  it('edits margin and padding from the toolbar popover', () => {
    const editor = mount();
    const button = editor.root.querySelector<HTMLButtonElement>('[data-command="spacing"]');
    button?.click();

    const panel = editor.root.querySelector<HTMLElement>('.td-spacing-panel');
    expect(panel?.hidden).toBe(false);

    const top = panel?.querySelector<HTMLInputElement>(
      '[data-kind="margin"][data-side="blockStart"]',
    );
    if (!top) throw new Error('missing margin input');

    top.value = '12px';
    top.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getHTML()).toContain('data-td-margin="12px 0 0 0"');

    const padding = panel?.querySelector<HTMLInputElement>(
      '[data-kind="padding"][data-side="inlineEnd"]',
    );
    if (!padding) throw new Error('missing padding input');

    padding.value = '8px';
    padding.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getHTML()).toContain('data-td-padding="0 8px 0 0"');

    padding.value = '8vh';
    padding.dispatchEvent(new Event('change', { bubbles: true }));
    expect(padding.getAttribute('aria-invalid')).toBe('true');
    expect(editor.getHTML()).toContain('data-td-padding="0 8px 0 0"');

    panel?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(panel?.hidden).toBe(true);

    editor.destroy();
  });

  it('links all sides and applies presets', () => {
    const editor = mount();
    editor.root.querySelector<HTMLButtonElement>('[data-command="spacing"]')?.click();

    const panel = editor.root.querySelector<HTMLElement>('.td-spacing-panel');
    panel?.querySelector<HTMLButtonElement>('.td-spacing-panel__link')?.click();

    const top = panel?.querySelector<HTMLInputElement>(
      '[data-kind="margin"][data-side="blockStart"]',
    );
    if (!top) throw new Error('missing margin input');

    top.value = '10px';
    top.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getHTML()).toContain('data-td-margin="10px 10px 10px 10px"');

    const preset = panel?.querySelector<HTMLSelectElement>(
      '.td-spacing-panel__preset[data-kind="padding"]',
    );
    if (!preset) throw new Error('missing padding preset');

    preset.value = '16px';
    preset.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getHTML()).toContain('data-td-padding="16px 16px 16px 16px"');

    editor.destroy();
  });

  it('uses logical properties only so RTL mirrors automatically', () => {
    const editor = mount('<p data-td-margin="8px 4px 2px 1px" data-td-padding="3px">Body</p>');
    const css = spacingStyle(editor).textContent ?? '';

    expect(css).toContain('margin-inline-start');
    expect(css).toContain('margin-inline-end');
    expect(css).not.toContain('margin-left');
    expect(css).not.toContain('margin-right');
    expect(css).not.toContain('padding-left');
    expect(css).not.toContain('padding-right');

    editor.destroy();
  });

  it('emits container queries and a media fallback for breakpoint overrides', () => {
    const editor = mount('<p data-td-margin="4px" data-td-margin-md="12px">Body</p>');
    const css = spacingStyle(editor).textContent ?? '';

    expect(css).toContain('[data-td-margin-md="12px 12px 12px 12px"]');
    expect(css).toContain('@container td-content (min-width: 768px)');
    expect(css).toContain('@supports not (container-type: inline-size)');
    expect(css).toContain('@media (min-width: 768px)');

    editor.destroy();
  });

  it('honours custom breakpoint thresholds', () => {
    const editor = mount('<p data-td-margin-sm="4px">Body</p>', { breakpoints: { sm: 480 } });
    const css = spacingStyle(editor).textContent ?? '';

    expect(css).toContain('@container td-content (min-width: 480px)');

    editor.destroy();
  });

  it('emits width rules for tokens and custom lengths', () => {
    const editor = mount('<p data-td-width="narrow">A</p><p data-td-width="40rem">B</p>');
    const css = spacingStyle(editor).textContent ?? '';

    expect(css).toContain('[data-td-width="narrow"] { width: 100%; max-width: 48rem;');
    expect(css).toContain('[data-td-width="40rem"] { width: 100%; max-width: 40rem;');
    expect(css).toContain('margin-inline: auto');

    editor.destroy();
  });

  it('emits width rules after spacing and breakpoint rules so centering wins', () => {
    const editor = mount(
      '<p data-td-margin="4px" data-td-margin-md="8px" data-td-width="narrow">A</p>',
    );
    const css = spacingStyle(editor).textContent ?? '';

    expect(css.indexOf('[data-td-width="narrow"]')).toBeGreaterThan(
      css.indexOf('[data-td-margin-md="8px 8px 8px 8px"]'),
    );

    editor.destroy();
  });

  it('updates breakpoint rules after a command', () => {
    const editor = mount();
    const style = spacingStyle(editor);

    expect(editor.setBoxSpacing('margin', '16px', 'lg')).toBe(true);
    expect(style.textContent).toContain('[data-td-margin-lg="16px 16px 16px 16px"]');
    expect(style.textContent).toContain('@container td-content (min-width: 1024px)');

    editor.destroy();
  });

  it('edits breakpoint spacing and width from the popover', () => {
    const editor = mount();
    editor.root.querySelector<HTMLButtonElement>('[data-command="spacing"]')?.click();

    const panel = editor.root.querySelector<HTMLElement>('.td-spacing-panel');
    const breakpoint = panel?.querySelector<HTMLSelectElement>('[data-breakpoint]');
    if (!breakpoint) throw new Error('missing breakpoint select');

    breakpoint.value = 'md';
    breakpoint.dispatchEvent(new Event('change', { bubbles: true }));

    const top = panel?.querySelector<HTMLInputElement>(
      '[data-kind="margin"][data-side="blockStart"]',
    );
    if (!top) throw new Error('missing margin input');

    top.value = '20px';
    top.dispatchEvent(new Event('change', { bubbles: true }));

    expect(editor.getHTML()).toContain('data-td-margin-md="20px 0 0 0"');
    expect(spacingStyle(editor).textContent).toContain('[data-td-margin-md="20px 0 0 0"]');

    const width = panel?.querySelector<HTMLSelectElement>('[data-width]');
    if (!width) throw new Error('missing width select');

    width.value = 'narrow';
    width.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getHTML()).toContain('data-td-width="narrow"');

    editor.destroy();
  });

  it('resets margin and padding from the popover', () => {
    const editor = mount();
    editor.root.querySelector<HTMLButtonElement>('[data-command="spacing"]')?.click();

    const panel = editor.root.querySelector<HTMLElement>('.td-spacing-panel');
    const top = panel?.querySelector<HTMLInputElement>(
      '[data-kind="margin"][data-side="blockStart"]',
    );
    if (!top) throw new Error('missing margin input');

    top.value = '12px';
    top.dispatchEvent(new Event('change', { bubbles: true }));
    expect(editor.getHTML()).toContain('data-td-margin');

    panel?.querySelector<HTMLButtonElement>('.td-spacing-panel__footer button')?.click();

    expect(editor.getHTML()).not.toContain('data-td-margin');
    expect(editor.getHTML()).not.toContain('data-td-padding');

    editor.destroy();
  });
});
