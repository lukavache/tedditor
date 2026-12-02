import { Plugin, TextSelection } from 'prosemirror-state';
import { CellSelection, findTable } from 'prosemirror-tables';
import type { EditorView } from 'prosemirror-view';
import type { TedditorEditor } from './editor';
import { createMenuItems, type MenuItem, type MenuItemsHandle } from './menu';
import {
  isTableCommandName,
  TABLE_COMMANDS,
  TABLE_MENU_GROUPS,
  type TableCommandName,
} from './table-commands';

export interface TableContextMenuOptions {
  root: HTMLElement;
  /** Live editor, used for translations and plugin-contributed items. */
  editor: TedditorEditor;
  /** Items appended after the built-in table commands. */
  items?: readonly MenuItem[];
  isEnabled: () => boolean;
  /** Opens the caption editor for the table at the current selection. */
  onCaption: () => void;
}

const GROUPS_TEMPLATE = TABLE_MENU_GROUPS.map(
  (group) => `
    <div class="td-table-context-menu__group" role="group" aria-label="${group.label}">
      ${group.items
        .map(
          (item) =>
            `<button type="button" role="menuitem" class="td-table-context-menu__item" data-table-command="${item.command}">${item.label}</button>`,
        )
        .join('')}
    </div>`,
).join('');

const TEMPLATE = `
  ${GROUPS_TEMPLATE}
  <div class="td-table-context-menu__group" role="group" aria-label="Caption">
    <button type="button" role="menuitem" class="td-table-context-menu__item" data-table-command="caption">Edit caption</button>
  </div>
`;

class TableContextMenu {
  private readonly element: HTMLElement;
  private readonly menuItems: MenuItemsHandle | null;

  constructor(
    private readonly view: EditorView,
    private readonly options: TableContextMenuOptions,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'td-table-context-menu';
    this.element.setAttribute('role', 'menu');
    this.element.setAttribute('aria-label', options.editor.t('table.ariaLabel'));
    this.element.hidden = true;
    this.element.innerHTML = TEMPLATE;

    this.menuItems =
      options.items && options.items.length > 0
        ? createMenuItems(options.editor, options.items, {
            isDisabled: () => !options.isEnabled(),
            buttonRole: 'menuitem',
            close: () => this.hide(),
          })
        : null;
    if (this.menuItems) this.element.append(this.menuItems.element);

    this.element.addEventListener('pointerdown', (event) => event.preventDefault());
    this.element.addEventListener('click', this.handleClick);
    this.element.addEventListener('keydown', this.handleKeydown);

    options.root.append(this.element);
  }

  open(event: MouseEvent): void {
    const found = findTable(this.view.state.selection.$from);
    if (!found) return;

    this.updateDisabledItems();
    this.menuItems?.update(this.view.state);
    this.element.hidden = false;

    const rootRect = this.options.root.getBoundingClientRect();
    const left = event.clientX - rootRect.left;
    const top = event.clientY - rootRect.top;
    const width = this.element.offsetWidth;
    const height = this.element.offsetHeight;

    this.element.style.left = `${Math.min(Math.max(left, 4), Math.max(4, rootRect.width - width - 4))}px`;
    this.element.style.top = `${Math.min(Math.max(top, 4), Math.max(4, rootRect.height - height - 4))}px`;

    document.addEventListener('pointerdown', this.handleOutside, true);
    this.enabledItems()[0]?.focus();
  }

  update(): void {
    if (this.element.hidden) return;
    if (!findTable(this.view.state.selection.$from)) this.hide();
  }

  destroy(): void {
    this.element.removeEventListener('click', this.handleClick);
    this.element.removeEventListener('keydown', this.handleKeydown);
    document.removeEventListener('pointerdown', this.handleOutside, true);
    this.menuItems?.destroy();
    this.element.remove();
  }

  private hide(): void {
    this.element.hidden = true;
    document.removeEventListener('pointerdown', this.handleOutside, true);
  }

