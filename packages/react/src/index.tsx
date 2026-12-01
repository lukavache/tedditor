import type { TedditorConfig } from '@tedditor/dom';
import {
  defineTedditorElement,
  type TedditorEditor as TedditorEditorInstance,
} from '@tedditor/dom';
import type { FileManagerAdapter } from '@tedditor/file-manager';
import { type CSSProperties, forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

defineTedditorElement();

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'tedditor-editor': {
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

interface TedditorElementLike extends HTMLElement {
  value: string;
  readOnly: boolean;
  config: Partial<TedditorConfig> | null;
  getEditor(): TedditorEditorInstance | null;
  setFileManager?(adapter: FileManagerAdapter | null): void;
}

export interface TedditorEditorHandle {
  getEditor(): TedditorEditorInstance | null;
  focus(): void;
}

export interface TedditorEditorProps {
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
  config?: Partial<TedditorConfig>;
  /** Upload/browse adapter. Applied through the element property, not an attribute. */
  fileManager?: FileManagerAdapter;
  className?: string;
  style?: CSSProperties;
  onChange?: (html: string) => void;
  onReady?: (editor: TedditorEditorInstance) => void;
}

/**
 * Thin React wrapper around `<tedditor-editor>`. It renders the custom element, forwards
 * `tedditor:change`/`tedditor:ready` events as props and keeps `value`/`readOnly` in sync.
 */
export const TedditorEditor = forwardRef<TedditorEditorHandle, TedditorEditorProps>(
  function TedditorEditor(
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
        onReady?.((event as CustomEvent<{ editor: TedditorEditorInstance }>).detail.editor);
      };

      host.addEventListener('tedditor:change', handleChange);
      host.addEventListener('tedditor:ready', handleReady);

      return () => {
        host.removeEventListener('tedditor:change', handleChange);
        host.removeEventListener('tedditor:ready', handleReady);
      };
    }, [onChange, onReady]);

    useEffect(() => {
      const host = hostRef.current as TedditorElementLike | null;
      if (host && value !== undefined && host.value !== value) host.value = value;
    }, [value]);

    useEffect(() => {
      const host = hostRef.current as TedditorElementLike | null;
      if (host) host.readOnly = readOnly;
    }, [readOnly]);

    useEffect(() => {
      const host = hostRef.current as TedditorElementLike | null;
      host?.setFileManager?.(fileManager ?? null);
    }, [fileManager]);

    useEffect(() => {
      const host = hostRef.current as TedditorElementLike | null;
      if (host) host.config = config ?? null;
    }, [config]);

    useImperativeHandle(
      ref,
      () => ({
        getEditor: () => (hostRef.current as TedditorElementLike | null)?.getEditor() ?? null,
        focus: () => hostRef.current?.focus(),
      }),
      [],
    );

    return (
      <tedditor-editor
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
