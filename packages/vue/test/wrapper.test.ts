import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { TedditorEditor } from '../src';

const mounted: Array<{ unmount(): void }> = [];

function mount(props: Record<string, unknown> = {}) {
  const root = document.createElement('div');
  document.body.append(root);

  const app = createApp({
    render: () => h(TedditorEditor, props),
  });
  app.mount(root);
  mounted.push(app);
  return { app, root, element: root.querySelector('tedditor-editor') as HTMLElement };
}

afterEach(() => {
  for (const app of mounted.splice(0)) app.unmount();
  document.body.replaceChildren();
});

describe('@tedditor/vue', () => {
  it('renders the custom element and mounts an editor', async () => {
    const { element } = mount({ defaultValue: '<p>Hello</p>', ariaLabel: 'Article body' });

    await vi.waitFor(() => expect(element.querySelector('.td-prosemirror')).not.toBeNull());
    expect(element.getAttribute('aria-label')).toBe('Article body');
    expect((element as HTMLElement & { value: string }).value).toBe('<p>Hello</p>');
  });

  it('emits update:modelValue and change from tedditor:change', async () => {
    const onUpdate = vi.fn();
    const onChange = vi.fn();
    const { element } = mount({
      modelValue: '<p>One</p>',
      'onUpdate:modelValue': onUpdate,
      onChange,
    });

    await vi.waitFor(() => expect(element.querySelector('.td-prosemirror')).not.toBeNull());
    element.dispatchEvent(
      new CustomEvent('tedditor:change', {
        detail: { html: '<p>Two</p>', json: {} },
        bubbles: true,
        composed: true,
      }),
    );

    expect(onUpdate).toHaveBeenCalledWith('<p>Two</p>');
    expect(onChange).toHaveBeenCalledWith('<p>Two</p>');
  });

  it('keeps the editor value in sync when modelValue changes', async () => {
    const { element } = mount({ modelValue: '<p>One</p>' });

    await vi.waitFor(() => expect(element.querySelector('.td-prosemirror')).not.toBeNull());
    expect(element.textContent).toContain('One');

    (element as HTMLElement & { value: string }).value = '<p>Two</p>';
    await nextTick();
    expect(element.textContent).toContain('Two');
  });

  it('applies readOnly, theme and toolbar props', async () => {
    const { element } = mount({
      theme: 'dark',
      toolbar: 'minimal',
      readOnly: true,
    });

    await vi.waitFor(() => expect(element.querySelector('.td-prosemirror')).not.toBeNull());
    expect(element.querySelector('.td-editor')?.getAttribute('data-theme')).toBe('dark');
    expect(element.hasAttribute('readonly')).toBe(true);
  });

  it('exposes the editor instance and cleans up on unmount', async () => {
    const app = createApp({
      render: () => h(TedditorEditor, { ref: 'editor', defaultValue: '<p>Hi</p>' }),
    });
    const root = document.createElement('div');
    document.body.append(root);
    app.mount(root);

    const instance =
      (app._instance?.refs.editor as { getEditor?: () => unknown } | undefined) ?? null;
    expect(instance?.getEditor?.()).not.toBeNull();

    app.unmount();
    expect(root.querySelector('tedditor-editor')).toBeNull();
  });

  it('renders on the server without touching the DOM', async () => {
    const html = await renderToString(
      h(TedditorEditor, {
        defaultValue: '<p>SSR</p>',
        toolbar: 'minimal',
        theme: 'dark',
        ariaLabel: 'Body',
      }),
    );

    expect(html).toContain('<tedditor-editor');
    expect(html).toContain('toolbar="minimal"');
    expect(html).toContain('theme="dark"');
    expect(html).toContain('aria-label="Body"');
    expect(html).toContain('value="&lt;p&gt;SSR&lt;/p&gt;"');
  });
});
