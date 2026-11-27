import type { Edit2Config } from '@edit2/dom';
import { defineEdit2Element, type Edit2Editor as Edit2EditorInstance } from '@edit2/dom';
import type { FileManagerAdapter } from '@edit2/file-manager';
import { type CSSProperties, forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

defineEdit2Element();

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'edit2-editor': {
        ref?: import('react').Ref<HTMLElement>;
        className?: string;
        style?: import('react').CSSProperties;
        name?: string;
        value?: string;
        placeholder?: string;
        toolbar?: string;
        theme?: string;
        readonly?: string;
        'source-mode'?: string;
        'source-preview'?: string;
        'aria-label'?: string;
      };
    }
  }
}

interface Edit2ElementLike extends HTMLElement {
  value: string;
  readOnly: boolean;
  config: Partial<Edit2Config> | null;
  getEditor(): Edit2EditorInstance | null;
  setFileManager?(adapter: FileManagerAdapter | null): void;
}

export interface Edit2EditorHandle {
  getEditor(): Edit2EditorInstance | null;
  focus(): void;
}

export interface Edit2EditorProps {
  /** Controlled HTML value. Updates the editor when it changes. */
  value?: string;
  /** Initial HTML when the editor is uncontrolled. */
  defaultValue?: string;
  placeholder?: string;
  toolbar?: 'full' | 'minimal' | false;
  theme?: 'light' | 'dark' | 'auto';
  readOnly?: boolean;
  sourceMode?: boolean;
  sourcePreview?: boolean;
  ariaLabel?: string;
  name?: string;
  /** Extra options applied through the element's `config` property. */
  config?: Partial<Edit2Config>;
  /** Upload/browse adapter. Applied through the element property, not an attribute. */
  fileManager?: FileManagerAdapter;
  className?: string;
  style?: CSSProperties;
  onChange?: (html: string) => void;
  onReady?: (editor: Edit2EditorInstance) => void;
}

/**
 * Thin React wrapper around `<edit2-editor>`. It renders the custom element, forwards
 * `edit2:change`/`edit2:ready` events as props and keeps `value`/`readOnly` in sync.
 */
export const Edit2Editor = forwardRef<Edit2EditorHandle, Edit2EditorProps>(function Edit2Editor(
  {
    value,
    defaultValue,
    placeholder,
    toolbar = 'full',
    theme,
    readOnly = false,
    sourceMode,
    sourcePreview,
    ariaLabel,
    name,
    config,
    fileManager,
    className,
    style,
    onChange,
    onReady,
  },
  ref,
) {
  const hostRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const handleChange = (event: Event) => {
      onChange?.((event as CustomEvent<{ html: string }>).detail.html);
    };
    const handleReady = (event: Event) => {
      onReady?.((event as CustomEvent<{ editor: Edit2EditorInstance }>).detail.editor);
    };

    host.addEventListener('edit2:change', handleChange);
    host.addEventListener('edit2:ready', handleReady);

    return () => {
      host.removeEventListener('edit2:change', handleChange);
      host.removeEventListener('edit2:ready', handleReady);
    };
  }, [onChange, onReady]);

  useEffect(() => {
    const host = hostRef.current as Edit2ElementLike | null;
    if (host && value !== undefined && host.value !== value) host.value = value;
  }, [value]);

  useEffect(() => {
    const host = hostRef.current as Edit2ElementLike | null;
    if (host) host.readOnly = readOnly;
  }, [readOnly]);

  useEffect(() => {
    const host = hostRef.current as Edit2ElementLike | null;
    host?.setFileManager?.(fileManager ?? null);
  }, [fileManager]);

  useEffect(() => {
    const host = hostRef.current as Edit2ElementLike | null;
    if (host) host.config = config ?? null;
  }, [config]);

  useImperativeHandle(
    ref,
    () => ({
      getEditor: () => (hostRef.current as Edit2ElementLike | null)?.getEditor() ?? null,
      focus: () => hostRef.current?.focus(),
    }),
    [],
  );

  return (
    <edit2-editor
      ref={hostRef}
      className={className}
      style={style}
      name={name}
      value={value ?? defaultValue}
      placeholder={placeholder}
      toolbar={toolbar === false ? 'none' : toolbar}
      theme={theme}
      readonly={readOnly ? '' : undefined}
      source-mode={sourceMode === false ? 'false' : undefined}
      source-preview={sourcePreview ? 'true' : undefined}
      aria-label={ariaLabel}
    />
  );
});
