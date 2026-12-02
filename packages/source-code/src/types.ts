import type { BreakpointMap } from './language/breakpoints';

export interface SourceEditorOptions {
  value: string;
  ariaLabel?: string;
  readOnly?: boolean;
  /** Show a live, sandboxed HTML preview next to the editor. Defaults to false. */
  preview?: boolean;
  /** Editor-width breakpoints used by `@media` completion. Defaults to 640/768/1024/1280. */
  breakpoints?: Partial<BreakpointMap>;
  /** Called on every document change with the current text. */
  onChange?: (value: string) => void;
  /** Called when the user applies the source (Mod-Enter or the Apply button). */
  onApply?: (value: string) => void;
  /** Called when the user discards the source (Escape or the Cancel button). */
  onExit?: () => void;
  /**
   * Reports whether applying the current text would drop markup the rich text schema does not
   * support. When provided, the header shows a warning while it returns true.
   */
  checkLossy?: (value: string) => boolean;
  /** Renders plugin contributions into the source-mode header; return a cleanup. */
  renderHeader?: (host: HTMLElement) => (() => void) | undefined;
}

export interface SourceEditor {
  readonly element: HTMLElement;
  getValue(): string;
  setValue(value: string): void;
  setReadOnly(readOnly: boolean): void;
  focus(): void;
  destroy(): void;
}

export interface SourceModeOptions {
  /** Format the HTML when entering source mode. Defaults to true. */
  formatOnEnter?: boolean;
}
