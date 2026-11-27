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
  'required',
  'aria-label',
  'source-mode',
  'source-preview',
  'bubble-menu',
  'image-toolbar',
  'table-toolbar',
  'table-context-menu',
  'image-loading',
  'csp-nonce',
  'breakpoints',
  'name',
];

function parseToolbar(value: string | null): Edit2Config['toolbar'] {
  if (value == null || value === '' || value === 'full') return 'full';
  if (value === 'minimal') return 'minimal';
  if (value === 'none' || value === 'false') return false;

  const items: ToolbarItem[] = [];

  for (const raw of value.split(',')) {
    const item = raw.trim();
    if (!item) continue;

    if (item === 'align' || item === 'color' || item === 'highlight') {
      items.push({ type: 'select', name: item });
    } else {
      items.push(item as ToolbarItem);
    }
  }

  return items;
}

function parseTheme(value: string | null): Theme {
  return value === 'dark' || value === 'auto' ? value : 'light';
}

function parseImageLoading(value: string | null): Edit2Config['imageLoading'] {
  if (value === 'false' || value === 'none') return false;
  if (value === 'eager') return 'eager';
  if (value === 'lazy') return 'lazy';
  return undefined;
}

function parseBreakpoints(value: string | null): Edit2Config['breakpoints'] {
  if (!value) return undefined;

  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Edit2Config['breakpoints'])
      : undefined;
  } catch {
    return undefined;
  }
}

/** Content is empty when it has no text and no embedded media or rules. */
function isBlankHtml(html: string): boolean {
  if (!html.trim()) return true;

  const container = document.createElement('div');
  container.innerHTML = html;
  return !container.textContent?.trim() && !container.querySelector('img, hr, table');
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

  get required(): boolean {
    return this.hasAttribute('required');
  }

  set required(value: boolean) {
    this.toggleAttribute('required', value);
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
      case 'required':
        this.syncFormValue(this.value);
        break;
      case 'placeholder':
      case 'toolbar':
      case 'theme':
      case 'aria-label':
      case 'source-mode':
      case 'source-preview':
      case 'bubble-menu':
      case 'image-toolbar':
      case 'table-toolbar':
      case 'table-context-menu':
      case 'image-loading':
      case 'csp-nonce':
      case 'breakpoints':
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
        sourcePreview:
          this.hasAttribute('source-preview') && this.getAttribute('source-preview') !== 'false',
        bubbleMenu: this.getAttribute('bubble-menu') !== 'false',
        imageToolbar: this.getAttribute('image-toolbar') !== 'false',
        tableToolbar: this.getAttribute('table-toolbar') !== 'false',
        tableContextMenu: this.getAttribute('table-context-menu') !== 'false',
        imageLoading: parseImageLoading(this.getAttribute('image-loading')),
        cspNonce: this.getAttribute('csp-nonce') ?? undefined,
        breakpoints: parseBreakpoints(this.getAttribute('breakpoints')),
        fileManager: this.fileManager ?? undefined,
        onChange: ({ html }) => this.handleChange(html),
        onSelection: (selection) => this.emit('edit2:selection', selection),
        onFocus: () => this.emit('edit2:focus'),
        onBlur: () => this.emit('edit2:blur'),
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
    this.emit('edit2:change', { html, json: this.editor?.getJSON() });
  }

  private emit(name: string, detail?: unknown): void {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  private syncFormValue(value: string): void {
    if (!this.internals) return;

    if (typeof this.internals.setFormValue === 'function') {
      this.internals.setFormValue(value);
    }

    if (typeof this.internals.setValidity !== 'function') return;

    if (this.required && isBlankHtml(value)) {
      this.internals.setValidity({ valueMissing: true }, 'Please fill out this field.');
    } else {
      this.internals.setValidity({});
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
