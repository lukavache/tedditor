export interface FilePickerOptions {
  accept?: string;
  multiple?: boolean;
}

export interface PickFilesOptions {
  accept?: string;
  multiple?: boolean;
}

export interface FilePicker {
  /** Hidden input. Append it somewhere in the document so Safari can open the dialog reliably. */
  readonly element: HTMLInputElement;
  /** Opens the native picker and resolves with the chosen files, or `[]` on cancel. */
  open(options?: PickFilesOptions): Promise<File[]>;
}

/**
 * A reusable hidden file input. Keeping one input around (instead of creating one per click) makes
 * the picker testable and avoids browser quirks around programmatic clicks.
 */
export function createFilePicker(options: FilePickerOptions = {}): FilePicker {
  const input = document.createElement('input');
  input.type = 'file';
  input.className = 'td-file-input';
  input.hidden = true;
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');

  let pending: ((files: File[]) => void) | null = null;

  const finish = (files: File[]) => {
    const resolve = pending;
    pending = null;
    resolve?.(files);
  };

  input.addEventListener('change', () => {
    finish(Array.from(input.files ?? []));
  });
  input.addEventListener('cancel', () => {
    finish([]);
  });

  return {
    element: input,
    open(pickOptions = {}) {
      return new Promise<File[]>((resolve) => {
        finish([]);
        pending = resolve;
        input.accept = pickOptions.accept ?? options.accept ?? '';
        input.multiple = pickOptions.multiple ?? options.multiple ?? false;
        input.value = '';
        input.click();
      });
    },
  };
}
