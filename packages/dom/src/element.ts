import type { FileManagerAdapter } from '@tedditor/file-manager';
import {
  createEditor,
  type TedditorConfig,
  type TedditorEditor,
  type TedditorSelectionInfo,
} from './editor';
import type { ToolbarItem } from './toolbar';

type Theme = NonNullable<TedditorConfig['theme']>;

export interface TedditorElementChangeDetail {
  html: string;
  json: Record<string, unknown>;
}

export interface TedditorElementReadyDetail {
  editor: TedditorEditor;
}

export type TedditorElementSelectionDetail = TedditorSelectionInfo;

export interface TedditorElementEventMap {
  'tedditor:change': TedditorElementChangeDetail;
  'tedditor:ready': TedditorElementReadyDetail;
  'tedditor:selection': TedditorElementSelectionDetail;
  'tedditor:focus': undefined;
  'tedditor:blur': undefined;
}

export type TedditorElementEventName = keyof TedditorElementEventMap;

const OBSERVED_ATTRIBUTES = [
  'value',
  'config',
  'placeholder',
  'toolbar',
  'theme',
  'readonly',
  'disabled',
  'required',
  'aria-label',
  'i18n-locale',
  'source-mode',
  'source-preview',
  'bubble-menu',
  'image-toolbar',
  'table-toolbar',
  'table-context-menu',
  'status-bar',
  'slash-menu',
  'image-loading',
  'csp-nonce',
  'breakpoints',
  'name',
];

function parseToolbar(value: string | null): TedditorConfig['toolbar'] | undefined {
  if (value == null) return undefined;
  if (value === '' || value === 'full') return 'full';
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

function parseTheme(value: string | null): Theme | undefined {
  if (value == null) return undefined;
  return value === 'dark' || value === 'auto' || value === 'high-contrast' ? value : 'light';
}

function parseImageLoading(value: string | null): TedditorConfig['imageLoading'] {
  if (value === 'false' || value === 'none') return false;
  if (value === 'eager') return 'eager';
  if (value === 'lazy') return 'lazy';
  return undefined;
}

function parseBreakpoints(value: string | null): TedditorConfig['breakpoints'] {
  if (!value) return undefined;

  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as TedditorConfig['breakpoints'])
      : undefined;
  } catch {
    return undefined;
  }
}

