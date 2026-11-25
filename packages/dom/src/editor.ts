import {
  type ChangePayload,
  commands,
  createEditorState,
  type InsertTableOptions,
  parseHtml,
  type SpacingValue,
  serializeHtml,
} from '@edit2/core';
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
  private readOnly: boolean;

  constructor(config: Edit2Config) {
    const target = resolveTarget(config.target);
    const initialHtml = config.content ?? target.innerHTML;

    this.options = config;
    this.readOnly = config.readOnly ?? false;

    this.root = document.createElement('div');
    this.root.className = 'e2-editor';
    this.root.dataset.theme = config.theme ?? 'light';

    const items = resolveToolbar(config.toolbar);
    this.toolbar = items ? createToolbar(this, items) : null;
    if (this.toolbar) this.root.append(this.toolbar.element);

    const content = document.createElement('div');
    content.className = 'e2-content';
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

  getHTML(): string {
    return serializeHtml(this.view.state.doc);
  }

  getJSON(): Record<string, unknown> {
    return this.view.state.doc.toJSON() as Record<string, unknown>;
  }

  setHTML(html: string): void {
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

  focus(): void {
    this.view.focus();
  }

  run(command: ToolbarCommand): boolean {
    const handled = this.execute(command);
    this.view.focus();
    return handled;
  }

  destroy(): void {
    this.toolbar?.destroy();
    this.view.destroy();
    this.root.remove();
  }

  private dispatchTransaction = (transaction: Transaction) => {
    const state = this.view.state.apply(transaction);
    this.view.updateState(state);
    this.toolbar?.update();

    if (transaction.docChanged) {
      this.options.onChange?.({
        html: this.getHTML(),
        json: this.getJSON(),
      });
    }
  };

  private execute(command: ToolbarCommand): boolean {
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
