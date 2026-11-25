import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  closeBrackets,
  closeBracketsKeymap,
  completionKeymap,
} from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { html } from '@codemirror/lang-html';
import {
  bracketMatching,
  defaultHighlightStyle,
  foldGutter,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import { linter, lintGutter } from '@codemirror/lint';
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search';
import { Compartment, EditorState } from '@codemirror/state';
import {
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  hoverTooltip,
  keymap,
  lineNumbers,
  rectangularSelection,
} from '@codemirror/view';
import type { CompletionItem, CompletionList, Hover } from 'vscode-html-languageservice';
import type { Diagnostic } from 'vscode-languageserver-types';
import { cssCompletions, cssDiagnostics, cssHover } from './language/css';
import { htmlCompletions, htmlDiagnostics, htmlHover } from './language/html';
import { rangeToOffsets, severityFromDiagnostic } from './language/offsets';
import { edit2SourceTheme } from './theme';
import type { SourceEditor, SourceEditorOptions } from './types';

function documentation(item: CompletionItem): string | undefined {
  const docs = item.documentation;
  if (!docs) return undefined;
  return typeof docs === 'string' ? docs : docs.value;
}

function completionType(kind: number | undefined): Completion['type'] {
  // vscode CompletionItemKind values; only the ones the HTML/CSS services emit matter here.
  switch (kind) {
    case 2:
    case 3:
      return 'function';
    case 5:
      return 'variable';
    case 6:
      return 'class';
    case 9:
      return 'property';
    case 10:
      return 'enum';
    case 13:
      return 'keyword';
    case 14:
      return 'text';
    case 20:
      return 'constant';
    case 21:
      return 'constant';
    case 22:
      return 'namespace';
    default:
      return 'property';
  }
}

function toCompletionResult(
  list: CompletionList,
  rangeText: string,
  baseOffset: number,
  context: CompletionContext,
): CompletionResult | null {
  if (list.items.length === 0) return null;

  let from = context.pos;
  const options: Completion[] = [];

  for (const item of list.items) {
    const edit = item.textEdit;
    const range = edit ? ('range' in edit ? edit.range : edit.replace) : null;

    if (range) {
      const { from: start } = rangeToOffsets(rangeText, range);
      from = Math.min(from, baseOffset + start);
    }

    options.push({
      label: item.label,
      detail: item.detail,
      info: documentation(item),
      apply: edit?.newText ?? item.insertText,
      type: completionType(item.kind),
    });
  }

  return { from: Math.min(from, context.pos), options };
}

function completionSource(context: CompletionContext): CompletionResult | null {
  const text = context.state.doc.toString();

  const css = cssCompletions(text, context.pos);
  if (css && css.items.length > 0) {
    const block = text.slice(css.offsetBase);
    return toCompletionResult(
      { items: css.items, isIncomplete: css.isIncomplete },
      block,
      css.offsetBase,
      context,
    );
  }

  const html = htmlCompletions(text, context.pos);
  if (!html) return null;

  return toCompletionResult(html, text, 0, context);
}

function hoverContent(hover: Hover): string {
  const contents = hover.contents;

  if (typeof contents === 'string') return contents;
  if (Array.isArray(contents)) {
    return contents
      .map((part) => (typeof part === 'string' ? part : part.value))
      .filter(Boolean)
      .join('\n\n');
  }

  return contents.value;
}

function hoverTooltipFor(text: string, pos: number): string | null {
  const style = cssHover(text, pos);
  if (style) {
    const content = hoverContent(style);
    if (content) return content;
  }

  const markup = htmlHover(text, pos);
  if (!markup) return null;

  const content = hoverContent(markup);
  return content || null;
}

function toCmDiagnostic(text: string, diagnostic: Diagnostic) {
  const { from, to } = rangeToOffsets(text, diagnostic.range);
  const message =
    typeof diagnostic.message === 'string' ? diagnostic.message : diagnostic.message.value;

  return {
    from,
    to: Math.max(from, to),
    severity: severityFromDiagnostic(diagnostic),
    message,
    source: diagnostic.source,
  };
}

function diagnosticsSource(view: EditorView) {
  const text = view.state.doc.toString();
  return [
    ...htmlDiagnostics(text).map((diagnostic) => toCmDiagnostic(text, diagnostic)),
    ...cssDiagnostics(text).map((diagnostic) => toCmDiagnostic(text, diagnostic)),
  ];
}

export function createSourceEditor(options: SourceEditorOptions): SourceEditor {
  const host = document.createElement('div');
  host.className = 'e2-source-editor';
  const readOnly = new Compartment();

  const extensions = [
    lineNumbers(),
    highlightActiveLineGutter(),
    highlightActiveLine(),
    history(),
    drawSelection(),
    dropCursor(),
    indentOnInput(),
    bracketMatching(),
    foldGutter(),
    rectangularSelection(),
    highlightSelectionMatches(),
    closeBrackets(),
    autocompletion({ override: [completionSource] }),
    hoverTooltip((view, pos) => {
      const content = hoverTooltipFor(view.state.doc.toString(), pos);
      if (!content) return null;

      return {
        pos,
        create: () => {
          const dom = document.createElement('div');
          dom.className = 'e2-source-hover';
          dom.textContent = content;
          return { dom };
        },
      };
    }),
    linter(diagnosticsSource, { delay: 400 }),
    lintGutter(),
    search({ top: true }),
    html({ autoCloseTags: true, matchClosingTags: true }),
    syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
    edit2SourceTheme,
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({
      'aria-label': options.ariaLabel ?? 'HTML source',
      spellcheck: 'false',
    }),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) options.onChange?.(update.state.doc.toString());
    }),
    keymap.of([
      {
        key: 'Mod-Enter',
        run: (view) => {
          options.onApply?.(view.state.doc.toString());
          return true;
        },
      },
      {
        key: 'Escape',
        run: () => {
          options.onExit?.();
          return true;
        },
      },
      ...closeBracketsKeymap,
      ...completionKeymap,
      ...searchKeymap,
      ...historyKeymap,
      ...defaultKeymap,
      indentWithTab,
    ]),
    readOnly.of(readOnlyExtensions(options.readOnly === true)),
  ];

  const view = new EditorView({
    parent: host,
    state: EditorState.create({ doc: options.value, extensions }),
  });

  return {
    element: host,
    getValue: () => view.state.doc.toString(),
    setValue: (value) => {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: value },
      });
    },
    setReadOnly: (value) => {
      view.dispatch({ effects: readOnly.reconfigure(readOnlyExtensions(value)) });
    },
    focus: () => view.focus(),
    destroy: () => view.destroy(),
  };
}

function readOnlyExtensions(readOnly: boolean) {
  return readOnly ? [EditorState.readOnly.of(true), EditorView.editable.of(false)] : [];
}
