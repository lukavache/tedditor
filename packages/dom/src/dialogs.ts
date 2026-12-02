import type { TedditorEditor } from './editor';
import { restoreFocus } from './focus';

/** A plugin-provided dialog the host can open by name. */
export interface DialogHandle {
  element: HTMLElement;
  /** Called after the element is attached and shown. */
  open?(): void;
  /** Called before the element is hidden and detached from the open set. */
  close?(): void;
  destroy?(): void;
}

/** Registers a dialog under a stable name; `create` runs on first open. */
export interface DialogContribution {
  name: string;
  create(editor: TedditorEditor): DialogHandle;
}

interface OpenDialog {
  handle: DialogHandle;
  /** Element focused before the dialog opened, restored on close. */
  previous: Element | null;
}

/**
 * Tracks plugin dialogs. Contributions are instantiated on first open, so a plugin can register
 * several dialogs without paying render cost until one is used.
 */
export class DialogRegistry {
  private readonly instances = new Map<string, DialogHandle>();
  private readonly open = new Map<string, OpenDialog>();
  private readonly byName = new Map<string, DialogContribution>();

  constructor(
    private readonly editor: TedditorEditor,
    private readonly root: HTMLElement,
    contributions: readonly DialogContribution[],
  ) {
    for (const contribution of contributions) this.byName.set(contribution.name, contribution);
  }

  get names(): string[] {
    return [...this.byName.keys()];
  }

  openDialog(name: string): boolean {
    const handle = this.ensure(name);
    if (!handle) return false;

    const existing = this.open.get(name);
    if (existing) {
      handle.open?.();
      return true;
    }

    const previous = document.activeElement;
    if (!handle.element.isConnected) this.root.append(handle.element);
    handle.element.hidden = false;
    handle.open?.();
    this.open.set(name, { handle, previous });
    return true;
  }

  closeDialog(name: string): boolean {
    const entry = this.open.get(name);
    if (!entry) return false;

    entry.handle.close?.();
    entry.handle.element.hidden = true;
    this.open.delete(name);

    if (entry.previous instanceof HTMLElement) restoreFocus(entry.previous);
    return true;
  }

  isOpen(name: string): boolean {
    return this.open.has(name);
  }

  destroy(): void {
    for (const name of [...this.open.keys()]) this.closeDialog(name);

    for (const handle of this.instances.values()) {
      handle.destroy?.();
      handle.element.remove();
    }

    this.instances.clear();
    this.open.clear();
  }

  private ensure(name: string): DialogHandle | null {
    const existing = this.instances.get(name);
    if (existing) return existing;

    const contribution = this.byName.get(name);
    if (!contribution) return null;

    const handle = contribution.create(this.editor);
    this.instances.set(name, handle);
    return handle;
  }
}
