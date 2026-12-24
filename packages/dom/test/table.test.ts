import { TextSelection } from 'prosemirror-state';
import { describe, expect, it } from 'vitest';
import { createEditor, type TedditorEditor } from '../src';

function mount(html = '<p>Intro</p>'): TedditorEditor {
  const container = document.createElement('div');
  container.innerHTML = '<div id="editor"></div>';
  document.body.append(container);

  return createEditor({ target: container, content: html });
}

function tableButton(editor: TedditorEditor): HTMLButtonElement {
  const button = editor.root.querySelector<HTMLButtonElement>(
    '.td-toolbar-row button[data-command="table"]',
  );

  if (!button) throw new Error('missing table button');
  return button;
}

describe('table picker', () => {
  it('opens the grid picker and inserts the chosen size', () => {
    const editor = mount();
    tableButton(editor).click();

    const picker = editor.root.querySelector<HTMLElement>('.td-table-picker');
    expect(picker?.hidden).toBe(false);

    const cell = picker?.querySelector<HTMLButtonElement>(
      '.td-table-picker__cell[data-row="3"][data-column="4"]',
    );
    cell?.click();

    expect(picker?.hidden).toBe(true);
    expect(editor.getHTML().match(/<tr>/g)).toHaveLength(3);
    expect(editor.getHTML().match(/<th>/g)).toHaveLength(4);

    editor.destroy();
  });

  it('closes on outside pointer down', () => {
    const editor = mount();
    tableButton(editor).click();

    const picker = editor.root.querySelector<HTMLElement>('.td-table-picker');
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));

    expect(picker?.hidden).toBe(true);

    editor.destroy();
  });

  it('supports arrow-key navigation and Escape', () => {
    const editor = mount();
    tableButton(editor).click();

    const picker = editor.root.querySelector<HTMLElement>('.td-table-picker');
    const first = picker?.querySelector<HTMLButtonElement>('.td-table-picker__cell');
    first?.focus();

    first?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(document.activeElement?.dataset.column).toBe('2');

    picker?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(picker?.hidden).toBe(true);

    editor.destroy();
  });

  it('offers a CSV import action', () => {
    const editor = mount();
    tableButton(editor).click();

    const picker = editor.root.querySelector<HTMLElement>('.td-table-picker');
    expect(picker?.querySelector('.td-table-picker__import')).not.toBeNull();

    editor.destroy();
  });
});

describe('table toolbar', () => {
  it('shows floating table actions while the cursor is inside a table', () => {
    const editor = mount();
    const toolbar = editor.root.querySelector<HTMLElement>('.td-table-toolbar');
    expect(toolbar?.hidden).toBe(true);

    editor.insertTable({ rows: 2, cols: 2 });
    expect(toolbar?.hidden).toBe(false);

    editor.view.dispatch(
      editor.view.state.tr.setSelection(
        TextSelection.create(editor.view.state.doc, editor.view.state.doc.content.size - 1),
      ),
    );
    expect(toolbar?.hidden).toBe(true);

    editor.destroy();
  });

  it('adds a row from the floating toolbar', () => {
    const editor = mount();
    editor.insertTable({ rows: 2, cols: 2 });

    const button = editor.root.querySelector<HTMLButtonElement>(
      '.td-table-toolbar [data-table-command="addRowAfter"]',
    );
    button?.click();

    expect(editor.getHTML().match(/<tr>/g)).toHaveLength(3);

    editor.destroy();
  });

  it('applies cell alignment, background and border from the floating toolbar', () => {
    const editor = mount();
    editor.insertTable({ rows: 2, cols: 2 });

    editor.root
      .querySelector<HTMLButtonElement>('.td-table-toolbar [data-cell-align="center"]')
      ?.click();
    expect(editor.getHTML()).toContain('data-td-cell-align="center"');

    const background = editor.root.querySelector<HTMLSelectElement>(
      '.td-table-toolbar [data-cell-bg]',
    );
    expect(background?.value).toBe('');
    if (background) {
      background.value = 'blue';
      background.dispatchEvent(new Event('change', { bubbles: true }));
    }
    expect(editor.getHTML()).toContain('data-td-cell-bg="blue"');

    const border = editor.root.querySelector<HTMLSelectElement>(
      '.td-table-toolbar [data-cell-border]',
    );
    expect(border?.value).toBe('');
    if (border) {
      border.value = 'strong';
      border.dispatchEvent(new Event('change', { bubbles: true }));
    }
    expect(editor.getHTML()).toContain('data-td-cell-border="strong"');

    editor.destroy();
  });

  it('edits a table caption from the floating toolbar', () => {
    const editor = mount();
    editor.insertTable({ rows: 2, cols: 2 });

    editor.root
      .querySelector<HTMLButtonElement>('.td-table-toolbar [data-table-command="caption"]')
      ?.click();

    const dialog = editor.root.querySelector<HTMLElement>('.td-table-caption-dialog');
    expect(dialog).not.toBeNull();

    const input = dialog?.querySelector<HTMLInputElement>('input[name="caption"]');
    if (input) input.value = 'Quarterly revenue';
    dialog?.querySelector<HTMLFormElement>('form')?.requestSubmit();

    expect(editor.getHTML()).toContain('<caption>Quarterly revenue</caption>');
    expect(editor.getTableCaption()).toBe('Quarterly revenue');
    expect(editor.root.querySelector('.td-table-caption-dialog')).toBeNull();

    editor.destroy();
  });

  it('removes a table caption', () => {
    const editor = mount();
    editor.insertTable({ rows: 2, cols: 2 });
    editor.setTableCaption('Temporary');

    editor.root
      .querySelector<HTMLButtonElement>('.td-table-toolbar [data-table-command="caption"]')
      ?.click();
    editor.root
      .querySelector<HTMLButtonElement>('.td-table-caption-dialog [data-action="remove"]')
      ?.click();

    expect(editor.getHTML()).not.toContain('<caption>');
    expect(editor.getTableCaption()).toBeNull();

    editor.destroy();
  });

  it('can be disabled through config', () => {
    const container = document.createElement('div');
    document.body.append(container);
    const editor = createEditor({
      target: container,
      content: '<p>Intro</p>',
      tableToolbar: false,
    });

    editor.insertTable({ rows: 2, cols: 2 });
    expect(editor.root.querySelector('.td-table-toolbar')).toBeNull();

    editor.destroy();
  });
});

