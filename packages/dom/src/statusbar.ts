import type { TedditorEditor } from './editor';

/** A single rendered status-bar entry, usually contributed by a plugin. */
export interface StatusBarHandle {
  element: HTMLElement;
  /** Called after every editor transaction. */
  update?(): void;
  destroy?(): void;
}

/** A plugin status-bar contribution: renders once when the editor mounts. */
export type StatusBarContribution = (editor: TedditorEditor) => StatusBarHandle;

export interface StatusBar {
  element: HTMLElement;
  update(): void;
  destroy(): void;
}

/**
 * Creates the optional status bar shown under the editing surface. It stays out of the DOM when a
 * plugin contributes nothing, so hosts that do not use status items see no empty strip.
 */
export function createStatusBar(
  editor: TedditorEditor,
  contributions: readonly StatusBarContribution[],
): StatusBar | null {
  if (contributions.length === 0) return null;

  const element = document.createElement('div');
  element.className = 'td-statusbar';
  element.setAttribute('role', 'group');
  element.setAttribute('aria-label', editor.t('statusbar.label'));

  const handles: StatusBarHandle[] = [];

  for (const contribute of contributions) {
    const handle = contribute(editor);
    handles.push(handle);
    element.append(handle.element);
  }

  return {
    element,
    update() {
      for (const handle of handles) handle.update?.();
    },
    destroy() {
      for (const handle of handles) handle.destroy?.();
      element.remove();
    },
  };
}
