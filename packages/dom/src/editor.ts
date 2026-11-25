import {
  type ChangePayload,
  commands,
  createEditorState,
  type InsertTableOptions,
  parseHtml,
  type SpacingValue,
  serializeHtml,
} from '@edit2/core';
import type { SourceEditor } from '@edit2/source-code';
import type { EditorState, Plugin, Transaction } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { createPlaceholderPlugin } from './placeholder';
import {
  createToolbar,
  type Toolbar,
  type ToolbarCommand,
  type ToolbarItem,
  toolbarPresets,
} from './toolbar';

export interface Edit2Config {
  target: Element | string;
  content?: string;
  toolbar?: ToolbarItem[] | keyof typeof toolbarPresets | false;
  theme?: 'light' | 'dark' | 'auto';
  readOnly?: boolean;
  placeholder?: string;
  autofocus?: boolean;
  /** Accessible name for the editable region. */
  ariaLabel?: string;
  /** Show the source-mode toggle in the toolbar. Defaults to true. */
  sourceMode?: boolean;
  onChange?: (payload: ChangePayload) => void;
  onReady?: (editor: Edit2Editor) => void;
}

function resolveTarget(target: Element | string): Element {
  if (typeof target !== 'string') return target;

  const element = document.querySelector(target);
  if (!element) {
    throw new Error(`Edit2: target "${target}" was not found.`);
  }

  return element;
}

function resolveToolbar(toolbar: Edit2Config['toolbar']): ToolbarItem[] | null {
  if (toolbar === false) return null;
  if (Array.isArray(toolbar)) return toolbar;
  return toolbarPresets[toolbar ?? 'full'];
}

export class Edit2Editor {
  readonly view: EditorView;
  readonly root: HTMLElement;
  readonly toolbar: Toolbar | null;

  private readonly options: Edit2Config;
  private readonly content: HTMLElement;
  private readOnly: boolean;
  private sourceContainer: HTMLElement | null = null;
  private sourceEditor: SourceEditor | null = null;
  private sourcePending = false;
  private destroyed = false;

  constructor(config: Edit2Config) {
    const target = resolveTarget(config.target);
    const initialHtml = config.content ?? target.innerHTML;

    this.options = config;
    this.readOnly = config.readOnly ?? false;

    this.root = document.createElement('div');
    this.root.className = 'e2-editor';
    this.root.dataset.theme = config.theme ?? 'light';

    const resolved = resolveToolbar(config.toolbar);
    const items =
      resolved && config.sourceMode === false
        ? resolved.filter((item) => item !== 'source')
        : resolved;
    this.toolbar = items ? createToolbar(this, items) : null;
    if (this.toolbar) this.root.append(this.toolbar.element);

    const content = document.createElement('div');
    content.className = 'e2-content';
    this.content = content;
    this.root.append(content);

    target.replaceChildren(this.root);

    const plugins: Plugin[] = [];
    if (config.placeholder) plugins.push(createPlaceholderPlugin(config.placeholder));

    this.view = new EditorView(content, {
      state: createEditorState(initialHtml, plugins),
      editable: () => !this.readOnly,
      dispatchTransaction: this.dispatchTransaction,
      attributes: {
        class: 'e2-prosemirror ProseMirror',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': config.ariaLabel ?? 'Rich text editor',
      },
    });

    this.toolbar?.update();

    if (config.autofocus) {
      requestAnimationFrame(() => this.view.focus());
    }

    config.onReady?.(this);
  }

  get state(): EditorState {
    return this.view.state;
  }

  get isSourceMode(): boolean {
    return this.sourceEditor !== null;
  }

  getHTML(): string {
    if (this.sourceEditor) return this.sourceEditor.getValue();
    return serializeHtml(this.view.state.doc);
  }

  getJSON(): Record<string, unknown> {
    return this.view.state.doc.toJSON() as Record<string, unknown>;
  }

  setHTML(html: string): void {
    if (this.sourceEditor) {
      this.sourceEditor.setValue(html);
      return;
    }

    const doc = parseHtml(html);
    const transaction = this.view.state.tr.replaceWith(
      0,
      this.view.state.doc.content.size,
      doc.content,
    );
    this.view.dispatch(transaction);
  }

  setReadOnly(readOnly: boolean): void {
    this.readOnly = readOnly;
    this.view.setProps({ editable: () => !this.readOnly });
    this.sourceEditor?.setReadOnly(readOnly);
  }

  /** Sets a spacing token on the selected blocks, or `null` to reset. */
  setSpacing(spacing: SpacingValue | null): boolean {
    const { state, view } = this;
    const handled = commands.setSpacing(spacing)(state, view.dispatch, view);
    view.focus();
    return handled;
  }

  getSpacing(): SpacingValue | null {
    return commands.getSpacing(this.view.state);
  }

  insertTable(options?: InsertTableOptions): boolean {
    const { state, view } = this;
    const handled = commands.insertTable(options)(state, view.dispatch, view);
    view.focus();
    return handled;
  }

