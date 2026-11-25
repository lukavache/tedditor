import { EditorView } from '@codemirror/view';

/**
 * CodeMirror theme driven entirely by Edit2 CSS custom properties, so light, dark and host
 * themes all apply without a second theme toggle.
 */
export const edit2SourceTheme = EditorView.theme({
  '&': {
    height: '100%',
    color: 'var(--e2-color-text)',
    fontSize: '0.875rem',
    backgroundColor: 'transparent',
  },
  '.cm-scroller': {
    fontFamily: 'var(--e2-font-mono)',
    lineHeight: '1.6',
    overflow: 'auto',
  },
  '.cm-content': {
    padding: 'var(--e2-space-4) 0',
    caretColor: 'var(--e2-color-primary)',
  },
  '.cm-gutters': {
    color: 'var(--e2-color-muted)',
    backgroundColor: 'var(--e2-color-surface)',
    border: 'none',
    borderRight: '1px solid var(--e2-color-border)',
  },
  '.cm-activeLine': {
    backgroundColor: 'color-mix(in srgb, var(--e2-color-primary) 6%, transparent)',
  },
  '.cm-activeLineGutter': {
    color: 'var(--e2-color-text)',
    backgroundColor: 'transparent',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
    backgroundColor: 'color-mix(in srgb, var(--e2-color-primary) 22%, transparent)',
  },
  '.cm-cursor': {
    borderLeftColor: 'var(--e2-color-primary)',
  },
  '.cm-tooltip': {
    color: 'var(--e2-color-text)',
    backgroundColor: 'var(--e2-color-bg)',
    border: '1px solid var(--e2-color-border)',
    borderRadius: 'var(--e2-radius-sm)',
    boxShadow: '0 8px 24px rgb(15 23 42 / 12%)',
  },
  '.cm-tooltip-autocomplete ul li[aria-selected]': {
    color: '#ffffff',
    backgroundColor: 'var(--e2-color-primary)',
  },
  '.cm-panels': {
    color: 'var(--e2-color-text)',
    backgroundColor: 'var(--e2-color-surface)',
  },
  '.cm-searchMatch': {
    backgroundColor: 'color-mix(in srgb, var(--e2-color-primary) 25%, transparent)',
  },
  '.cm-searchMatch.cm-searchMatch-selected': {
    backgroundColor: 'color-mix(in srgb, var(--e2-color-primary) 45%, transparent)',
  },
});