  private handleOutside = (event: PointerEvent): void => {
    if (event.target instanceof Node && this.element.contains(event.target)) return;
    this.hide();
  };

  private updateDisabledItems(): void {
    const { selection } = this.view.state;
    const found = findTable(selection.$from);

    const merge = this.element.querySelector<HTMLButtonElement>(
      '[data-table-command="mergeCells"]',
    );
    if (merge) {
      merge.disabled = !(
        selection instanceof CellSelection && selection.$anchorCell.pos !== selection.$headCell.pos
      );
    }

    const split = this.element.querySelector<HTMLButtonElement>('[data-table-command="splitCell"]');
    if (split) {
      const { $from } = selection;
      const cell = $from.node($from.depth);
      split.disabled = !(
        cell.type.spec.tableRole === 'cell' &&
        (cell.attrs.colspan > 1 || cell.attrs.rowspan > 1)
      );
    }

    const deleting = this.element.querySelector<HTMLButtonElement>(
      '[data-table-command="deleteRow"]',
    );
    if (deleting) deleting.disabled = (found?.node.childCount ?? 0) <= 1;
  }

  private handleClick = (event: MouseEvent): void => {
    const button = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!button || button.disabled) return;

    if (button.dataset.tableCommand === 'caption') {
      this.hide();
      this.options.onCaption();
      return;
    }

    const name = button.dataset.tableCommand;
    if (!name || !isTableCommandName(name)) return;

    this.execute(name);
    this.hide();
  };

  private execute(name: TableCommandName): void {
    TABLE_COMMANDS[name](this.view.state, this.view.dispatch, this.view);
    this.view.focus();
  }

  private handleKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.hide();
      this.view.focus();
      return;
    }

    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;

    event.preventDefault();
    const items = this.enabledItems();
    const index = items.indexOf(document.activeElement as HTMLButtonElement);

    if (event.key === 'Home') {
      items[0]?.focus();
      return;
    }

    if (event.key === 'End') {
      items.at(-1)?.focus();
      return;
    }

    const step = event.key === 'ArrowDown' ? 1 : -1;
    const next = index < 0 ? 0 : (index + step + items.length) % items.length;
    items[next]?.focus();
  };

  private enabledItems(): HTMLButtonElement[] {
    return [...this.element.querySelectorAll<HTMLButtonElement>('button')].filter(
      (button) => !button.disabled,
    );
  }
}

/** Right-click menu with the common table actions. */
export function createTableContextMenuPlugin(options: TableContextMenuOptions): Plugin {
  let menu: TableContextMenu | null = null;

  return new Plugin({
    props: {
      handleDOMEvents: {
        contextmenu(view, event) {
          if (!options.isEnabled()) return false;

          if (!(event.target instanceof HTMLElement)) return false;
          const cell = event.target.closest('td, th');
          if (!cell || !view.dom.contains(cell)) return false;

          event.preventDefault();
          selectClickedCell(view, cell);
          menu?.open(event);

          return true;
        },
      },
    },

    view: (view) => {
      const instance = new TableContextMenu(view, options);
      menu = instance;

      return {
        update: () => instance.update(),
        destroy: () => {
          instance.destroy();
          if (menu === instance) menu = null;
        },
      };
    },
  });
}

/**
 * Moves the selection into the right-clicked cell unless a multi-cell selection already contains
 * it. `contextmenu` does not move the ProseMirror selection on its own.
 */
function selectClickedCell(view: EditorView, cell: Element): void {
  let pos: number;

  try {
    pos = view.posAtDOM(cell, 0);
  } catch {
    return;
  }

  const { selection } = view.state;
  pos = Math.min(pos, view.state.doc.content.size);

  if (selection instanceof CellSelection && pos >= selection.from && pos <= selection.to) return;

  const next = TextSelection.near(view.state.doc.resolve(pos));
  if (next.from !== selection.from || next.to !== selection.to) {
    view.dispatch(view.state.tr.setSelection(next));
  }
}