  /**
   * Toggles source mode. The CodeMirror editor is loaded on demand, so it is not part of the
   * initial bundle. Returns the resulting state.
   */
  async toggleSourceMode(force?: boolean): Promise<boolean> {
    const next = force ?? !this.isSourceMode;
    if (this.destroyed || this.sourcePending || next === this.isSourceMode) {
      return this.isSourceMode;
    }

    if (!next) {
      this.applySourceMode();
      return false;
    }

    this.sourcePending = true;
    this.toolbar?.update(this.isSourceMode);

    try {
      const { createSourceEditor, formatHtml } = await import('@edit2/source-code');
      if (this.destroyed) return false;

      const container = document.createElement('div');
      container.className = 'e2-source';

      const editor = createSourceEditor({
        value: formatHtml(this.getHTML()),
        ariaLabel: `${this.options.ariaLabel ?? 'Rich text editor'} HTML source`,
        readOnly: this.readOnly,
        onChange: (value) => {
          this.options.onChange?.({ html: value, json: this.getJSON() });
        },
        onApply: () => {
          void this.toggleSourceMode(false);
        },
        onExit: () => {
          void this.toggleSourceMode(false);
        },
      });

      container.append(editor.element);
      this.content.after(container);

      this.sourceContainer = container;
      this.sourceEditor = editor;
      this.content.hidden = true;
      this.root.classList.add('e2-editor--source');

      editor.focus();
      return true;
    } finally {
      this.sourcePending = false;
      this.toolbar?.update(this.isSourceMode);
    }
  }

  private applySourceMode(): void {
    const editor = this.sourceEditor;
    const container = this.sourceContainer;
    const value = editor?.getValue();

    editor?.destroy();
    container?.remove();
    this.sourceEditor = null;
    this.sourceContainer = null;
    this.content.hidden = false;
    this.root.classList.remove('e2-editor--source');

    if (value != null) {
      const nextHtml = serializeHtml(parseHtml(value));
      if (nextHtml !== serializeHtml(this.view.state.doc)) this.setHTML(value);
    }

    this.toolbar?.update(false);
    this.view.focus();
  }

  focus(): void {
    if (this.sourceEditor) {
      this.sourceEditor.focus();
      return;
    }

    this.view.focus();
  }

  run(command: ToolbarCommand): boolean {
    const handled = this.execute(command);
    this.focus();
    return handled;
  }

  destroy(): void {
    this.destroyed = true;
    this.sourceEditor?.destroy();
    this.sourceContainer?.remove();
    this.sourceEditor = null;
    this.sourceContainer = null;
    this.toolbar?.destroy();
    this.view.destroy();
    this.root.remove();
  }

  private dispatchTransaction = (transaction: Transaction) => {
    const state = this.view.state.apply(transaction);
    this.view.updateState(state);
    this.toolbar?.update(this.isSourceMode);

    if (transaction.docChanged) {
      this.options.onChange?.({
        html: this.getHTML(),
        json: this.getJSON(),
      });
    }
  };

  private execute(command: ToolbarCommand): boolean {
    if (this.isSourceMode && command !== 'source') return false;

    const state = this.view.state;
    const dispatch = this.view.dispatch;
    const view = this.view;

    switch (command) {
      case 'bold':
        return commands.toggleBold(state, dispatch, view);
      case 'italic':
        return commands.toggleItalic(state, dispatch, view);
      case 'underline':
        return commands.toggleUnderline(state, dispatch, view);
      case 'strike':
        return commands.toggleStrikethrough(state, dispatch, view);
      case 'code':
        return commands.toggleCode(state, dispatch, view);
      case 'paragraph':
        return commands.setParagraph(state, dispatch, view);
      case 'h1':
        return commands.setHeading(1)(state, dispatch, view);
      case 'h2':
        return commands.setHeading(2)(state, dispatch, view);
      case 'h3':
        return commands.setHeading(3)(state, dispatch, view);
      case 'bulletList':
        return commands.toggleBulletList(state, dispatch, view);
      case 'orderedList':
        return commands.toggleOrderedList(state, dispatch, view);
      case 'blockquote':
        return commands.toggleBlockquote(state, dispatch, view);
      case 'table':
        return commands.insertTable()(state, dispatch, view);
      case 'addRow':
        return commands.tableAddRowAfter(state, dispatch, view);
      case 'addColumn':
        return commands.tableAddColumnAfter(state, dispatch, view);
      case 'deleteRow':
        return commands.tableDeleteRow(state, dispatch, view);
      case 'deleteColumn':
        return commands.tableDeleteColumn(state, dispatch, view);
      case 'mergeCells':
        return commands.tableMergeCells(state, dispatch, view);
      case 'deleteTable':
        return commands.tableDelete(state, dispatch, view);
      case 'source':
        void this.toggleSourceMode();
        return true;
      case 'undo':
        return commands.undoCommand(state, dispatch, view);
      case 'redo':
        return commands.redoCommand(state, dispatch, view);
    }
  }
}

export function createEditor(config: Edit2Config): Edit2Editor {
  return new Edit2Editor(config);
}
