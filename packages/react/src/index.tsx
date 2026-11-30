import type { TadditorConfig } from '@tadditor/dom';
import {
  defineTadditorElement,
  type TadditorEditor as TadditorEditorInstance,
} from '@tadditor/dom';
import type { FileManagerAdapter } from '@tadditor/file-manager';
import { type CSSProperties, forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

defineTadditorElement();

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'tadditor-editor': {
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

interface TadditorElementLike extends HTMLElement {
  value: string;
  readOnly: boolean;
  config: Partial<TadditorConfig> | null;
  getEditor(): TadditorEditorInstance | null;
  setFileManager?(adapter: FileManagerAdapter | null): void;
}

export interface TadditorEditorHandle {
  getEditor(): TadditorEditorInstance | null;
  focus(): void;
}

export interface TadditorEditorProps {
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
  config?: Partial<TadditorConfig>;
  /** Upload/browse adapter. Applied through the element property, not an attribute. */
  fileManager?: FileManagerAdapter;
  className?: string;
  style?: CSSProperties;
  onChange?: (html: string) => void;
  onReady?: (editor: TadditorEditorInstance) => void;
}

/**
 * Thin React wrapper around `<tadditor-editor>`. It renders the custom element, forwards
 * `tadditor:change`/`tadditor:ready` events as props and keeps `value`/`readOnly` in sync.
 */
export const TadditorEditor = forwardRef<TadditorEditorHandle, TadditorEditorProps>(
  function TadditorEditor(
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
        onReady?.((event as CustomEvent<{ editor: TadditorEditorInstance }>).detail.editor);
      };

      host.addEventListener('tadditor:change', handleChange);
      host.addEventListener('tadditor:ready', handleReady);

      return () => {
        host.removeEventListener('tadditor:change', handleChange);
        host.removeEventListener('tadditor:ready', handleReady);
      };
    }, [onChange, onReady]);

    useEffect(() => {
      const host = hostRef.current as TadditorElementLike | null;
      if (host && value !== undefined && host.value !== value) host.value = value;
    }, [value]);

    useEffect(() => {
      const host = hostRef.current as TadditorElementLike | null;
      if (host) host.readOnly = readOnly;
    }, [readOnly]);

    useEffect(() => {
      const host = hostRef.current as TadditorElementLike | null;
      host?.setFileManager?.(fileManager ?? null);
    }, [fileManager]);

    useEffect(() => {
      const host = hostRef.current as TadditorElementLike | null;
      if (host) host.config = config ?? null;
    }, [config]);

    useImperativeHandle(
      ref,
      () => ({
        getEditor: () => (hostRef.current as TadditorElementLike | null)?.getEditor() ?? null,
        focus: () => hostRef.current?.focus(),
      }),
      [],
    );

    return (
      <tadditor-editor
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
  },
);
