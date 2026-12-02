import {
  type ImageAlignment,
  type ImageFloat,
  isImageAlignment,
  isImageFloat,
  normalizeImageUrl,
} from '@tedditor/core';

export interface ImageDialogInitial {
  src: string;
  alt: string;
  title: string;
  /** `null` when the image has no figure; an empty string means an empty caption exists. */
  caption: string | null;
  width: number | null;
  alignment: ImageAlignment | null;
  float: ImageFloat | null;
}

export interface ImageDialogValues {
  src: string;
  alt: string;
  title: string;
  caption: string;
  captionEnabled: boolean;
  width: number | null;
  alignment: ImageAlignment | null;
  float: ImageFloat | null;
}

export interface ImageDialogOptions {
  initial: ImageDialogInitial;
  /** Returns an error message to keep the dialog open, or `null` to close it. */
  onApply(values: ImageDialogValues): string | null;
  onDelete?: () => void;
  onClose?: () => void;
}

export interface ImageDialogHandle {
  element: HTMLElement;
  open(): void;
  close(): void;
  destroy(): void;
}

const TEMPLATE = `
  <form class="td-link-dialog__form td-image-dialog__form">
    <div class="td-image-dialog__preview" data-preview-wrap>
      <img data-preview alt="" hidden />
      <span class="td-image-dialog__placeholder" data-preview-state>Enter an image URL to see a preview.</span>
    </div>
    <label class="td-link-dialog__field">
      <span>Image URL</span>
      <input name="src" type="text" inputmode="url" autocomplete="off" spellcheck="false" placeholder="https://example.com/photo.jpg" />
    </label>
    <div class="td-image-dialog__grid">
      <label class="td-link-dialog__field">
        <span>Alt text</span>
        <input name="alt" type="text" autocomplete="off" placeholder="Describe the image" />
      </label>
      <label class="td-link-dialog__field">
        <span>Title</span>
        <input name="title" type="text" autocomplete="off" placeholder="Optional tooltip" />
      </label>
    </div>
    <p class="td-image-dialog__hint">Alt text is read by screen readers. Leave it empty for decorative images.</p>
    <fieldset class="td-image-dialog__styles">
      <legend>Layout</legend>
      <div class="td-image-dialog__grid td-image-dialog__grid--layout">
        <label class="td-link-dialog__field">
          <span>Alignment</span>
          <select name="alignment">
            <option value="">Default</option>
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </label>
        <label class="td-link-dialog__field">
          <span>Text wrap</span>
          <select name="float">
            <option value="">No wrap</option>
            <option value="left">Wrap right</option>
            <option value="right">Wrap left</option>
          </select>
        </label>
        <label class="td-link-dialog__field">
          <span>Width (px)</span>
          <input name="width" type="number" min="24" step="1" inputmode="numeric" placeholder="Auto" />
        </label>
      </div>
    </fieldset>
    <label class="td-link-dialog__check">
      <input name="captionEnabled" type="checkbox" />
      <span>Show a caption below the image</span>
    </label>
    <label class="td-link-dialog__field" data-field="caption" hidden>
      <span>Caption</span>
      <input name="caption" type="text" autocomplete="off" placeholder="Optional caption" />
    </label>
    <p class="td-image-dialog__hint" data-wrap-hint hidden>Captions and text wrapping cannot be combined. The caption will remove the wrap.</p>
    <p class="td-link-dialog__error" role="alert" hidden></p>
    <div class="td-link-dialog__actions">
      <button type="submit" class="td-button td-button--primary" data-action="apply">Save</button>
      <button type="button" class="td-button" data-action="remove" hidden>Remove</button>
      <button type="button" class="td-button" data-action="cancel">Cancel</button>
    </div>
  </form>
`;

function readAlignment(value: string): ImageAlignment | null {
  return isImageAlignment(value) ? value : null;
}

function readFloat(value: string): ImageFloat | null {
  return isImageFloat(value) ? value : null;
}

/**
 * Full image editor for the floating toolbar. It keeps the compact dialog styling used by links
 * while exposing the source URL, metadata, caption, size, alignment and text wrapping in one place.
 */
