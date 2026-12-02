/**
 * Restores focus to the element that opened a dialog. The element may have been removed from the
 * document in the meantime (for example when a toolbar re-renders), so the check is defensive.
 */
export function restoreFocus(element: HTMLElement | null | undefined): void {
  if (!element?.isConnected) return;
  element.focus();
}

/**
 * Keeps Tab focus inside a dialog. Call from the dialog's `keydown` handler. Hidden and disabled
 * controls are skipped so empty sections do not create unreachable focus stops.
 */
export function trapTabKey(event: KeyboardEvent, container: HTMLElement): void {
  if (event.key !== 'Tab') return;

  const focusable = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (control) =>
      !control.hidden &&
      !control.closest('[hidden]') &&
      !(control as HTMLButtonElement).disabled &&
      control.getAttribute('aria-hidden') !== 'true',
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

const FOCUSABLE = 'input, select, textarea, button, a[href], [tabindex]:not([tabindex="-1"])';
