import type { EditorState } from 'prosemirror-state';
import type { TedditorEditor } from './editor';
import type { ToolbarButtonItem, ToolbarRenderItem } from './toolbar';

/**
 * An item a plugin can add to a floating menu (bubble, image, table toolbar or context menu).
 * `'|'` renders a separator; buttons reuse the toolbar button contract.
 */
export type MenuItem = '|' | ToolbarButtonItem | ToolbarRenderItem;

export interface MenuItemsOptions {
  /** Called after a button runs, so the host can close a popover. */
  close?(): void;
  /** Suppresses all buttons, e.g. in source mode. */
  isDisabled?(): boolean;
  /** ARIA role for generated buttons. Context menus use `menuitem`. */
  buttonRole?: 'button' | 'menuitem';
}

export interface MenuItemsHandle {
  element: HTMLElement;
  update(state?: EditorState): void;
  destroy(): void;
}

function isButton(item: MenuItem): item is ToolbarButtonItem {
  return typeof item === 'object' && item.type === 'button';
}

function isRender(item: MenuItem): item is ToolbarRenderItem {
  return typeof item === 'object' && item.type === 'render';
}

/**
 * Renders plugin menu contributions into a group element. Buttons keep their `aria-pressed` and
 * disabled state in sync with the editor; a render item is a DOM-first escape hatch.
 */
export function createMenuItems(
  editor: TedditorEditor,
  items: readonly MenuItem[],
  options: MenuItemsOptions = {},
): MenuItemsHandle {
  const element = document.createElement('span');
  element.className = 'td-menu-items';
  element.setAttribute('role', 'group');

  const buttons: Array<{ button: HTMLButtonElement; item: ToolbarButtonItem }> = [];

  for (const item of items) {
    if (item === '|') {
      const separator = document.createElement('span');
      separator.className = 'td-menu-separator';
      separator.setAttribute('aria-hidden', 'true');
      element.append(separator);
      continue;
    }

    if (isRender(item)) {
      const rendered = item.render(editor);
      rendered.dataset.slot = item.name;
      element.append(rendered);
      continue;
    }

    if (!isButton(item)) continue;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'td-button td-menu-button';
    button.dataset.command = item.name;
    if (options.buttonRole === 'menuitem') button.setAttribute('role', 'menuitem');

    const visible = item.label ?? item.title;
    button.title = item.title;
    button.setAttribute(
      'aria-label',
      visible === item.title ? item.title : `${visible} — ${item.title}`,
    );
    button.textContent = visible;

    button.addEventListener('mousedown', (event) => {
      event.preventDefault();
    });
    button.addEventListener('click', () => {
      options.close?.();
      item.run(editor);
    });

    buttons.push({ button, item });
    element.append(button);
  }

  const update = (state: EditorState = editor.state): void => {
    const disabled = editor.isReadOnly || editor.isSourceMode || Boolean(options.isDisabled?.());

    for (const { button, item } of buttons) {
      button.setAttribute('aria-pressed', String(item.isActive?.(state) ?? false));
      button.disabled = disabled || !(item.isEnabled?.(state) ?? true);
    }
  };

  return { element, update, destroy: () => element.remove() };
}
