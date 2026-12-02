import {
  type CellAlign,
  type CellBorder,
  type CellVAlign,
  COLOR_VALUES,
  type ColorValue,
  commands,
} from '@tedditor/core';
import type { Node as PMNode } from 'prosemirror-model';
import { NodeSelection, Plugin } from 'prosemirror-state';
import { CellSelection, findTable } from 'prosemirror-tables';
import type { EditorView } from 'prosemirror-view';
import type { TedditorEditor } from './editor';
import { createMenuItems, type MenuItem, type MenuItemsHandle } from './menu';
import { isTableCommandName, TABLE_COMMANDS } from './table-commands';

export interface TableToolbarOptions {
  root: HTMLElement;
  /** Live editor, used for translations and plugin-contributed items. */
  editor: TedditorEditor;
  /** Items appended after the built-in table actions. */
  items?: readonly MenuItem[];
  isEnabled: () => boolean;
  /** Opens the caption editor for the table at the current selection. */
  onCaption: () => void;
}

const TEMPLATE = `
  <span class="td-table-toolbar__group" role="group" aria-label="Rows">
    <button type="button" class="td-button td-table-toolbar__button" data-table-command="addRowBefore" title="Insert row above" aria-label="↑ Row — Insert row above">↑ Row</button>
    <button type="button" class="td-button td-table-toolbar__button" data-table-command="addRowAfter" title="Insert row below" aria-label="↓ Row — Insert row below">↓ Row</button>
    <button type="button" class="td-button td-table-toolbar__button" data-table-command="deleteRow" title="Delete row" aria-label="- Row — Delete row">- Row</button>
  </span>
  <span class="td-table-toolbar__group" role="group" aria-label="Columns">
    <button type="button" class="td-button td-table-toolbar__button" data-table-command="addColumnBefore" title="Insert column left" aria-label="← Col — Insert column left">← Col</button>
    <button type="button" class="td-button td-table-toolbar__button" data-table-command="addColumnAfter" title="Insert column right" aria-label="→ Col — Insert column right">→ Col</button>
    <button type="button" class="td-button td-table-toolbar__button" data-table-command="deleteColumn" title="Delete column" aria-label="- Col — Delete column">- Col</button>
  </span>
  <span class="td-table-toolbar__group" role="group" aria-label="Cells">
    <button type="button" class="td-button td-table-toolbar__button" data-table-command="mergeCells" title="Merge selected cells" aria-label="Merge selected cells">Merge</button>
    <button type="button" class="td-button td-table-toolbar__button" data-table-command="splitCell" title="Split the merged cell" aria-label="Split the merged cell">Split</button>
  </span>
  <span class="td-table-toolbar__group" role="group" aria-label="Cell alignment">
    <button type="button" class="td-button td-table-toolbar__button" data-cell-align="left" title="Align cell left" aria-label="Align cell left">L</button>
    <button type="button" class="td-button td-table-toolbar__button" data-cell-align="center" title="Align cell center" aria-label="Align cell center">C</button>
    <button type="button" class="td-button td-table-toolbar__button" data-cell-align="right" title="Align cell right" aria-label="Align cell right">R</button>
    <button type="button" class="td-button td-table-toolbar__button" data-cell-valign="top" title="Align cell top" aria-label="Align cell top">T</button>
    <button type="button" class="td-button td-table-toolbar__button" data-cell-valign="middle" title="Align cell middle" aria-label="Align cell middle">M</button>
    <button type="button" class="td-button td-table-toolbar__button" data-cell-valign="bottom" title="Align cell bottom" aria-label="Align cell bottom">B</button>
  </span>
  <span class="td-table-toolbar__group" role="group" aria-label="Cell background">
    <select class="td-select td-table-toolbar__select" data-cell-bg aria-label="Cell background" title="Cell background">
      <option value="">Background</option>
      ${COLOR_VALUES.map((value) => `<option value="${value}">${value[0]?.toUpperCase()}${value.slice(1)}</option>`).join('')}
    </select>
  </span>
  <span class="td-table-toolbar__group" role="group" aria-label="Cell border">
    <select class="td-select td-table-toolbar__select" data-cell-border aria-label="Cell border" title="Cell border">
      <option value="">Border</option>
      <option value="none">No border</option>
      <option value="strong">Strong border</option>
    </select>
  </span>
  <span class="td-table-toolbar__group" role="group" aria-label="Table">
    <button type="button" class="td-button td-table-toolbar__button" data-table-command="toggleHeaderRow" title="Toggle header row" aria-label="Toggle header row" aria-pressed="false">Header row</button>
    <button type="button" class="td-button td-table-toolbar__button" data-table-command="distributeColumns" title="Distribute column widths evenly" aria-label="Even — Distribute column widths evenly">Even</button>
    <button type="button" class="td-button td-table-toolbar__button" data-table-command="caption" title="Edit table caption" aria-label="Edit table caption" aria-pressed="false">Caption</button>
    <button type="button" class="td-button td-table-toolbar__button td-table-toolbar__button--danger" data-table-command="deleteTable" title="Delete table" aria-label="Delete table">Delete</button>
  </span>
`;

