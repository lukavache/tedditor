import { schema } from '@tedditor/core';
import { NodeSelection, Plugin } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';
import type { TedditorEditor } from './editor';
import { createMenuItems, type MenuItem, type MenuItemsHandle } from './menu';

export type BubbleCommand = 'bold' | 'italic' | 'underline' | 'link';

interface BubbleItem {
  command: BubbleCommand;
  label: string;
  /** Translation key for the accessible name. */
  title: string;
  mark: string;
  shortcut?: string;
}

const ITEMS: BubbleItem[] = [
  { command: 'bold', label: 'B', title: 'command.bold', mark: 'strong', shortcut: 'Mod+B' },
  { command: 'italic', label: 'I', title: 'command.italic', mark: 'em', shortcut: 'Mod+I' },
  {
    command: 'underline',
    label: 'U',
    title: 'command.underline',
    mark: 'underline',
    shortcut: 'Mod+U',
  },
  { command: 'link', label: 'Link', title: 'command.link', mark: 'link' },
];

export interface BubbleMenuOptions {
  /** Editor root; the menu is positioned inside it. */
  root: HTMLElement;
  /** Live editor, used for translations and plugin-contributed items. */
  editor: TedditorEditor;
  /** Items appended after the built-in formatting buttons. */
  items?: readonly MenuItem[];
  /** Called on every position update; return false to hide the menu. */
  isEnabled: () => boolean;
  onCommand: (command: BubbleCommand) => void;
}

function markActive(view: EditorView, markName: string): boolean {
  const mark = schema.marks[markName];
  if (!mark) return false;

  const { from, to, empty, $from } = view.state.selection;
  if (empty) return Boolean(mark.isInSet(view.state.storedMarks ?? $from.marks()));
  return view.state.doc.rangeHasMark(from, to, mark);
}

/** jsdom has no layout, so `coordsAtPos` can throw where `getClientRects` is missing. */
function coordsAt(
  view: EditorView,
  position: number,
  side?: number,
): { left: number; right: number; top: number; bottom: number } | null {
  try {
    return view.coordsAtPos(position, side);
  } catch {
    return null;
  }
}

class BubbleMenuView {
  private readonly element: HTMLElement;
  private readonly buttons: Array<{ button: HTMLButtonElement; mark: string }> = [];
  private readonly menuItems: MenuItemsHandle | null;
  private readonly onScroll = () => this.queuePosition();
  private frame: number | null = null;

  constructor(
    private readonly view: EditorView,
    private readonly options: BubbleMenuOptions,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'td-bubble-menu';
    this.element.setAttribute('role', 'toolbar');
    this.element.setAttribute('aria-label', options.editor.t('bubble.ariaLabel'));
    this.element.hidden = true;

    for (const item of ITEMS) {
      const title = options.editor.t(item.title);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'td-button td-bubble-button';
      button.dataset.bubbleCommand = item.command;
      button.title = title;
      button.setAttribute('aria-label', item.label === title ? title : `${item.label} — ${title}`);
      button.textContent = item.label;
      if (item.shortcut) button.setAttribute('aria-keyshortcuts', item.shortcut);

      button.addEventListener('mousedown', (event) => {
        event.preventDefault();
      });
      button.addEventListener('click', () => {
        this.options.onCommand(item.command);
        this.queuePosition();
      });

      this.buttons.push({ button, mark: item.mark });
      this.element.append(button);
    }

    this.menuItems =
      options.items && options.items.length > 0
        ? createMenuItems(options.editor, options.items, {
            isDisabled: () => !options.isEnabled(),
          })
        : null;
    if (this.menuItems) this.element.append(this.menuItems.element);

    options.root.append(this.element);

    this.view.dom.addEventListener('focus', this.queuePosition);
    this.view.dom.addEventListener('blur', this.queuePosition);
    window.addEventListener('scroll', this.onScroll, true);
    window.addEventListener('resize', this.onScroll);

    this.update();
  }

  update(): void {
    this.queuePosition();
  }

  destroy(): void {
    if (this.frame !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.frame);
    }
    this.frame = null;
    this.view.dom.removeEventListener('focus', this.queuePosition);
    this.view.dom.removeEventListener('blur', this.queuePosition);
    window.removeEventListener('scroll', this.onScroll, true);
    window.removeEventListener('resize', this.onScroll);
    this.menuItems?.destroy();
    this.element.remove();
  }

  private readonly queuePosition = (): void => {
    if (this.frame !== null) return;

    if (typeof requestAnimationFrame === 'function') {
      this.frame = requestAnimationFrame(() => {
        this.frame = null;
        this.position();
      });
    } else {
      this.position();
    }
  };

  private position(): void {
    const { selection } = this.view.state;

    this.menuItems?.update(this.view.state);

    if (
      !this.options.isEnabled() ||
      selection.empty ||
      selection instanceof NodeSelection ||
      !this.view.hasFocus()
    ) {
      this.element.hidden = true;
      return;
    }

    const rect = { left: 0, right: 0, top: 0, bottom: 0 };
    const start = coordsAt(this.view, selection.from, undefined) ?? rect;
    const end = coordsAt(this.view, selection.to, -1) ?? start;
    const root = this.options.root.getBoundingClientRect();
    const menuWidth = this.element.offsetWidth;
    const menuHeight = this.element.offsetHeight;

    this.element.hidden = false;
    this.element.style.visibility = 'hidden';
    this.element.style.left = '0px';
    this.element.style.top = '0px';

    const measuredWidth = menuWidth || this.element.offsetWidth;
    const measuredHeight = menuHeight || this.element.offsetHeight;
    const anchorLeft = (start.left + end.left) / 2;
    const above = Math.min(start.top, end.top) - measuredHeight - 8;
    const below = Math.max(start.bottom, end.bottom) + 8;
    const top = above - root.top >= 4 ? above - root.top : below - root.top;
    const maxLeft = root.width - measuredWidth - 8;
    const left = Math.max(8, Math.min(anchorLeft - root.left - measuredWidth / 2, maxLeft));

    this.element.style.left = `${Math.round(left)}px`;
    this.element.style.top = `${Math.round(Math.max(4, top))}px`;
    this.element.style.visibility = '';

    for (const { button, mark } of this.buttons) {
      button.setAttribute('aria-pressed', String(markActive(this.view, mark)));
    }
  }
}

/**
 * A compact formatting menu that follows a non-empty text selection. It is editor chrome: the
 * markup is not stored in the document and can be hidden with the `bubbleMenu` config option.
 */
export function createBubbleMenuPlugin(options: BubbleMenuOptions): Plugin {
  return new Plugin({
    view: (view) => new BubbleMenuView(view, options),
  });
}
