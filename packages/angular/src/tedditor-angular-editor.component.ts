import { isPlatformBrowser } from '@angular/common';
import {
  type AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  forwardRef,
  InjectionToken,
  Input,
  inject,
  NgZone,
  type OnChanges,
  type OnDestroy,
  Output,
  PLATFORM_ID,
  type SimpleChanges,
  ViewEncapsulation,
} from '@angular/core';
import {
  type AbstractControl,
  type ControlValueAccessor,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
  type ValidationErrors,
  type Validator,
} from '@angular/forms';
import type { TedditorConfig } from '@tedditor/dom';
import {
  defineTedditorElement,
  type TedditorEditor,
  type TedditorSelectionInfo,
} from '@tedditor/dom';
import type { FileManagerAdapter } from '@tedditor/file-manager';

/** Global options supplied through `provideTedditor()`. */
export interface TedditorAngularGlobalConfig {
  /** Options merged into every editor created by the wrapper. */
  config?: Partial<TedditorConfig>;
  /** Default upload/browse adapter. Can be overridden per editor. */
  fileManager?: FileManagerAdapter;
}

export const TEDDITOR_GLOBAL_CONFIG = new InjectionToken<TedditorAngularGlobalConfig>(
  'TEDDITOR_GLOBAL_CONFIG',
);

interface TedditorElementLike extends HTMLElement {
  value: string;
  readOnly: boolean;
  disabled: boolean;
  required: boolean;
  config: Partial<TedditorConfig> | null;
  getEditor(): TedditorEditor | null;
  setFileManager?(adapter: FileManagerAdapter | null | false): void;
}

function isBlankHtml(html: string): boolean {
  if (!html.trim()) return true;
  if (typeof DOMParser === 'undefined') return false;

  const document = new DOMParser().parseFromString(html, 'text/html');
  return !document.body.textContent?.trim() && !document.body.querySelector('img, hr, table');
}

function setOptionalAttribute(element: HTMLElement, name: string, value: unknown): void {
  if (value == null || value === false) {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, value === true ? 'true' : String(value));
  }
}

/**
 * Standalone Angular component around `<tedditor-editor>`.
 *
 * Implements `ControlValueAccessor` for `ngModel`/reactive forms and a required validator. The
 * editor is created and updated outside Angular's zone so typing does not trigger change detection;
 * form and output notifications re-enter the zone.
 */