class TableToolbarView {
  private readonly element: HTMLElement;
  private readonly menuItems: MenuItemsHandle | null;

  constructor(
    private readonly view: EditorView,
    private readonly options: TableToolbarOptions,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'td-table-toolbar';
    this.element.setAttribute('role', 'toolbar');
    this.element.setAttribute('aria-label', options.editor.t('table.ariaLabel'));
    this.element.hidden = true;
    this.element.innerHTML = TEMPLATE;

    this.menuItems =
      options.items && options.items.length > 0
        ? createMenuItems(options.editor, options.items, {
            isDisabled: () => !options.isEnabled(),
          })
        : null;
    if (this.menuItems) this.element.append(this.menuItems.element);

    this.element.addEventListener('mousedown', (event) => event.preventDefault());
    this.element.addEventListener('click', this.handleClick);
    this.element.addEventListener('change', this.handleChange);
    this.element.addEventListener('keydown', this.handleKeydown);

    options.root.append(this.element);
    this.update(view);
  }

  update(view: EditorView): void {
    const found =
      view.state.selection instanceof NodeSelection ? null : findTable(view.state.selection.$from);

    if (!found || !this.options.isEnabled()) {
      this.element.hidden = true;
      return;
    }

    this.element.hidden = false;
    this.updateButtons(view, found.node);
    this.menuItems?.update(view.state);
    this.position(view, found.pos);
  }

  destroy(): void {
    this.element.removeEventListener('click', this.handleClick);
    this.element.removeEventListener('change', this.handleChange);
    this.element.removeEventListener('keydown', this.handleKeydown);
    this.menuItems?.destroy();
    this.element.remove();
  }

  private updateButtons(view: EditorView, table: PMNode): void {
    const { selection } = view.state;
    const merge = this.element.querySelector<HTMLButtonElement>(
      '[data-table-command="mergeCells"]',
    );
    const split = this.element.querySelector<HTMLButtonElement>('[data-table-command="splitCell"]');
    const deleting = this.element.querySelector<HTMLButtonElement>(
      '[data-table-command="deleteRow"]',
    );
    const headerRow = this.element.querySelector<HTMLButtonElement>(
      '[data-table-command="toggleHeaderRow"]',
    );
    const caption = this.element.querySelector<HTMLButtonElement>('[data-table-command="caption"]');

    const hasHeaderRow = table.firstChild?.firstChild?.type.name === 'table_header';

    if (merge) {
      merge.disabled = !(
        selection instanceof CellSelection && selection.$anchorCell.pos !== selection.$headCell.pos
      );
    }

    if (split) {
      split.disabled = !this.currentCellIsSpanning(view);
    }

    if (deleting) {
      deleting.disabled = table.childCount <= 1;
    }

    headerRow?.setAttribute('aria-pressed', String(hasHeaderRow));
    caption?.setAttribute('aria-pressed', String(Boolean(table.attrs.caption)));

    const cell = this.currentCell(view);
    const align = (cell?.attrs.horizontalAlign as CellAlign | null) ?? null;
    const valign = (cell?.attrs.verticalAlign as CellVAlign | null) ?? null;

    for (const button of this.element.querySelectorAll<HTMLButtonElement>('[data-cell-align]')) {
      button.setAttribute('aria-pressed', String(button.dataset.cellAlign === align));
    }

    for (const button of this.element.querySelectorAll<HTMLButtonElement>('[data-cell-valign]')) {
      button.setAttribute('aria-pressed', String(button.dataset.cellValign === valign));
    }

    const background = this.element.querySelector<HTMLSelectElement>('[data-cell-bg]');
    if (background) background.value = (cell?.attrs.background as string | null) ?? '';

    const border = this.element.querySelector<HTMLSelectElement>('[data-cell-border]');
    if (border) border.value = (cell?.attrs.border as string | null) ?? '';

    for (const button of this.element.querySelectorAll<HTMLButtonElement>('[data-table-command]')) {
      if (button !== merge && button !== split && button !== deleting) button.disabled = false;
    }
  }

