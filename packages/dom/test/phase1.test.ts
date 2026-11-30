import { TextSelection } from 'prosemirror-state';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEditor, type TadditorConfig, type TadditorEditor } from '../src';

let container: HTMLElement;

function mount(config: Partial<TadditorConfig> = {}): TadditorEditor {
  return createEditor({
    target: container,
    content: '<p>Hello</p>',
    ...config,
  });
}

function selectAll(editor: TadditorEditor): void {
  const { state } = editor.view;
  editor.view.dispatch(
    state.tr.setSelection(TextSelection.create(state.doc, 1, state.doc.content.size - 1)),
  );
}

function submitLinkDialog(href: string, extra: { title?: string; target?: boolean } = {}): void {
  const dialog = document.querySelector<HTMLElement>('.td-link-dialog');
  if (!dialog) throw new Error('Link dialog is not open.');

  const form = dialog.querySelector('form') as HTMLFormElement;
  const hrefInput = form.elements.namedItem('href') as HTMLInputElement;
  const titleInput = form.elements.namedItem('title') as HTMLInputElement;
  const targetInput = form.elements.namedItem('target') as HTMLInputElement;

  hrefInput.value = href;
  titleInput.value = extra.title ?? '';
  targetInput.checked = extra.target ?? false;
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('phase 1 editor API', () => {
  it('sets alignment through the public API', () => {
    const editor = mount();

    expect(editor.setAlignment('center')).toBe(true);
    expect(editor.getAlignment()).toBe('center');
    expect(editor.getHTML()).toBe('<p data-td-align="center">Hello</p>');

    expect(editor.setAlignment(null)).toBe(true);
    expect(editor.getHTML()).toBe('<p>Hello</p>');

    editor.destroy();
  });

  it('sets text color and highlight through the public API', () => {
    const editor = mount();
    selectAll(editor);

    expect(editor.setColor('red')).toBe(true);
    expect(editor.getColor()).toBe('red');

    expect(editor.setHighlight('yellow')).toBe(true);
    expect(editor.getHighlight()).toBe('yellow');
    expect(editor.getHTML()).toBe(
      '<p><span data-td-color="red"><span data-td-highlight="yellow">Hello</span></span></p>',
    );

    editor.destroy();
  });

  it('toggles task lists and renders a checkbox', () => {
    const editor = mount();

    expect(editor.toggleTaskList()).toBe(true);
    expect(editor.getHTML()).toBe(
      '<ul data-td-task-list="true"><li data-td-checked="false"><p>Hello</p></li></ul>',
    );

    const checkbox = container.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(checkbox).not.toBeNull();

    checkbox?.click();

    expect(editor.getHTML()).toContain('<li data-td-checked="true">');
    expect(container.querySelector('.td-task-item')?.getAttribute('data-checked')).toBe('true');

    editor.destroy();
  });

  it('clears formatting', () => {
    const editor = mount({ content: '<h2><strong>Hello</strong></h2>' });
    selectAll(editor);

    expect(editor.clearFormatting()).toBe(true);
    expect(editor.getHTML()).toBe('<p>Hello</p>');

    editor.destroy();
  });

  it('updates toolbar alignment and color selects', () => {
    const editor = mount({ toolbar: ['align', 'color'] });
    const [align, color] = Array.from(container.querySelectorAll<HTMLSelectElement>('.td-select'));

    editor.setAlignment('right');
    expect(align?.value).toBe('right');

    selectAll(editor);
    editor.setColor('blue');
    expect(color?.value).toBe('blue');

    editor.setColor('#FF5500');
    expect(editor.getColor()).toBe('#ff5500');
    expect(color?.value).toBe('#ff5500');

    const colorInput = container.querySelector<HTMLInputElement>(
      '.td-color-input[data-color-input="color"]',
    );
    expect(colorInput?.value).toBe('#ff5500');

    if (colorInput) {
      colorInput.value = '#00ff00';
      colorInput.dispatchEvent(new Event('input'));
    }

    expect(editor.getColor()).toBe('#00ff00');

    editor.destroy();
  });

  it('reports selection changes', () => {
    const onSelection = vi.fn();
    const editor = mount({ onSelection });

    selectAll(editor);

    expect(onSelection).toHaveBeenCalled();
    expect(onSelection.mock.calls.at(-1)?.[0]).toMatchObject({ from: 1, empty: false });

    editor.destroy();
  });

  it('reports focus and blur', () => {
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const editor = mount({ onFocus, onBlur });

    editor.view.dom.dispatchEvent(new FocusEvent('focus'));
    editor.view.dom.dispatchEvent(new FocusEvent('blur'));

    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);

    editor.destroy();
  });
});

