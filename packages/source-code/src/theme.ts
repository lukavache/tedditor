import { EditorView } from '@codemirror/view';

/**
 * CodeMirror theme driven entirely by Tedditor CSS custom properties, so light, dark and host
 * themes all apply without a second theme toggle.
 */
export const tedditorSourceTheme = EditorView.theme({
  '&': {
    height: '100%',
    color: 'var(--td-color-text)',
    fontSize: '0.875rem',
    backgroundColor: 'transparent',
  },
  '.cm-scroller': {
    fontFamily: 'var(--td-font-mono)',
    lineHeight: '1.6',
    overflow: 'auto',
  },
  '.cm-content': {
    padding: 'var(--td-space-4) 0',
    caretColor: 'var(--td-color-primary)',
  },
  '.cm-gutters': {
    color: 'var(--td-color-muted)',
    backgroundColor: 'var(--td-color-surface)',
    border: 'none',
    borderRight: '1px solid var(--td-color-border)',
  },
  '.cm-activeLine': {
    backgroundColor: 'color-mix(in srgb, var(--td-color-primary) 6%, transparent)',
  },
  '.cm-activeLineGutter': {
    color: 'var(--td-color-text)',
    backgroundColor: 'transparent',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection': {
    backgroundColor: 'color-mix(in srgb, var(--td-color-primary) 22%, transparent)',
  },
  '.cm-cursor': {
    borderLeftColor: 'var(--td-color-primary)',
  },
  '.cm-tooltip': {
    color: 'var(--td-color-text)',
    backgroundColor: 'var(--td-color-bg)',
    border: '1px solid var(--td-color-border)',
    borderRadius: 'var(--td-radius-sm)',
    boxShadow: '0 8px 24px rgb(15 23 42 / 12%)',
  },
  '.cm-tooltip-autocomplete ul li[aria-selected]': {
    color: '#ffffff',
    backgroundColor: 'var(--td-color-primary)',
  },
  '.cm-panels': {
    color: 'var(--td-color-text)',
    backgroundColor: 'var(--td-color-surface)',
  },
  '.cm-searchMatch': {
    backgroundColor: 'color-mix(in srgb, var(--td-color-primary) 25%, transparent)',
  },
  '.cm-searchMatch.cm-searchMatch-selected': {
    backgroundColor: 'color-mix(in srgb, var(--td-color-primary) 45%, transparent)',
  },
});