export function createImageDialog(
  root: HTMLElement,
  options: ImageDialogOptions,
): ImageDialogHandle {
  const { initial } = options;
  const element = document.createElement('div');
  element.className = 'td-link-dialog td-image-dialog';
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', 'Edit image');
  element.innerHTML = TEMPLATE;

  const form = element.querySelector('form') as HTMLFormElement;
  const srcInput = form.elements.namedItem('src') as HTMLInputElement;
  const altInput = form.elements.namedItem('alt') as HTMLInputElement;
  const titleInput = form.elements.namedItem('title') as HTMLInputElement;
  const captionToggle = form.elements.namedItem('captionEnabled') as HTMLInputElement;
  const captionInput = form.elements.namedItem('caption') as HTMLInputElement;
  const alignmentInput = form.elements.namedItem('alignment') as HTMLSelectElement;
  const floatInput = form.elements.namedItem('float') as HTMLSelectElement;
  const widthInput = form.elements.namedItem('width') as HTMLInputElement;
  const captionField = element.querySelector<HTMLElement>('[data-field="caption"]') as HTMLElement;
  const wrapHint = element.querySelector<HTMLElement>('[data-wrap-hint]') as HTMLElement;
  const preview = element.querySelector<HTMLImageElement>('[data-preview]') as HTMLImageElement;
  const previewState = element.querySelector<HTMLElement>('[data-preview-state]') as HTMLElement;
  const errorLine = element.querySelector<HTMLElement>('.td-link-dialog__error') as HTMLElement;
  const removeButton = element.querySelector<HTMLButtonElement>('[data-action="remove"]')!;
  const cancelButton = element.querySelector<HTMLButtonElement>('[data-action="cancel"]')!;

  let closed = false;

  function showPreviewState(message: string): void {
    preview.hidden = true;
    previewState.textContent = message;
    previewState.hidden = false;
  }

  function updatePreview(): void {
    const src = normalizeImageUrl(srcInput.value);

    if (!src) {
      showPreviewState(
        srcInput.value.trim()
          ? 'Enter a valid http(s), relative or image data URL.'
          : 'Enter an image URL to see a preview.',
      );
      return;
    }

    previewState.textContent = 'Loading preview…';
    previewState.hidden = false;
    preview.hidden = false;

    if (preview.getAttribute('src') !== src) preview.src = src;
  }

  function updateCaptionState(): void {
    const enabled = captionToggle.checked;
    captionField.hidden = !enabled;
    floatInput.disabled = enabled;
    wrapHint.hidden = !enabled;

    if (enabled) {
      floatInput.value = '';
      if (document.activeElement === captionToggle) captionInput.focus();
    }
  }

  function showError(message: string): void {
    errorLine.textContent = message;
    errorLine.hidden = false;
    srcInput.setAttribute('aria-invalid', 'true');
    srcInput.focus();
    srcInput.select();
  }

  function clearError(): void {
    errorLine.hidden = true;
    srcInput.removeAttribute('aria-invalid');
  }

  function close(): void {
    if (closed) return;
    closed = true;
    document.removeEventListener('pointerdown', handleOutside, true);
    element.removeEventListener('keydown', handleKeydown);
    form.removeEventListener('submit', handleSubmit);
    cancelButton.removeEventListener('click', close);
    removeButton.removeEventListener('click', handleRemove);
    srcInput.removeEventListener('input', handleUrlInput);
    captionToggle.removeEventListener('change', updateCaptionState);
    element.remove();
    options.onClose?.();
  }

  function handleSubmit(event: SubmitEvent): void {
    event.preventDefault();
    clearError();

    const src = normalizeImageUrl(srcInput.value);
    if (!src) {
      showError('Enter a valid http(s), relative or image data URL.');
      return;
    }

    const widthText = widthInput.value.trim();
    let width: number | null = null;

    if (widthText) {
      const parsed = Number(widthText);
      if (!Number.isFinite(parsed) || parsed < 24) {
        showError('Width must be at least 24 pixels.');
        return;
      }
      width = Math.round(parsed);
    }

    const captionEnabled = captionToggle.checked;
    const values: ImageDialogValues = {
      src,
      alt: altInput.value.trim(),
      title: titleInput.value.trim(),
      caption: captionInput.value.trim(),
      captionEnabled,
      width,
      alignment: readAlignment(alignmentInput.value),
      float: captionEnabled ? null : readFloat(floatInput.value),
    };

    const error = options.onApply(values);
    if (error) showError(error);
    else close();
  }

  function handleRemove(): void {
    options.onDelete?.();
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

    const focusable = [...element.querySelectorAll<HTMLElement>('input, select, button')].filter(
      (control) =>
        !control.hidden && !control.closest('[hidden]') && !(control as HTMLButtonElement).disabled,
    );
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

  function handleUrlInput(): void {
    clearError();
    updatePreview();
  }

  srcInput.value = initial.src;
  srcInput.addEventListener('input', handleUrlInput);
  altInput.value = initial.alt;
  titleInput.value = initial.title;
  captionToggle.checked = initial.caption != null;
  captionInput.value = initial.caption ?? '';
  alignmentInput.value = initial.alignment ?? '';
  floatInput.value = initial.float ?? '';
  widthInput.value = initial.width == null ? '' : String(initial.width);
  removeButton.hidden = !options.onDelete;
  preview.addEventListener('load', () => {
    preview.hidden = false;
    previewState.hidden = true;
  });
  preview.addEventListener('error', () => {
    showPreviewState('Preview unavailable. The URL can still be saved.');
  });
  captionToggle.addEventListener('change', updateCaptionState);
  form.addEventListener('submit', handleSubmit);
  cancelButton.addEventListener('click', close);
  removeButton.addEventListener('click', handleRemove);
  element.addEventListener('keydown', handleKeydown);
  updateCaptionState();
  updatePreview();

  return {
    element,
    open() {
      if (closed) return;

      root.append(element);
      document.addEventListener('pointerdown', handleOutside, true);
      altInput.focus();
      altInput.select();
    },
    close,
    destroy: close,
  };
}
