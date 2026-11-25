export interface SourceEditorOptions {
  value: string;
  ariaLabel?: string;
  readOnly?: boolean;
  /** Called on every document change with the current text. */
  onChange?: (value: string) => void;
  /** Called when the user presses Mod-Enter to apply the source. */
  onApply?: (value: string) => void;
  /** Called when the user presses Escape to leave source mode. */
  onExit?: () => void;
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
