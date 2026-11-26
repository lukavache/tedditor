export interface TableCaptionDialogOptions {
  initialCaption: string;
  onApply(caption: string | null): void;
  onClose?: () => void;
}

export interface TableCaptionDialogHandle {
  element: HTMLElement;
  open(): void;
  close(): void;
  destroy(): void;
}

const TEMPLATE = `
  <form class="e2-link-dialog__form">
    <label class="e2-link-dialog__field">
      <span>Caption</span>
      <input name="caption" type="text" autocomplete="off" placeholder="Describe the table" />
    </label>
    <p class="e2-image-dialog__hint">The caption is plain text and is announced with the table by screen readers.</p>
    <div class="e2-link-dialog__actions">
      <button type="submit" class="e2-button e2-button--primary" data-action="apply">Save</button>
      <button type="button" class="e2-button" data-action="remove">Remove</button>
      <button type="button" class="e2-button" data-action="cancel">Cancel</button>
    </div>
  </form>
`;

/** Compact non-modal editor for the selected table's caption. */
export function createTableCaptionDialog(
  root: HTMLElement,
  options: TableCaptionDialogOptions,
): TableCaptionDialogHandle {
  const element = document.createElement('div');
  element.className = 'e2-link-dialog e2-table-caption-dialog';
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', 'Table caption');
  element.innerHTML = TEMPLATE;

  const form = element.querySelector('form') as HTMLFormElement;
  const input = form.elements.namedItem('caption') as HTMLInputElement;
  const cancelButton = element.querySelector<HTMLButtonElement>('[data-action="cancel"]')!;
  const removeButton = element.querySelector<HTMLButtonElement>('[data-action="remove"]')!;

  input.value = options.initialCaption;

  let closed = false;

  function close(): void {
    if (closed) return;
    closed = true;
    document.removeEventListener('pointerdown', handleOutside, true);
    element.removeEventListener('keydown', handleKeydown);
    form.removeEventListener('submit', handleSubmit);
    cancelButton.removeEventListener('click', close);
    removeButton.removeEventListener('click', handleRemove);
    element.remove();
    options.onClose?.();
  }

  function apply(caption: string | null): void {
    options.onApply(caption);
    close();
  }

  function handleSubmit(event: SubmitEvent): void {
    event.preventDefault();
    apply(input.value.trim() || null);
  }

  function handleRemove(): void {
    apply(null);
  }

  function handleOutside(event: PointerEvent): void {
    if (event.target instanceof Node && !element.contains(event.target)) close();
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusable = [...element.querySelectorAll<HTMLElement>('input, button')];
    if (focusable.length === 0) return;

    const first = focusable[0] as HTMLElement;
    const last = focusable[focusable.length - 1] as HTMLElement;

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  document.addEventListener('pointerdown', handleOutside, true);
  element.addEventListener('keydown', handleKeydown);
  form.addEventListener('submit', handleSubmit);
  cancelButton.addEventListener('click', close);
  removeButton.addEventListener('click', handleRemove);
  root.append(element);

  return {
    element,
    open() {
      input.focus();
      input.select();
    },
    close,
    destroy: close,
  };
}