  private currentCell(view: EditorView) {
    const { $from } = view.state.selection;
    const cell = $from.node($from.depth);

    return cell.type.spec.tableRole === 'cell' ? cell : null;
  }

  private currentCellIsSpanning(view: EditorView): boolean {
    const { $from } = view.state.selection;
    const cell = $from.node($from.depth);

    return (
      cell.type.spec.tableRole === 'cell' && (cell.attrs.colspan > 1 || cell.attrs.rowspan > 1)
    );
  }

  private position(view: EditorView, tablePos: number): void {
    const dom = view.nodeDOM(tablePos);
    if (!(dom instanceof HTMLElement)) return;

    const rect = dom.getBoundingClientRect();
    const rootRect = this.options.root.getBoundingClientRect();
    const toolbarWidth = this.element.offsetWidth || 420;
    const toolbarHeight = this.element.offsetHeight || 34;
    const left = Math.min(
      Math.max(rect.left - rootRect.left, 4),
      Math.max(4, rootRect.width - toolbarWidth - 4),
    );
    const above = rect.top - rootRect.top - toolbarHeight - 8;

    this.element.style.left = `${left}px`;
    this.element.style.top = `${above >= 4 ? above : rect.bottom - rootRect.top + 8}px`;
  }

  private handleClick = (event: MouseEvent): void => {
    const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!button) return;

    const align = button.dataset.cellAlign as CellAlign | undefined;
    if (align) {
      commands.setTableCellAlignment(align)(this.view.state, this.view.dispatch, this.view);
      this.view.focus();
      return;
    }

    const valign = button.dataset.cellValign as CellVAlign | undefined;
    if (valign) {
      commands.setTableCellVerticalAlignment(valign)(
        this.view.state,
        this.view.dispatch,
        this.view,
      );
      this.view.focus();
      return;
    }

    const name = button.dataset.tableCommand;
    if (name === 'caption') {
      this.options.onCaption();
      return;
    }

    if (!name || !isTableCommandName(name)) return;

    TABLE_COMMANDS[name](this.view.state, this.view.dispatch, this.view);
    this.view.focus();
  };

  private handleChange = (event: Event): void => {
    const select = (event.target as HTMLElement | null)?.closest<HTMLSelectElement>('select');
    if (!select) return;

    if (select.hasAttribute('data-cell-bg')) {
      const value = select.value === '' ? null : (select.value as ColorValue);
      commands.setTableCellBackground(value)(this.view.state, this.view.dispatch, this.view);
      this.view.focus();
      return;
    }

    if (select.hasAttribute('data-cell-border')) {
      const value = select.value === '' ? null : (select.value as CellBorder);
      commands.setTableCellBorder(value)(this.view.state, this.view.dispatch, this.view);
      this.view.focus();
    }
  };

  private handleKeydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;

    this.element.hidden = true;
    this.view.focus();
  };
}

/** Floating actions that appear while the selection is inside a table. */
export function createTableToolbarPlugin(options: TableToolbarOptions): Plugin {
  return new Plugin({
    view: (view) => new TableToolbarView(view, options),
  });
}