function parseConfig(value: string | null): Partial<TedditorConfig> | null {
  if (!value) return null;

  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Partial<TedditorConfig>)
      : null;
  } catch {
    return null;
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
 * Form-associated custom element that mounts an Tedditor editor in its light DOM.
 *
 * - `value` attribute sets the initial HTML; the `value` property is always current.
 * - Dispatches `tedditor:change` (`detail: { html, json }`) and `tedditor:ready`
 *   (`detail: { editor }`), both bubbling and composed.
 * - Participates in forms through `ElementInternals` when the browser supports it.
 */
export class TedditorEditorElement extends HTMLElementBase {
  static formAssociated = true;
  static readonly observedAttributes = OBSERVED_ATTRIBUTES;

  private internals: ElementInternals | null = null;
  private editor: TedditorEditor | null = null;
  private initialHtml = '';
  private lastValue = '';
  private mountContent: string | null = null;
  private mounting = false;
  private fileManager: FileManagerAdapter | null = null;
  private configValue: Partial<TedditorConfig> | null = null;

  constructor() {
    super();

    try {
      this.internals = this.attachInternals();
    } catch {
      this.internals = null;
    }
  }

  get config(): Partial<TedditorConfig> | null {
    return this.configValue;
  }

  set config(next: Partial<TedditorConfig> | null) {
    this.configValue = next;
    if (this.isConnected && this.editor) this.remount();
  }

  get value(): string {
    return this.editor?.getHTML() ?? this.lastValue;
  }

  set value(next: string) {
    this.lastValue = next;

    if (this.editor) {
      // Ignore echoes from the editor's own change event. Re-setting identical HTML would
      // reparse the document and reset the caret while the user is typing.
      if (this.editor.getHTML() !== next) this.editor.setHTML(next);
    } else {
      this.initialHtml = next;
    }

    this.syncFormValue(next);
  }

  get readOnly(): boolean {
    return (
      this.hasAttribute('readonly') ||
      this.hasAttribute('disabled') ||
      this.configValue?.readOnly === true
    );
  }

  set readOnly(value: boolean) {
    this.toggleAttribute('readonly', value);
  }

  get disabled(): boolean {
    return this.hasAttribute('disabled');
  }

  set disabled(value: boolean) {
    this.toggleAttribute('disabled', value);
  }

  get required(): boolean {
    return this.hasAttribute('required');
  }

  set required(value: boolean) {
    this.toggleAttribute('required', value);
  }

  getEditor(): TedditorEditor | null {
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

    this.configValue ??= parseConfig(this.getAttribute('config'));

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
        this.value = newValue ?? '';
        break;
      case 'readonly':
      case 'disabled':
        this.editor?.setReadOnly(this.readOnly);
        break;
      case 'required':
        this.syncFormValue(this.value);
        break;
      case 'config':
        this.configValue = parseConfig(newValue);
        this.remount();
        break;
      case 'placeholder':
      case 'toolbar':
      case 'theme':
      case 'aria-label':
      case 'i18n-locale':
      case 'source-mode':
      case 'source-preview':
      case 'bubble-menu':
      case 'image-toolbar':
      case 'table-toolbar':
      case 'table-context-menu':
      case 'status-bar':
      case 'slash-menu':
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

    const base = this.configValue;
    const bool = (name: string, fallback: boolean): boolean =>
      this.hasAttribute(name) ? this.getAttribute(name) !== 'false' : fallback;
    const string = (name: string): string | undefined => this.getAttribute(name) ?? undefined;

    try {
      this.editor = createEditor({
        ...base,
        target: this,
        content,
        toolbar: parseToolbar(this.getAttribute('toolbar')) ?? base?.toolbar,
        theme: parseTheme(this.getAttribute('theme')) ?? base?.theme,
        readOnly: this.readOnly,
        placeholder: string('placeholder') ?? base?.placeholder,
        ariaLabel: string('aria-label') ?? base?.ariaLabel,
        i18n: string('i18n-locale') ? { ...base?.i18n, locale: string('i18n-locale') } : base?.i18n,
        sourceMode: bool('source-mode', base?.sourceMode ?? true),
        sourcePreview: bool('source-preview', base?.sourcePreview ?? false),
        bubbleMenu: bool('bubble-menu', base?.bubbleMenu ?? true),
        imageToolbar: bool('image-toolbar', base?.imageToolbar ?? true),
        tableToolbar: bool('table-toolbar', base?.tableToolbar ?? true),
        tableContextMenu: bool('table-context-menu', base?.tableContextMenu ?? true),
        statusBar: bool('status-bar', base?.statusBar ?? true),
        slashMenu: bool('slash-menu', base?.slashMenu ?? true),
        imageLoading: parseImageLoading(this.getAttribute('image-loading')) ?? base?.imageLoading,
        cspNonce: string('csp-nonce') ?? base?.cspNonce,
        breakpoints: parseBreakpoints(this.getAttribute('breakpoints')) ?? base?.breakpoints,
        fileManager: this.fileManager ?? base?.fileManager,
        onChange: ({ html }) => this.handleChange(html),
        onSelection: (selection) => this.emit('tedditor:selection', selection),
        onFocus: () => this.emit('tedditor:focus', undefined),
        onBlur: () => this.emit('tedditor:blur', undefined),
        onReady: (editor) => {
          this.syncFormValue(editor.getHTML());
          // Deferred so framework wrappers can attach `tedditor:ready` listeners after mount.
          setTimeout(() => {
            if (this.editor !== editor) return;
            this.emit('tedditor:ready', { editor });
          }, 0);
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
    this.emit('tedditor:change', { html, json: this.editor?.getJSON() ?? {} });
  }

  private emit<K extends TedditorElementEventName>(
    name: K,
    detail: TedditorElementEventMap[K],
  ): void {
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
export function defineTedditorElement(
  tagName = 'tedditor-editor',
): typeof TedditorEditorElement | null {
  if (typeof customElements === 'undefined') return null;

  const existing = customElements.get(tagName);
  if (existing) return existing as typeof TedditorEditorElement;

  const ElementConstructor = class extends TedditorEditorElement {};
  customElements.define(tagName, ElementConstructor);

  return ElementConstructor;
}
