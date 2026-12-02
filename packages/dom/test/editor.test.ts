import { TextSelection } from 'prosemirror-state';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEditor, type TedditorEditor } from '../src';

let container: HTMLElement;

function mount(config: Partial<Parameters<typeof createEditor>[0]> = {}): TedditorEditor {
  return createEditor({
    target: container,
    content: '<p>Hello</p>',
    ...config,
  });
}

function selectAll(editor: TedditorEditor) {
  const { state } = editor.view;
  editor.view.dispatch(
    state.tr.setSelection(TextSelection.create(state.doc, 1, state.doc.content.size - 1)),
  );
}

beforeEach(() => {
  container = document.createElement('div');
  container.innerHTML = '<div id="editor"></div>';
  document.body.append(container);
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('createEditor', () => {
  it('mounts an editable surface and renders initial content', () => {
    const editor = mount();

    expect(container.querySelector('.td-editor')).not.toBeNull();
    expect(container.querySelector('.td-prosemirror')).not.toBeNull();
    expect(container.querySelector('p')?.textContent).toBe('Hello');
    expect(editor.getHTML()).toBe('<p>Hello</p>');

    editor.destroy();
  });

  it('resolves a selector target', () => {
    const editor = createEditor({ target: '#editor', content: '<p>Selector</p>' });

    expect(container.querySelector('p')?.textContent).toBe('Selector');

    editor.destroy();
  });

  it('replaces content with setHTML', () => {
    const editor = mount();

    editor.setHTML('<h2>Updated</h2><p>Body</p>');

    expect(editor.getHTML()).toBe('<h2>Updated</h2><p>Body</p>');
    expect(container.querySelector('h2')?.textContent).toBe('Updated');

    editor.destroy();
  });

  it('sanitizes unsafe content on setHTML', () => {
    const editor = mount();

    editor.setHTML('<p>Safe</p><script>alert(1)</script>');

    expect(editor.getHTML()).toBe('<p>Safe</p>');

    editor.destroy();
  });

  it('runs toolbar commands against the current selection', () => {
    const editor = mount();

    selectAll(editor);
    expect(editor.run('bold')).toBe(true);

    expect(editor.getHTML()).toBe('<p><strong>Hello</strong></p>');

    editor.destroy();
  });

  it('updates toolbar active state after commands', () => {
    const editor = mount();

    selectAll(editor);
    editor.run('italic');

    const italic = container.querySelector<HTMLButtonElement>(
      '.td-toolbar-row button[data-command="italic"]',
    );
    expect(italic?.getAttribute('aria-pressed')).toBe('true');

    editor.destroy();
  });

  it('keeps one tab stop and moves focus with arrow keys in the toolbar', () => {
    const editor = mount();

    const toolbar = container.querySelector<HTMLElement>('.td-toolbar');
    const buttons = [...container.querySelectorAll<HTMLButtonElement>('.td-toolbar-row button')];
    const first = buttons[0];
    const second = buttons[1];
    if (!toolbar || !first || !second) throw new Error('Toolbar buttons are missing.');

    expect(buttons.filter((button) => button.tabIndex === 0)).toHaveLength(1);

    first.focus();
    first.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
    );

    expect(document.activeElement).toBe(second);
    expect(first.tabIndex).toBe(-1);
    expect(second.tabIndex).toBe(0);

    second.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }),
    );

    expect(document.activeElement).toBe(first);

    editor.destroy();
  });

  it('shows a bubble menu for selections and applies marks from it', async () => {
    const editor = mount();

    selectAll(editor);
    editor.view.focus();

    const bubble = container.querySelector<HTMLElement>('.td-bubble-menu');
    if (!bubble) throw new Error('Bubble menu is missing.');

    await vi.waitFor(() => expect(bubble.hidden).toBe(false));

    bubble
      .querySelector<HTMLButtonElement>('button[data-bubble-command="bold"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(editor.getHTML()).toBe('<p><strong>Hello</strong></p>');
    await vi.waitFor(() =>
      expect(
        bubble.querySelector('button[data-bubble-command="bold"]')?.getAttribute('aria-pressed'),
      ).toBe('true'),
    );

    editor.destroy();
  });

  it('can hide the bubble menu with config', () => {
    const editor = mount({ bubbleMenu: false });

    expect(container.querySelector('.td-bubble-menu')).toBeNull();

    editor.destroy();
  });

  it('exposes can and isActive and respects read-only mode', () => {
    const editor = mount();

    expect(editor.isActive('bold')).toBe(false);
    expect(editor.can('bold')).toBe(true);
    expect(editor.getHTML()).toBe('<p>Hello</p>');

    selectAll(editor);
    expect(editor.run('bold')).toBe(true);
    expect(editor.isActive('bold')).toBe(true);

    editor.setReadOnly(true);
    expect(editor.can('italic')).toBe(false);
    expect(editor.run('italic')).toBe(false);
    expect(editor.getHTML()).toBe('<p><strong>Hello</strong></p>');

    editor.setReadOnly(false);
    expect(editor.can('italic')).toBe(true);

    editor.destroy();
  });

  it('emits change events with html and json', () => {
    const onChange = vi.fn();
    const editor = mount({ onChange });

    selectAll(editor);
    editor.run('bold');

    expect(onChange).toHaveBeenCalledTimes(1);
    const payload = onChange.mock.calls[0]?.[0];
    expect(payload.html).toBe('<p><strong>Hello</strong></p>');
    expect(payload.json).toMatchObject({ type: 'doc' });

    editor.destroy();
  });

  it('toggles read-only mode', () => {
    const editor = mount();

    editor.setReadOnly(true);
    expect(editor.view.editable).toBe(false);

    editor.setReadOnly(false);
    expect(editor.view.editable).toBe(true);

    editor.destroy();
  });

  it('hides table tools until the cursor is inside a table', () => {
    const editor = mount();

    const addRow = container.querySelector<HTMLButtonElement>(
      '.td-toolbar-row button[data-command="addRow"]',
    );
    expect(addRow?.hidden).toBe(true);

    editor.insertTable({ rows: 2, cols: 2 });

    expect(editor.getHTML()).toContain('<table>');
    expect(addRow?.hidden).toBe(false);

    editor.destroy();
  });

  it('sets block spacing through the public API', () => {
    const editor = mount();

    expect(editor.setSpacing('lg')).toBe(true);
    expect(editor.getSpacing()).toBe('lg');
    expect(editor.getHTML()).toBe('<p data-td-spacing="lg">Hello</p>');

    expect(editor.setSpacing(null)).toBe(true);
    expect(editor.getHTML()).toBe('<p>Hello</p>');

    editor.destroy();
  });

  it('hides the toolbar when disabled', () => {
    const editor = mount({ toolbar: false });

    expect(container.querySelector('.td-toolbar')).toBeNull();

    editor.destroy();
  });

  it('removes its DOM on destroy', () => {
    const editor = mount();

    editor.destroy();

    expect(container.querySelector('.td-editor')).toBeNull();
  });

  it('throws a helpful error for a missing target', () => {
    expect(() => createEditor({ target: '#missing' })).toThrow(/target "#missing" was not found/);
  });
});

