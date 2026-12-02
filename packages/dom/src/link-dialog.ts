import type { LinkAttrs } from '@tedditor/core';
import { restoreFocus, trapTabKey } from './focus';

export interface LinkDialogValues {
  href: string;
  text: string;
  title: string;
  target: boolean;
}

export interface LinkDialogPick {
  url: string;
  text?: string;
  title?: string;
}

export interface LinkDialogOptions {
  /** Existing link when the cursor is inside one. */
  initial: LinkAttrs | null;
  /** Text currently selected, used to prefill the text field. */
  selectionText: string;
  /** Whether the editor selection is non-empty. */
  hasSelection: boolean;
  /** Returns an error message to keep the dialog open, or `null` to close it. */
  onApply(values: LinkDialogValues): string | null;
  /** Opens the host media library. A "Browse" button appears only when this is provided. */
  onBrowse?: () => Promise<LinkDialogPick | null>;
  onRemove?: () => void;
  onClose?: () => void;
}

export interface LinkDialogHandle {
  element: HTMLElement;
  open(): void;
  close(): void;
  destroy(): void;
}

const TEMPLATE = `
  <form class="td-link-dialog__form">
    <div class="td-link-dialog__field">
      <span>URL</span>
      <div class="td-link-dialog__row">
        <input name="href" type="text" inputmode="url" autocomplete="off" placeholder="https://example.com" />
        <button type="button" class="td-button td-link-dialog__browse" data-action="browse" hidden>
          Browse…
        </button>
      </div>
    </div>
    <label class="td-link-dialog__field" data-field="text">
      <span>Text</span>
      <input name="text" type="text" autocomplete="off" placeholder="Link text" />
    </label>
    <label class="td-link-dialog__field">
      <span>Title</span>
      <input name="title" type="text" autocomplete="off" placeholder="Optional tooltip" />
    </label>
    <label class="td-link-dialog__check">
      <input name="target" type="checkbox" />
      <span>Open in a new tab</span>
    </label>
    <p class="td-link-dialog__error" role="alert" hidden></p>
    <div class="td-link-dialog__actions">
      <button type="submit" class="td-button td-button--primary" data-action="apply">Apply</button>
      <button type="button" class="td-button" data-action="remove">Remove</button>
      <button type="button" class="td-button" data-action="cancel">Cancel</button>
    </div>
  </form>
`;

/**
 * Small non-modal link editor. It renders inside the editor root so the stylesheet, theme and
 * keyboard handling stay local, and it closes on Escape or an outside pointer press.
 */
export function createLinkDialog(root: HTMLElement, options: LinkDialogOptions): LinkDialogHandle {
  const element = document.createElement('div');
  element.className = 'td-link-dialog';
  element.setAttribute('role', 'dialog');
  element.setAttribute('aria-label', 'Link');
  element.innerHTML = TEMPLATE;

  const form = element.querySelector('form') as HTMLFormElement;
  const hrefInput = form.elements.namedItem('href') as HTMLInputElement;
  const textInput = form.elements.namedItem('text') as HTMLInputElement;
  const titleInput = form.elements.namedItem('title') as HTMLInputElement;
  const targetInput = form.elements.namedItem('target') as HTMLInputElement;
  const textField = element.querySelector<HTMLElement>('[data-field="text"]') as HTMLElement;
  const errorLine = element.querySelector<HTMLElement>('.td-link-dialog__error') as HTMLElement;
  const removeButton = element.querySelector<HTMLButtonElement>('[data-action="remove"]')!;
  const cancelButton = element.querySelector<HTMLButtonElement>('[data-action="cancel"]');
  const browseButton = element.querySelector<HTMLButtonElement>('[data-action="browse"]')!;

  let closed = false;
  let restoreTo: HTMLElement | null = null;

  function showError(message: string): void {
    errorLine.textContent = message;
    errorLine.hidden = false;
    hrefInput.setAttribute('aria-invalid', 'true');
    hrefInput.focus();
  }

  function close(): void {
    if (closed) return;
    closed = true;
    document.removeEventListener('pointerdown', handleOutside, true);
    element.removeEventListener('keydown', handleKeydown);
    form.removeEventListener('submit', handleSubmit);
    removeButton?.removeEventListener('click', handleRemove);
    cancelButton?.removeEventListener('click', close);
    browseButton.removeEventListener('click', handleBrowse);
    element.remove();
    restoreFocus(restoreTo);
    options.onClose?.();
  }

  function handleSubmit(event: SubmitEvent): void {
    event.preventDefault();
    errorLine.hidden = true;
    hrefInput.removeAttribute('aria-invalid');

    const values: LinkDialogValues = {
      href: hrefInput.value.trim(),
      text: textInput.value.trim(),
      title: titleInput.value.trim(),
      target: targetInput.checked,
    };

    if (!values.href) {
      showError('Enter a URL.');
      return;
    }

    const error = options.onApply(values);
    if (error) showError(error);
    else close();
  }

  function handleRemove(): void {
    options.onRemove?.();
    close();
  }

  async function handleBrowse(): Promise<void> {
    if (!options.onBrowse) return;

    browseButton.disabled = true;
    browseButton.textContent = 'Browsing…';

    try {
      const pick = await options.onBrowse();
      if (closed || !pick) return;

      hrefInput.value = pick.url;
      if (pick.text && !textInput.value) textInput.value = pick.text;
      if (pick.title) titleInput.value = pick.title;
      errorLine.hidden = true;
      hrefInput.removeAttribute('aria-invalid');
      hrefInput.focus();
      hrefInput.select();
    } catch {
      // The host is responsible for reporting browse errors; keep the dialog usable.
    } finally {
      browseButton.disabled = false;
      browseButton.textContent = 'Browse…';
    }
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }

    trapTabKey(event, element);
  }

  function handleOutside(event: PointerEvent): void {
    if (!(event.target instanceof Node) || element.contains(event.target)) return;

    // The media browser opens on top of this dialog; interacting with it must not close the form.
    if (event.target instanceof Element && event.target.closest('.td-browse')) return;

    close();
  }

  form.addEventListener('submit', handleSubmit);
  removeButton?.addEventListener('click', handleRemove);
  cancelButton?.addEventListener('click', close);
  browseButton.addEventListener('click', handleBrowse);
  element.addEventListener('keydown', handleKeydown);

  return {
    element,
    open() {
      if (closed) return;

      restoreTo = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      hrefInput.value = options.initial?.href ?? '';
      titleInput.value = options.initial?.title ?? '';
      targetInput.checked = options.initial?.target === '_blank';
      textInput.value = options.selectionText;
      textField.hidden = options.hasSelection;
      removeButton.hidden = !options.initial;
      browseButton.hidden = !options.onBrowse;

      root.append(element);
      document.addEventListener('pointerdown', handleOutside, true);
      hrefInput.focus();
      hrefInput.select();
    },
    close,
    destroy: close,
  };
}
