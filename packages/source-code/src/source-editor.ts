import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  closeBrackets,
  closeBracketsKeymap,
  closeCompletion,
  completionKeymap,
  completionStatus,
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
import { Compartment, EditorState, Prec } from '@codemirror/state';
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
import { abbreviationTracker } from '@emmetio/codemirror6-plugin';
import type { CompletionItem, CompletionList, Hover } from 'vscode-html-languageservice';
import type { Diagnostic } from 'vscode-languageserver-types';
import { formatHtmlAsync } from './format';
import { breakpointBlock, resolveBreakpoints } from './language/breakpoints';
import { cssCompletions, cssDiagnostics, cssHover } from './language/css';
import {
  classAttributeCompletions,
  htmlCompletions,
  htmlDiagnostics,
  htmlHover,
} from './language/html';
import { rangeToOffsets, severityFromDiagnostic } from './language/offsets';
import { themeTokenAt } from './language/tokens';
import { tedditorSourceTheme } from './theme';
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

function createCompletionSource(
  editorOptions: SourceEditorOptions,
): (context: CompletionContext) => CompletionResult | null {
  return (context) => {
    const text = context.state.doc.toString();

    const classCompletion = classAttributeCompletions(text, context.pos);
    if (classCompletion) {
      return {
        from: classCompletion.from,
        options: classCompletion.classes.map((name) => ({ label: name, type: 'property' })),
      };
    }

    const css = cssCompletions(text, context.pos, { breakpoints: editorOptions.breakpoints });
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
  };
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
  const token = themeTokenAt(text, pos);
  if (token) return `${token.name} - ${token.description}`;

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
  host.className = 'td-source-editor';
  const readOnly = new Compartment();

  const topbar = document.createElement('div');
  topbar.className = 'td-source-topbar';

  const title = document.createElement('span');
  title.className = 'td-source-topbar__title';
  title.textContent = 'HTML';

  const warning = document.createElement('p');
  warning.className = 'td-source-warning';
  warning.setAttribute('role', 'status');
  warning.textContent =
    "Some markup isn't supported by the rich text editor and will be removed on apply.";
  warning.hidden = true;

  const spacer = document.createElement('span');
  spacer.className = 'td-source-topbar__spacer';

  const header = document.createElement('div');
  header.className = 'td-source-topbar__plugins';

  const makeButton = (label: string, action: string): HTMLButtonElement => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'td-button';
    button.dataset.sourceAction = action;
    button.textContent = label;
    return button;
  };

  const previewButton = makeButton('Preview', 'preview');
  previewButton.title = 'Toggle the live preview';
  previewButton.setAttribute('aria-pressed', 'true');

  const breakpointButton = makeButton('Breakpoint', 'breakpoint');
  breakpointButton.title = 'Insert a media query block';

  const formatButton = makeButton('Format', 'format');
  formatButton.title = 'Format HTML';

  const cancelButton = makeButton('Cancel', 'cancel');
  cancelButton.title = 'Discard changes (Escape)';

  const applyButton = makeButton('Apply', 'apply');
  applyButton.classList.add('td-button--primary');
  applyButton.title = 'Apply HTML (Mod+Enter)';

  const topbarItems = [formatButton, breakpointButton];
  if (options.preview) topbarItems.unshift(previewButton);
  topbar.append(title, warning, header, spacer, ...topbarItems, cancelButton, applyButton);

  const headerCleanup = options.renderHeader?.(header);

  const editorHost = document.createElement('div');
  editorHost.className = 'td-source-code';

  const body = document.createElement('div');
  body.className = 'td-source-body';
  body.append(editorHost);

  let previewFrame: HTMLIFrameElement | null = null;
  if (options.preview) {
    previewFrame = document.createElement('iframe');
    previewFrame.className = 'td-source-preview';
    previewFrame.title = 'HTML preview';
    previewFrame.setAttribute('sandbox', '');
    body.classList.add('td-source-body--split');
    body.append(previewFrame);
  }

  host.append(topbar, body);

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
    // Escape closes an open completion popup first, then leaves source mode. A plain keymap
    // binding would lose to autocomplete's own Escape handler, so this runs at top precedence.
    Prec.highest(
      EditorView.domEventHandlers({
        keydown(event, view) {
          if (event.key !== 'Escape' || event.altKey || event.ctrlKey || event.metaKey) {
            return false;
          }

          if (completionStatus(view.state) === 'active') {
            closeCompletion(view);
            return true;
          }

          options.onExit?.();
          return true;
        },
      }),
    ),
    autocompletion({ override: [createCompletionSource(options)] }),
    hoverTooltip((view, pos) => {
      const content = hoverTooltipFor(view.state.doc.toString(), pos);
      if (!content) return null;

      return {
        pos,
        create: () => {
          const dom = document.createElement('div');
          dom.className = 'td-source-hover';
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
    tedditorSourceTheme,
    EditorView.lineWrapping,
    EditorView.contentAttributes.of({
      'aria-label': options.ariaLabel ?? 'HTML source',
      spellcheck: 'false',
    }),
    EditorView.updateListener.of((update) => {
      if (!update.docChanged) return;
      options.onChange?.(update.state.doc.toString());
      scheduleWarningCheck();
      schedulePreview();
    }),
    abbreviationTracker(),
    keymap.of([
      {
        key: 'Mod-Enter',
        run: (view) => {
          options.onApply?.(view.state.doc.toString());
          return true;
        },
      },
      {
        key: 'Shift-Alt-f',
        run: () => {
          void formatDocument();
          return true;
        },
      },
      {
        key: 'Shift-Alt-b',
        run: () => {
          insertBreakpoint();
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
    parent: editorHost,
    state: EditorState.create({ doc: options.value, extensions }),
  });

  let destroyed = false;
  let previewTimer: ReturnType<typeof setTimeout> | undefined;

  async function formatDocument(): Promise<void> {
    const current = view.state.doc.toString();
    formatButton.disabled = true;

    try {
      const formatted = await formatHtmlAsync(current);
      if (destroyed || formatted === current) return;

      const selection = view.state.selection.main;
      const length = formatted.length;
      view.dispatch({
        changes: { from: 0, to: current.length, insert: formatted },
        selection: {
          anchor: Math.min(selection.anchor, length),
          head: Math.min(selection.head, length),
        },
      });
    } finally {
      formatButton.disabled = false;
    }
  }

  function insertBreakpoint(): void {
    const width = resolveBreakpoints(options.breakpoints).md;
    const snippet = breakpointBlock(width);
    const { from, to } = view.state.selection.main;
    const cursor = from + snippet.indexOf('\n') + 3;

    view.dispatch({
      changes: { from, to, insert: snippet },
      selection: { anchor: Math.min(cursor, from + snippet.length) },
    });
    view.focus();
  }

  function updatePreview(): void {
    if (!previewFrame) return;

    const html = view.state.doc.toString();
    previewFrame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><style>
      html { color-scheme: light dark; }
      body { margin: 16px; font-family: system-ui, sans-serif; line-height: 1.55; }
      img, video, iframe { max-width: 100%; height: auto; }
      table { border-collapse: collapse; }
      td, th { padding: 4px 8px; }
      pre { white-space: pre-wrap; }
    </style></head><body>${html}</body></html>`;
  }

  function schedulePreview(): void {
    if (!previewFrame) return;
    if (previewTimer !== undefined) clearTimeout(previewTimer);
    previewTimer = setTimeout(updatePreview, 150);
  }

  let warningTimer: ReturnType<typeof setTimeout> | undefined;

  function updateWarning(): void {
    if (!options.checkLossy) return;
    warning.hidden = !options.checkLossy(view.state.doc.toString());
  }

  function scheduleWarningCheck(): void {
    if (!options.checkLossy) return;
    if (warningTimer !== undefined) clearTimeout(warningTimer);
    warningTimer = setTimeout(updateWarning, 250);
  }

  formatButton.addEventListener('click', () => {
    void formatDocument();
  });
  breakpointButton.addEventListener('click', () => insertBreakpoint());
  cancelButton.addEventListener('click', () => options.onExit?.());
  applyButton.addEventListener('click', () => options.onApply?.(view.state.doc.toString()));

  previewButton.addEventListener('click', () => {
    const hidden = body.classList.toggle('td-source-body--preview-hidden');
    previewButton.setAttribute('aria-pressed', hidden ? 'false' : 'true');
  });

  updateWarning();
  updatePreview();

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
    destroy: () => {
      destroyed = true;
      if (warningTimer !== undefined) clearTimeout(warningTimer);
      if (previewTimer !== undefined) clearTimeout(previewTimer);
      headerCleanup?.();
      view.destroy();
    },
  };
}

function readOnlyExtensions(readOnly: boolean) {
  return readOnly ? [EditorState.readOnly.of(true), EditorView.editable.of(false)] : [];
}
