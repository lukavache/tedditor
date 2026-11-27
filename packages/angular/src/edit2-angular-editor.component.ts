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
import type { Edit2Config } from '@edit2/dom';
import { defineEdit2Element, type Edit2Editor, type Edit2SelectionInfo } from '@edit2/dom';
import type { FileManagerAdapter } from '@edit2/file-manager';

/** Global options supplied through `provideEdit2()`. */
export interface Edit2AngularGlobalConfig {
  /** Options merged into every editor created by the wrapper. */
  config?: Partial<Edit2Config>;
  /** Default upload/browse adapter. Can be overridden per editor. */
  fileManager?: FileManagerAdapter;
}

export const EDIT2_GLOBAL_CONFIG = new InjectionToken<Edit2AngularGlobalConfig>(
  'EDIT2_GLOBAL_CONFIG',
);

interface Edit2ElementLike extends HTMLElement {
  value: string;
  readOnly: boolean;
  disabled: boolean;
  required: boolean;
  config: Partial<Edit2Config> | null;
  getEditor(): Edit2Editor | null;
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
 * Standalone Angular component around `<edit2-editor>`.
 *
 * Implements `ControlValueAccessor` for `ngModel`/reactive forms and a required validator. The
 * editor is created and updated outside Angular's zone so typing does not trigger change detection;
 * form and output notifications re-enter the zone.
 */
@Component({
  selector: 'edit2-angular-editor',
  standalone: true,
  template: '',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => Edit2AngularEditor),
      multi: true,
    },
    {
      provide: NG_VALIDATORS,
      useExisting: forwardRef(() => Edit2AngularEditor),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class Edit2AngularEditor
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
  @Input() config?: Partial<Edit2Config>;
  /** Upload/browse adapter applied through the element property. */
  @Input() fileManager?: FileManagerAdapter;

  @Output() readonly valueChange = new EventEmitter<string>();
  @Output() readonly change = new EventEmitter<string>();
  @Output() readonly ready = new EventEmitter<Edit2Editor>();
  @Output() readonly selection = new EventEmitter<Edit2SelectionInfo>();
  @Output() readonly editorFocus = new EventEmitter<void>();
  @Output() readonly editorBlur = new EventEmitter<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly global = inject(EDIT2_GLOBAL_CONFIG, { optional: true }) ?? {};

  private element: Edit2ElementLike | null = null;
  private disabled = false;
  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};
  private onValidatorChange: () => void = () => {};

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId) || this.element) return;

    defineEdit2Element();
    const element = document.createElement('edit2-editor') as Edit2ElementLike;
    this.element = element;

    element.addEventListener('edit2:change', this.handleChange);
    element.addEventListener('edit2:ready', this.handleReady);
    element.addEventListener('edit2:selection', this.handleSelection);
    element.addEventListener('edit2:focus', this.handleFocus);
    element.addEventListener('edit2:blur', this.handleBlur);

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

    element.removeEventListener('edit2:change', this.handleChange);
    element.removeEventListener('edit2:ready', this.handleReady);
    element.removeEventListener('edit2:selection', this.handleSelection);
    element.removeEventListener('edit2:focus', this.handleFocus);
    element.removeEventListener('edit2:blur', this.handleBlur);
    element.remove();
    this.element = null;
  }

  /** The underlying `Edit2Editor` instance, or `null` before mount. */
  getEditor(): Edit2Editor | null {
    return this.element?.getEditor() ?? null;
  }

  /** The host custom element, or `null` before mount. */
  get elementRef(): Edit2ElementLike | null {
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
    const editor = (event as CustomEvent<{ editor: Edit2Editor }>).detail.editor;
    this.zone.run(() => this.ready.emit(editor));
  };

  private readonly handleSelection = (event: Event): void => {
    const detail = (event as CustomEvent<Edit2SelectionInfo>).detail;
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