describe('config validation', () => {
  it('rejects invalid themes, presets and toolbar items', () => {
    expect(() => mount({ theme: 'sepia' as never })).toThrow(/theme/);
    expect(() => mount({ toolbar: 'giant' as never })).toThrow(/unknown toolbar preset/);
    expect(() => mount({ toolbar: ['bold', 'nope' as never] })).toThrow(/unsupported toolbar item/);
  });

  it('rejects duplicate plugins and malformed commands', () => {
    const plugin = { name: 'duplicate' };

    expect(() => mount({ plugins: [plugin, plugin] })).toThrow(/registered more than once/);
    expect(() =>
      mount({
        plugins: [{ name: 'broken', commands: { oops: 'not a function' as never } }],
      }),
    ).toThrow(/invalid command entry/);
  });

  it('validates callbacks and boolean flags', () => {
    expect(() => mount({ readOnly: 'yes' as never })).toThrow(/must be a boolean/);
    expect(() => mount({ onChange: 'later' as never })).toThrow(/must be a function/);
  });
});

describe('typed events', () => {
  it('emits ready on the next microtask', async () => {
    const editor = mount();
    const ready = vi.fn();

    editor.on('ready', ready);
    await Promise.resolve();

    expect(ready).toHaveBeenCalledTimes(1);

    editor.destroy();
  });

  it('emits change and selection payloads', () => {
    const editor = mount();
    const change = vi.fn();
    const selection = vi.fn();

    editor.on('change', change);
    editor.on('selection', selection);

    editor.view.dispatch(editor.state.tr.insertText('!', 1));
    selectAll(editor);

    expect(change).toHaveBeenCalledWith({
      html: '<p>!Hello</p>',
      json: expect.any(Object),
    });
    expect(selection).toHaveBeenCalledWith({ from: 1, to: 7, empty: false });

    editor.destroy();
  });

  it('unsubscribes listeners', () => {
    const editor = mount();
    const change = vi.fn();
    const off = editor.on('change', change);

    editor.view.dispatch(editor.state.tr.insertText('a', 1));
    off();
    editor.view.dispatch(editor.state.tr.insertText('b', 1));

    expect(change).toHaveBeenCalledTimes(1);

    editor.destroy();
  });
});

describe('command chains and plugins', () => {
  it('dispatches a chain once all commands succeed', () => {
    const editor = mount();

    selectAll(editor);
    const changed = editor.chain().toggleBold().setAlignment('center').run();

    expect(changed).toBe(true);
    expect(editor.getHTML()).toBe('<p data-td-align="center"><strong>Hello</strong></p>');

    editor.destroy();
  });

  it('discards a chain when a command fails', () => {
    const editor = mount();

    selectAll(editor);
    const changed = editor.chain().toggleBold().setLink({ href: 'javascript:alert(1)' }).run();

    expect(changed).toBe(false);
    expect(editor.getHTML()).toBe('<p>Hello</p>');

    editor.destroy();
  });

  it('runs commands and appends toolbar items from plugins', () => {
    const editor = mount({
      toolbar: ['bold'],
      plugins: [
        {
          name: 'insert-bang',
          toolbar: ['italic'],
          commands: {
            insertBang: (state, dispatch) => {
              dispatch?.(state.tr.insertText('!', 1));
              return true;
            },
          },
        },
      ],
    });

    expect(editor.pluginCommands).toEqual(['insert-bang']);
    expect(editor.runCommand('insertBang')).toBe(true);
    expect(editor.runCommand('missing')).toBe(false);
    expect(editor.getHTML()).toBe('<p>!Hello</p>');

    const buttons = [...container.querySelectorAll('.td-toolbar button[data-command]')].map(
      (button) => button.getAttribute('data-command'),
    );
    expect(buttons).toEqual(['bold', 'italic']);

    editor.destroy();
  });
});