describe('link dialog', () => {
  it('opens from the toolbar and applies a link', () => {
    const editor = mount();
    selectAll(editor);

    editor.run('link');

    expect(document.querySelector('.td-link-dialog')).not.toBeNull();

    submitLinkDialog('https://example.com', { title: 'Example', target: true });

    expect(document.querySelector('.td-link-dialog')).toBeNull();
    expect(editor.getHTML()).toBe(
      '<p><a href="https://example.com" title="Example" target="_blank" rel="noopener noreferrer">Hello</a></p>',
    );

    editor.destroy();
  });

  it('rejects an unsafe URL and keeps the dialog open', () => {
    const editor = mount();
    selectAll(editor);
    editor.openLinkDialog();

    submitLinkDialog('javascript:alert(1)');

    const error = document.querySelector<HTMLElement>('.td-link-dialog__error');
    expect(error?.hidden).toBe(false);
    expect(error?.textContent).toContain('valid');
    expect(editor.getHTML()).toBe('<p>Hello</p>');

    editor.destroy();
  });

  it('removes an existing link', () => {
    const editor = mount({
      content: '<p><a href="https://example.com">Hello</a></p>',
    });
    selectAll(editor);
    editor.openLinkDialog();

    const remove = document.querySelector<HTMLButtonElement>('[data-action="remove"]');
    expect(remove?.hidden).toBe(false);
    remove?.click();

    expect(editor.getHTML()).toBe('<p>Hello</p>');
    expect(document.querySelector('.td-link-dialog')).toBeNull();

    editor.destroy();
  });

  it('hides the browse action without a file manager', () => {
    const editor = mount();
    selectAll(editor);
    editor.openLinkDialog();

    const browse = document.querySelector<HTMLButtonElement>('[data-action="browse"]');
    expect(browse?.hidden).toBe(true);

    editor.destroy();
  });

  it('picks a link target from the media browser', async () => {
    const editor = mount({
      fileManager: {
        list: async () => [
          {
            id: 'report',
            name: 'report.pdf',
            url: 'https://cdn.example.test/report.pdf',
            mime: 'application/pdf',
          },
        ],
      },
    });
    selectAll(editor);
    editor.openLinkDialog();

    const browse = document.querySelector<HTMLButtonElement>('[data-action="browse"]');
    if (!browse) throw new Error('Browse button is missing.');
    expect(browse.hidden).toBe(false);
    browse.click();

    await vi.waitFor(() => expect(document.querySelectorAll('.td-browse__card')).toHaveLength(1));
    document.querySelector<HTMLButtonElement>('.td-browse__card')?.click();
    document
      .querySelector<HTMLButtonElement>('.td-browse [data-action="confirm"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    await vi.waitFor(() => {
      const href = document.querySelector<HTMLInputElement>('.td-link-dialog input[name="href"]');
      expect(href?.value).toBe('https://cdn.example.test/report.pdf');
    });

    submitLinkDialog('https://cdn.example.test/report.pdf');

    expect(editor.getHTML()).toBe('<p><a href="https://cdn.example.test/report.pdf">Hello</a></p>');
    expect(document.querySelector('.td-link-dialog')).toBeNull();

    editor.destroy();
  });
});
