import { schema } from '@tedditor/core';
import { NodeSelection, Plugin } from 'prosemirror-state';
import type { EditorView } from 'prosemirror-view';

export type BubbleCommand = 'bold' | 'italic' | 'underline' | 'link';

interface BubbleItem {
  command: BubbleCommand;
  label: string;
  title: string;
  mark: string;
  shortcut?: string;
}

const ITEMS: BubbleItem[] = [
  { command: 'bold', label: 'B', title: 'Bold', mark: 'strong', shortcut: 'Mod+B' },
  { command: 'italic', label: 'I', title: 'Italic', mark: 'em', shortcut: 'Mod+I' },
  { command: 'underline', label: 'U', title: 'Underline', mark: 'underline', shortcut: 'Mod+U' },
  { command: 'link', label: 'Link', title: 'Insert or edit link', mark: 'link' },
];

export interface BubbleMenuOptions {
  /** Editor root; the menu is positioned inside it. */
  root: HTMLElement;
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
  private readonly onScroll = () => this.queuePosition();
  private frame: number | null = null;

  constructor(
    private readonly view: EditorView,
    private readonly options: BubbleMenuOptions,
  ) {
    this.element = document.createElement('div');
    this.element.className = 'td-bubble-menu';
    this.element.setAttribute('role', 'toolbar');
    this.element.setAttribute('aria-label', 'Text formatting');
    this.element.hidden = true;

    for (const item of ITEMS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'td-button td-bubble-button';
      button.dataset.bubbleCommand = item.command;
      button.title = item.title;
      button.setAttribute('aria-label', item.title);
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
