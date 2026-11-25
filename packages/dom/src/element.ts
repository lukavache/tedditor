import type { FileManagerAdapter } from '@edit2/file-manager';
import { createEditor, type Edit2Config, type Edit2Editor } from './editor';
import type { ToolbarItem } from './toolbar';

type Theme = NonNullable<Edit2Config['theme']>;

const OBSERVED_ATTRIBUTES = [
  'value',
  'placeholder',
  'toolbar',
  'theme',
  'readonly',
  'disabled',
  'aria-label',
  'source-mode',
  'name',
];

function parseToolbar(value: string | null): Edit2Config['toolbar'] {
  if (value == null || value === '' || value === 'full') return 'full';
  if (value === 'minimal') return 'minimal';
  if (value === 'none' || value === 'false') return false;

  return value
    .split(',')
    .map((item) => item.trim())
    .filter((item): item is ToolbarItem => item.length > 0);
}

function parseTheme(value: string | null): Theme {
  return value === 'dark' || value === 'auto' ? value : 'light';
}

/**
 * Keeps the module importable in SSR/Node, where `HTMLElement` does not exist. The class is only
 * instantiated in a browser.
 */
const HTMLElementBase: typeof HTMLElement =
  typeof HTMLElement === 'undefined' ? (class {} as unknown as typeof HTMLElement) : HTMLElement;

/**
 * Form-associated custom element that mounts an Edit2 editor in its light DOM.
 *
 * - `value` attribute sets the initial HTML; the `value` property is always current.
 * - Dispatches `edit2:change` (`detail: { html, json }`) and `edit2:ready`
 *   (`detail: { editor }`), both bubbling and composed.
 * - Participates in forms through `ElementInternals` when the browser supports it.
 */
export class Edit2EditorElement extends HTMLElementBase {
  static formAssociated = true;
  static readonly observedAttributes = OBSERVED_ATTRIBUTES;

  private internals: ElementInternals | null = null;
  private editor: Edit2Editor | null = null;
  private initialHtml = '';
  private lastValue = '';
  private mountContent: string | null = null;
  private mounting = false;
  private fileManager: FileManagerAdapter | null = null;

  constructor() {
    super();

    try {
      this.internals = this.attachInternals();
    } catch {
      this.internals = null;
    }
  }

  get value(): string {
    return this.editor?.getHTML() ?? this.lastValue;
  }

  set value(next: string) {
    this.lastValue = next;

    if (this.editor) {
      this.editor.setHTML(next);
    } else {
      this.initialHtml = next;
    }

    this.syncFormValue(next);
  }

  get readOnly(): boolean {
    return this.hasAttribute('readonly') || this.hasAttribute('disabled');
  }

  set readOnly(value: boolean) {
    this.toggleAttribute('readonly', value);
  }

  getEditor(): Edit2Editor | null {
    return this.editor;
  }

  /** Sets the file manager after mount; adapters cannot be expressed as HTML attributes. */
  setFileManager(adapter: FileManagerAdapter | null | false): void {
    this.fileManager = adapter || null;
    this.editor?.setFileManager(this.fileManager);
  }

  override focus(options?: FocusOptions): void {
    if (this.editor) {
      this.editor.focus();
      return;
    }

    super.focus(options);
  }

  connectedCallback(): void {
    if (this.editor || this.mounting) return;

    if (!this.initialHtml) {
      this.initialHtml = this.getAttribute('value') ?? this.innerHTML.trim();
    }

    this.mount();
  }

  disconnectedCallback(): void {
    this.unmount();
  }

  attributeChangedCallback(name: string, _oldValue: string | null, newValue: string | null): void {
    if (this.mounting) return;

    switch (name) {
      case 'value':
        this.lastValue = newValue ?? '';

        if (this.editor) {
          this.editor.setHTML(this.lastValue);
        } else {
          this.initialHtml = this.lastValue;
        }

        this.syncFormValue(this.lastValue);
        break;
      case 'readonly':
      case 'disabled':
        this.editor?.setReadOnly(this.readOnly);
        break;
      case 'placeholder':
      case 'toolbar':
      case 'theme':
      case 'aria-label':
      case 'source-mode':
        this.remount();
        break;
      default:
        break;
    }
  }

  formDisabledCallback(disabled: boolean): void {
    this.editor?.setReadOnly(disabled || this.hasAttribute('readonly'));
  }

  formResetCallback(): void {
    this.value = this.initialHtml;
  }

  formStateRestoreCallback(state: string | File | FormData | null): void {
    if (typeof state === 'string') this.value = state;
  }

  private mount(): void {
    const content =
      this.mountContent ?? this.getAttribute('value') ?? (this.lastValue || this.initialHtml);
    this.mountContent = null;
    this.lastValue = content;
    this.mounting = true;

    try {
      this.editor = createEditor({
        target: this,
        content,
        toolbar: parseToolbar(this.getAttribute('toolbar')),
        theme: parseTheme(this.getAttribute('theme')),
        readOnly: this.readOnly,
        placeholder: this.getAttribute('placeholder') ?? undefined,
        ariaLabel: this.getAttribute('aria-label') ?? undefined,
        sourceMode: this.getAttribute('source-mode') !== 'false',
        fileManager: this.fileManager ?? undefined,
        onChange: ({ html }) => this.handleChange(html),
        onReady: (editor) => {
          this.syncFormValue(editor.getHTML());
          this.dispatchEvent(
            new CustomEvent('edit2:ready', {
              detail: { editor },
              bubbles: true,
              composed: true,
            }),
          );
        },
      });
    } finally {
      this.mounting = false;
    }
  }

  private unmount(): void {
    if (!this.editor) return;

    this.lastValue = this.editor.getHTML();
    this.editor.destroy();
    this.editor = null;
  }

  private remount(): void {
    // Attribute callbacks also run during upgrade, before the first mount. In that case the
    // attributes are simply read by mount(), so there is nothing to rebuild yet.
    if (!this.isConnected || !this.editor) return;

    const value = this.value;
    this.unmount();
    this.mountContent = value;
    this.mount();
  }

  private handleChange(html: string): void {
    this.lastValue = html;
    this.syncFormValue(html);

    this.dispatchEvent(
      new CustomEvent('edit2:change', {
        detail: { html, json: this.editor?.getJSON() },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private syncFormValue(value: string): void {
    if (this.internals && typeof this.internals.setFormValue === 'function') {
      this.internals.setFormValue(value);
    }
  }
}

/**
 * Defines the custom element. Safe to call more than once, with custom tag names, and in SSR.
 * Returns the registered constructor, or `null` when the environment has no custom elements.
 */
export function defineEdit2Element(tagName = 'edit2-editor'): typeof Edit2EditorElement | null {
  if (typeof customElements === 'undefined') return null;

  const existing = customElements.get(tagName);
  if (existing) return existing as typeof Edit2EditorElement;

  const ElementConstructor = class extends Edit2EditorElement {};
  customElements.define(tagName, ElementConstructor);

  return ElementConstructor;
}
