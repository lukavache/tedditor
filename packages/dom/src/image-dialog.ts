export interface ImageDialogValues {
  alt: string;
  title: string;
}

export interface ImageDialogOptions {
  initialAlt: string;
  initialTitle: string;
  onApply(values: ImageDialogValues): void;
  onClose?: () => void;
}

export interface ImageDialogHandle {
  element: HTMLElement;
  open(): void;
  close(): void;
  destroy(): void;
}

const TEMPLATE = `
  <form class="e2-link-dialog__form">
    <label class="e2-link-dialog__field">
      <span>Alt text</span>
      <input name="alt" type="text" autocomplete="off" placeholder="Describe the image" />
    </label>
    <label class="e2-link-dialog__field">
      <span>Title</span>
      <input name="title" type="text" autocomplete="off" placeholder="Optional tooltip" />
    </label>
    <p class="e2-image-dialog__hint">Describe the image for screen-reader users. Leave empty for decorative images.</p>
    <div class="e2-link-dialog__actions">
      <button type="submit" class="e2-button e2-button--primary" data-action="apply">Save</button>
      <button type="button" class="e2-button" data-action="cancel">Cancel</button>
    </div>
  </form>
`;

/**
 * Compact non-modal editor for image alt text and title. Styled with the link dialog classes so
 * themes only need to cover one dialog surface.
 */
export function createImageDialog(
  root: HTMLElement,
  options: ImageDialogOptions,
): ImageDialogHandle {
  const element = document.createElement('div');
  element.className = 'e2-link-dialog e2-image-dialog';
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', 'Image details');
  element.innerHTML = TEMPLATE;

  const form = element.querySelector('form') as HTMLFormElement;
  const altInput = form.elements.namedItem('alt') as HTMLInputElement;
  const titleInput = form.elements.namedItem('title') as HTMLInputElement;
  const cancelButton = element.querySelector<HTMLButtonElement>('[data-action="cancel"]')!;

  altInput.value = options.initialAlt;
  titleInput.value = options.initialTitle;

  let closed = false;

  function close(): void {
    if (closed) return;
    closed = true;
    document.removeEventListener('pointerdown', handleOutside, true);
    element.removeEventListener('keydown', handleKeydown);
    form.removeEventListener('submit', handleSubmit);
    cancelButton.removeEventListener('click', close);
    element.remove();
    options.onClose?.();
  }

  function handleSubmit(event: SubmitEvent): void {
    event.preventDefault();

    const alt = altInput.value.trim();
    const title = titleInput.value.trim();

    options.onApply({ alt, title });
    close();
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
  root.append(element);

  return {
    element,
    open() {
      altInput.focus();
      altInput.select();
    },
    close,
    destroy: close,
  };
}