@Component({
  selector: 'tedditor-angular-editor',
  standalone: true,
  template: '',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => TedditorAngularEditor),
      multi: true,
    },
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => TedditorAngularEditor),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class TedditorAngularEditor
  implements AfterViewInit, OnChanges, OnDestroy, ControlValueAccessor, Validator
{
  /** Controlled HTML value. Prefer `ngModel` or a form control for two-way binding. */
  @Input() value: string | null = null;
  /** Initial HTML for uncontrolled usage. */
  @Input() defaultValue?: string;
  @Input() placeholder?: string;
  @Input() toolbar: 'full' | 'minimal' | false = 'full';
  @Input() theme?: 'light' | 'dark' | 'auto';
  @Input() readOnly = false;
  @Input() sourceMode?: boolean;
  @Input() sourcePreview?: boolean;
  @Input() ariaLabel?: string;
  @Input() name?: string;
  @Input() required = false;
  /** Extra options applied through the element's `config` property. */
  @Input() config?: Partial<TedditorConfig>;
  /** Upload/browse adapter applied through the element property. */
  @Input() fileManager?: FileManagerAdapter;

  @Output() readonly valueChange = new EventEmitter<string>();
  @Output() readonly change = new EventEmitter<string>();
  @Output() readonly ready = new EventEmitter<TedditorEditor>();
  @Output() readonly selection = new EventEmitter<TedditorSelectionInfo>();
  @Output() readonly editorFocus = new EventEmitter<void>();
  @Output() readonly editorBlur = new EventEmitter<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly global = inject(TEDDITOR_GLOBAL_CONFIG, { optional: true }) ?? {};

  private element: TedditorElementLike | null = null;
  private disabled = false;
  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};
  private onValidatorChange: () => void = () => {};

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId) || this.element) return;

    defineTedditorElement();
    const element = document.createElement('tedditor-editor') as TedditorElementLike;
    this.element = element;

    element.addEventListener('tedditor:change', this.handleChange);
    element.addEventListener('tedditor:ready', this.handleReady);
    element.addEventListener('tedditor:selection', this.handleSelection);
    element.addEventListener('tedditor:focus', this.handleFocus);
    element.addEventListener('tedditor:blur', this.handleBlur);

    // ProseMirror creates its own DOM listeners; keeping them outside the Angular zone avoids a
    // change-detection pass on every keystroke.
    this.zone.runOutsideAngular(() => {
      this.host.nativeElement.append(element);
      this.syncElement();
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes.required) this.onValidatorChange();
    if (!this.element) return;

    this.zone.runOutsideAngular(() => this.syncElement());
  }

  ngOnDestroy(): void {
    const element = this.element;
    if (!element) return;

    element.removeEventListener('tedditor:change', this.handleChange);
    element.removeEventListener('tedditor:ready', this.handleReady);
    element.removeEventListener('tedditor:selection', this.handleSelection);
    element.removeEventListener('tedditor:focus', this.handleFocus);
    element.removeEventListener('tedditor:blur', this.handleBlur);
    element.remove();
    this.element = null;
  }

  /** The underlying `TedditorEditor` instance, or `null` before mount. */
  getEditor(): TedditorEditor | null {
    return this.element?.getEditor() ?? null;
  }

  /** The host custom element, or `null` before mount. */
  get elementRef(): TedditorElementLike | null {
    return this.element;
  }

  focus(): void {
    this.element?.focus();
  }

  writeValue(value: string | null): void {
    this.value = value ?? '';
    if (!this.element) return;

    this.zone.runOutsideAngular(() => {
      if (this.element && this.element.value !== this.value) this.element.value = this.value ?? '';
    });
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  registerOnValidatorChange(fn: () => void): void {
    this.onValidatorChange = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
    if (this.element) this.element.disabled = isDisabled;
  }

  validate(control: AbstractControl): ValidationErrors | null {
    const value = typeof control.value === 'string' ? control.value : (this.value ?? '');
    if (this.required && isBlankHtml(value)) return { required: true };
    return null;
  }

  private syncElement(): void {
    const element = this.element;
    if (!element) return;

    setOptionalAttribute(element, 'placeholder', this.placeholder);
    setOptionalAttribute(element, 'toolbar', this.toolbar === false ? 'none' : this.toolbar);
    setOptionalAttribute(element, 'theme', this.theme);
    setOptionalAttribute(element, 'aria-label', this.ariaLabel);
    setOptionalAttribute(element, 'name', this.name);
    setOptionalAttribute(element, 'source-mode', this.sourceMode);
    setOptionalAttribute(element, 'source-preview', this.sourcePreview);

    element.readOnly = this.readOnly;
    element.disabled = this.disabled;
    element.required = this.required;

    const value = this.value ?? this.defaultValue;
    if (value != null && element.value !== value) element.value = value;

    const config = { ...this.global.config, ...this.config };
    element.config = Object.keys(config).length > 0 ? config : null;
    element.setFileManager?.(this.fileManager ?? this.global.fileManager ?? null);
  }

  private readonly handleChange = (event: Event): void => {
    const html = (event as CustomEvent<{ html: string }>).detail.html;
    this.value = html;

    this.zone.run(() => {
      this.onChange(html);
      this.valueChange.emit(html);
      this.change.emit(html);
    });
  };

  private readonly handleReady = (event: Event): void => {
    const editor = (event as CustomEvent<{ editor: TedditorEditor }>).detail.editor;
    this.zone.run(() => this.ready.emit(editor));
  };

  private readonly handleSelection = (event: Event): void => {
    const detail = (event as CustomEvent<TedditorSelectionInfo>).detail;
    this.zone.run(() => this.selection.emit(detail));
  };

  private readonly handleFocus = (): void => {
    this.zone.run(() => this.editorFocus.emit());
  };

  private readonly handleBlur = (): void => {
    this.zone.run(() => {
      this.onTouched();
      this.editorBlur.emit();
    });
  };
}