describe('table context menu', () => {
  it('opens on right-click and runs a command', () => {
    const editor = mount();
    editor.insertTable({ rows: 2, cols: 2 });

    const cell = editor.root.querySelector<HTMLElement>('.td-prosemirror td');
    cell?.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 12, clientY: 12 }),
    );

    const menu = editor.root.querySelector<HTMLElement>('.td-table-context-menu');
    expect(menu?.hidden).toBe(false);

    menu?.querySelector<HTMLButtonElement>('[data-table-command="addRowAfter"]')?.click();

    expect(editor.getHTML().match(/<tr>/g)).toHaveLength(3);
    expect(menu?.hidden).toBe(true);

    editor.destroy();
  });

  it('closes on Escape', () => {
    const editor = mount();
    editor.insertTable({ rows: 2, cols: 2 });

    const cell = editor.root.querySelector<HTMLElement>('.td-prosemirror td');
    cell?.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 12, clientY: 12 }),
    );

    const menu = editor.root.querySelector<HTMLElement>('.td-table-context-menu');
    menu?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(menu?.hidden).toBe(true);

    editor.destroy();
  });

  it('can be disabled through config', () => {
    const container = document.createElement('div');
    document.body.append(container);
    const editor = createEditor({
      target: container,
      content: '<p>Intro</p>',
      tableContextMenu: false,
    });

    editor.insertTable({ rows: 2, cols: 2 });
    const cell = editor.root.querySelector<HTMLElement>('.td-prosemirror td');
    cell?.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 12, clientY: 12 }),
    );

    expect(editor.root.querySelector('.td-table-context-menu')).toBeNull();

    editor.destroy();
  });
});

describe('table cell attributes', () => {
  it('sets alignment, vertical alignment, background and border through the public API', () => {
    const editor = mount();
    editor.insertTable({ rows: 2, cols: 2 });

    expect(editor.setTableCellAlignment('center')).toBe(true);
    expect(editor.setTableCellVerticalAlignment('bottom')).toBe(true);
    expect(editor.setTableCellBackground('yellow')).toBe(true);
    expect(editor.setTableCellBorder('strong')).toBe(true);

    const html = editor.getHTML();
    expect(html).toContain('data-td-cell-align="center"');
    expect(html).toContain('data-td-cell-valign="bottom"');
    expect(html).toContain('data-td-cell-bg="yellow"');
    expect(html).toContain('data-td-cell-border="strong"');

    editor.destroy();
  });

  it('toggles table styles and distributes columns', () => {
    const editor = mount();
    editor.insertTable({ rows: 2, cols: 3 });

    expect(editor.toggleTableStyle('striped')).toBe(true);
    expect(editor.getHTML()).toContain('data-td-striped="true"');
    expect(editor.root.querySelector('table')?.getAttribute('data-td-striped')).toBe('true');
    expect(editor.toggleTableStyle('bordered')).toBe(true);
    expect(editor.root.querySelector('table')?.getAttribute('data-td-bordered')).toBe('true');

    expect(editor.distributeTableColumns()).toBe(true);
    expect(editor.getHTML().match(/data-colwidth="120"/g)).toHaveLength(6);

    editor.destroy();
  });

  it('imports a table from CSV through the public API', () => {
    const editor = mount();

    expect(editor.insertTableFromCsv('Name,Score\nAda,10\nGrace,12')).toBe(true);

    const html = editor.getHTML();
    expect(html).toContain('<th><p>Name</p></th>');
    expect(html).toContain('<td><p>Grace</p></td>');

    editor.destroy();
  });

  it('returns false outside a table', () => {
    const editor = mount();

    expect(editor.setTableCellAlignment('center')).toBe(false);
    expect(editor.toggleTableStyle('striped')).toBe(false);
    expect(editor.distributeTableColumns()).toBe(false);

    editor.destroy();
  });
});
