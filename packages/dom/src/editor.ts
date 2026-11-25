import {
  type AlignmentValue,
  type ChangePayload,
  type ColorValue,
  commands,
  createEditorState,
  type Edit2Error,
  type ImageOptions,
  type InsertTableOptions,
  isSafeUrl,
  type LinkAttrs,
  type LinkOptions,
  parseHtml,
  type SpacingValue,
  serializeHtml,
} from '@edit2/core';
import {
  assertFileManagerAdapter,
  createFilePicker,
  type FileManagerAdapter,
  FileManagerError,
  type FilePicker,
  readFileAsDataUrl,
  stripFileExtension,
} from '@edit2/file-manager';
import type { SourceEditor } from '@edit2/source-code';
import { Fragment, Slice } from 'prosemirror-model';
import {
  type EditorState,
  NodeSelection,
  type Plugin,
  Selection,
  type Transaction,
} from 'prosemirror-state';
import { dropPoint } from 'prosemirror-transform';
import { EditorView } from 'prosemirror-view';
import { createBubbleMenuPlugin } from './bubble-menu';
import { createImageNodeView } from './image-view';
import { createLinkDialog, type LinkDialogHandle } from './link-dialog';
import { createPlaceholderPlugin } from './placeholder';
import { createTaskItemNodeView } from './task-item-view';
import {
  createToolbar,
  isCommandActive,
  type Toolbar,
  type ToolbarCommand,
  type ToolbarItem,
  toolbarPresets,
} from './toolbar';

export interface Edit2SelectionInfo {
  from: number;
  to: number;
  empty: boolean;
}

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
  /** Show a compact formatting menu next to text selections. Defaults to true. */
  bubbleMenu?: boolean;
  /** Upload/browse adapter for images and attachments. Without one, images are inlined as data URLs. */
  fileManager?: FileManagerAdapter;
  onChange?: (payload: ChangePayload) => void;
  onSelection?: (selection: Edit2SelectionInfo) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onReady?: (editor: Edit2Editor) => void;
  onError?: (error: Edit2Error) => void;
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

function createUploadId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `upload-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function imageFiles(files: FileList | null | undefined): File[] {
  if (!files) return [];
  return Array.from(files).filter((file) => file.type.startsWith('image/'));
}

function isCopyDrag(event: DragEvent): boolean {
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform ?? '');
  return isMac ? event.altKey : event.ctrlKey;
}

function toEdit2Error(error: unknown): Edit2Error {
  if (error instanceof Error) return error as Edit2Error;

  const wrapped = new Error(String(error)) as Edit2Error;
  wrapped.code = 'image-upload-failed';
  return wrapped;
}

export class Edit2Editor {
  readonly view: EditorView;
  readonly root: HTMLElement;
  readonly toolbar: Toolbar | null;

  private readonly options: Edit2Config;
  private readonly content: HTMLElement;
  private readonly imagePicker: FilePicker;
  private fileManager: FileManagerAdapter | null;
  private readOnly: boolean;
  private sourceContainer: HTMLElement | null = null;
  private sourceEditor: SourceEditor | null = null;
  private sourcePending = false;
  private draggedImage: { pos: number } | null = null;
  private linkDialog: LinkDialogHandle | null = null;
  private shiftPressed = false;
  private destroyed = false;

  constructor(config: Edit2Config) {
    const target = resolveTarget(config.target);
    const initialHtml = config.content ?? target.innerHTML;

    this.options = config;
    this.readOnly = config.readOnly ?? false;
    if (config.fileManager) assertFileManagerAdapter(config.fileManager);
    this.fileManager = config.fileManager ?? null;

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

    this.imagePicker = createFilePicker({ accept: 'image/*' });
    this.root.append(this.imagePicker.element);

    const content = document.createElement('div');
    content.className = 'e2-content';
    this.content = content;
    this.root.append(content);

    target.replaceChildren(this.root);

    const plugins: Plugin[] = [];
    if (config.placeholder) plugins.push(createPlaceholderPlugin(config.placeholder));
    if (config.bubbleMenu !== false) {
      plugins.push(
        createBubbleMenuPlugin({
          root: this.root,
          isEnabled: () => !this.readOnly && !this.isSourceMode,
          onCommand: (command) => {
            this.run(command);
          },
        }),
      );
    }

    this.view = new EditorView(content, {
      state: createEditorState(initialHtml, plugins),
      editable: () => !this.readOnly,
      dispatchTransaction: this.dispatchTransaction,
      handleDOMEvents: {
        drop: this.handleDrop,
        paste: this.handlePaste,
        keydown: (_view, event) => {
          this.shiftPressed = event.shiftKey;
          return false;
        },
        keyup: (_view, event) => {
          this.shiftPressed = event.shiftKey;
          return false;
        },
        focus: () => {
          this.options.onFocus?.();
          return false;
        },
        blur: () => {
          this.options.onBlur?.();
          return false;
        },
      },
      nodeViews: {
        image: (node, editorView, getPos) =>
          createImageNodeView(node, editorView, getPos, {
            onDragStart: (pos) => {
              this.draggedImage = { pos };
            },
            onDragEnd: () => {
              this.draggedImage = null;
            },
          }),
        task_item: (node, editorView, getPos) => createTaskItemNodeView(node, editorView, getPos),
      },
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

  get isReadOnly(): boolean {
    return this.readOnly;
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
    this.view.dispatch(this.view.state.tr);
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

  /** Sets horizontal alignment on the selected blocks, or `null` to reset. */
  setAlignment(alignment: AlignmentValue | null): boolean {
    const { state, view } = this;
    const handled = commands.setAlignment(alignment)(state, view.dispatch, view);
    view.focus();
    return handled;
  }

  getAlignment(): AlignmentValue | null {
    return commands.getAlignment(this.view.state);
  }

  /** Applies a named text color, or removes it when passed `null`. */
  setColor(color: ColorValue | null): boolean {
    const { state, view } = this;
    const handled = commands.setTextColor(color)(state, view.dispatch, view);
    view.focus();
    return handled;
  }

  getColor(): ColorValue | null {
    return commands.getTextColor(this.view.state);
  }

  /** Applies a named highlight color, or removes it when passed `null`. */
  setHighlight(color: ColorValue | null): boolean {
    const { state, view } = this;
    const handled = commands.setHighlight(color)(state, view.dispatch, view);
    view.focus();
    return handled;
  }

  getHighlight(): ColorValue | null {
    return commands.getHighlight(this.view.state);
  }

  /** Adds or replaces a link on the selection. Unsafe URLs are rejected. */
  setLink(options: LinkOptions): boolean {
    const { state, view } = this;
    const handled = commands.setLink(options)(state, view.dispatch, view);
    if (handled) view.focus();
    return handled;
  }

  removeLink(): boolean {
    const { state, view } = this;
    const handled = commands.removeLink(state, view.dispatch, view);
    view.focus();
    return handled;
  }

  getLink(): LinkAttrs | null {
    return commands.getLink(this.view.state);
  }

  /** Opens the non-modal link editor for the current selection. */
  openLinkDialog(): void {
    if (this.readOnly || this.isSourceMode) return;

    this.linkDialog?.destroy();

    const { state } = this.view;
    const { from, to, empty } = state.selection;
    const selectionText = empty ? '' : state.doc.textBetween(from, to, ' ');

    this.linkDialog = createLinkDialog(this.root, {
      initial: commands.getLink(state),
      selectionText,
      hasSelection: !empty,
      onApply: (values) => {
        if (!isSafeUrl(values.href)) {
          return 'Enter a valid http(s), mailto: or tel: URL.';
        }

        const target = values.target ? '_blank' : null;
        const handled = commands.setLink({
          href: values.href,
          title: values.title || null,
          target,
          rel: target ? 'noopener noreferrer' : null,
          text: values.text || null,
        })(this.view.state, this.view.dispatch, this.view);

        if (!handled) return 'This link could not be applied here.';
        this.view.focus();
        return null;
      },
      onRemove: () => this.removeLink(),
    });

    this.linkDialog.open();
  }

  /** Turns the selection into a task list, or removes an existing task list. */
  toggleTaskList(): boolean {
    const { state, view } = this;
    const handled = commands.toggleTaskList(state, view.dispatch, view);
    if (handled) view.focus();
    return handled;
  }

  clearFormatting(): boolean {
    const { state, view } = this;
    const handled = commands.clearFormatting(state, view.dispatch, view);
    if (handled) view.focus();
    return handled;
  }

  /** Returns the current selection as serializable offsets. */
  getSelection(): Edit2SelectionInfo {
    const { from, to, empty } = this.view.state.selection;
    return { from, to, empty };
  }

  insertTable(options?: InsertTableOptions): boolean {
    const { state, view } = this;
    const handled = commands.insertTable(options)(state, view.dispatch, view);
    view.focus();
    return handled;
  }

  /** Replaces the image adapter, for example after an async upload client is ready. */
  setFileManager(adapter: FileManagerAdapter | null | false): void {
    if (adapter) assertFileManagerAdapter(adapter);
    this.fileManager = adapter || null;
  }

  /** Inserts an image directly, for example from a URL field in the host UI. */
  insertImage(options: ImageOptions): boolean {
    if (this.isSourceMode) return false;

    const { state, view } = this;
    const handled = commands.insertImage(options)(state, view.dispatch, view);
    if (handled) view.focus();
    return handled;
  }

  /** Opens the image picker and inserts the chosen files. */
  async pickImage(): Promise<void> {
    if (this.readOnly || this.isSourceMode) return;

    const files = await this.imagePicker.open();
    for (const file of files) {
      await this.insertImageFile(file);
    }
  }

  /**
   * Inserts a local preview immediately, then swaps it for the stored URL once the file manager
   * finishes. Without an adapter the image is inlined as a data URL.
   */
  async insertImageFile(file: File): Promise<boolean> {
    if (this.destroyed || this.readOnly || this.isSourceMode) return false;

    if (!file.type.startsWith('image/')) {
      this.reportError(
        new FileManagerError('upload-failed', `Edit2: "${file.name}" is not an image.`),
      );
      return false;
    }

    const previewUrl = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null;
    const uploadId = createUploadId();
    let inserted = false;

    if (previewUrl) {
      inserted = commands.insertImage({
        src: previewUrl,
        alt: stripFileExtension(file.name),
        uploadId,
      })(this.view.state, this.view.dispatch, this.view);
    }

    this.emitUpload('edit2:upload-start', { file, uploadId });

    try {
      const attrs = await this.uploadImage(file, uploadId);

      if (inserted) {
        commands.updateImage({ ...attrs, uploadId: null }, uploadId)(
          this.view.state,
          this.view.dispatch,
          this.view,
        );
      } else {
        commands.insertImage(attrs)(this.view.state, this.view.dispatch, this.view);
      }

      this.emitUpload('edit2:upload-success', { file, uploadId });
      return true;
    } catch (error) {
      if (inserted) {
        commands.removeImage(uploadId)(this.view.state, this.view.dispatch, this.view);
      }

      this.reportError(toEdit2Error(error));
      this.emitUpload('edit2:upload-error', { file, uploadId, error });
      return false;
    } finally {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    }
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
    if (this.readOnly && command !== 'source') return false;
    const handled = this.execute(command);
    if (command !== 'link') this.focus();
    return handled;
  }

  /** Tests whether a command can run against the current state without changing it. */
  can(command: ToolbarCommand): boolean {
    if (this.readOnly && command !== 'source') return false;
    if (this.isSourceMode && command !== 'source') return false;
    return this.execute(command, false);
  }

  /** Reports whether a command's mark or block type is active at the selection. */
  isActive(command: ToolbarCommand): boolean {
    if (command === 'source') return this.isSourceMode;
    return isCommandActive(this.view.state, command);
  }

  destroy(): void {
    this.destroyed = true;
    this.linkDialog?.destroy();
    this.linkDialog = null;
    this.sourceEditor?.destroy();
    this.sourceContainer?.remove();
    this.sourceEditor = null;
    this.sourceContainer = null;
    this.toolbar?.destroy();
    this.view.destroy();
    this.root.remove();
  }

  private async uploadImage(file: File, uploadId: string): Promise<ImageOptions> {
    const adapter = this.fileManager;

    if (!adapter?.upload) {
      return { src: await readFileAsDataUrl(file) };
    }

    const item = await adapter.upload(file, {
      onProgress: (progress) => {
        this.emitUpload('edit2:upload-progress', {
          file,
          uploadId,
          loaded: progress.loaded,
          total: progress.total,
          percent: progress.percent,
        });
      },
    });

    return {
      src: adapter.resolveUrl?.(item, 'original') ?? item.url,
      ...(item.alt !== undefined ? { alt: item.alt } : {}),
      ...(item.width !== undefined ? { width: item.width } : {}),
      ...(item.height !== undefined ? { height: item.height } : {}),
    };
  }

  private emitUpload(name: string, detail: Record<string, unknown>): void {
    this.root.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  private reportError(error: Edit2Error): void {
    this.options.onError?.(error);
  }

  private handleDrop = (view: EditorView, event: DragEvent): boolean => {
    const files = imageFiles(event.dataTransfer?.files);
    const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });

    if (files.length > 0) {
      event.preventDefault();
      if (coords) this.placeCaretAt(coords.pos);
      view.focus();
      for (const file of files) void this.insertImageFile(file);
      return true;
    }

    const drag = this.draggedImage;
    if (!drag) return false;

    this.draggedImage = null;
    if (!coords) return false;

    event.preventDefault();
    this.moveImage(drag.pos, coords.pos, isCopyDrag(event));
    return true;
  };

  /**
   * Moves an image dragged inside the editor. The built-in handler relies on the live selection,
   * which can duplicate the node when the selection moved during the drag; deleting and inserting
   * the same node is deterministic.
   */
  private moveImage(from: number, target: number, copy: boolean): void {
    const { state, view } = this;
    const node = state.doc.nodeAt(from);

    if (!node || node.type !== state.schema.nodes.image) return;
    if (target > from && target < from + node.nodeSize) return;

    const slice = new Slice(Fragment.from(node), 0, 0);
    const transaction = state.tr;

    if (!copy) transaction.delete(from, from + node.nodeSize);

    const position = dropPoint(transaction.doc, transaction.mapping.map(target), slice);
    if (position == null) return;

    transaction.replaceRange(position, position, slice);

    if (NodeSelection.isSelectable(node)) {
      try {
        transaction.setSelection(NodeSelection.create(transaction.doc, position));
      } catch {
        // Leave the selection alone when the drop point cannot hold a node selection.
      }
    }

    view.dispatch(transaction.scrollIntoView());
    view.focus();
  }

  private placeCaretAt(position: number): void {
    const { state, view } = this;
    const selection = Selection.near(state.doc.resolve(position));

    if (!selection.eq(state.selection)) {
      view.dispatch(state.tr.setSelection(selection));
    }
  }

  private handlePaste = (view: EditorView, event: ClipboardEvent): boolean => {
    const files = imageFiles(event.clipboardData?.files);
    if (files.length > 0) {
      event.preventDefault();
      for (const file of files) void this.insertImageFile(file);
      return true;
    }

    // Shift+paste inserts the plain-text clipboard flavour, like most editors.
    // The paste event has no modifier state, so it is tracked from keydown/keyup.
    if (!this.shiftPressed) return false;

    const text = event.clipboardData?.getData('text/plain');
    if (!text) return false;

    event.preventDefault();
    return view.pasteText(text, event);
  };

  private dispatchTransaction = (transaction: Transaction) => {
    const previousSelection = this.view.state.selection;
    const state = this.view.state.apply(transaction);
    this.view.updateState(state);
    this.toolbar?.update(this.isSourceMode);

    if (transaction.docChanged) {
      this.options.onChange?.({
        html: this.getHTML(),
        json: this.getJSON(),
      });
    }

    if (!state.selection.eq(previousSelection)) {
      this.options.onSelection?.({
        from: state.selection.from,
        to: state.selection.to,
        empty: state.selection.empty,
      });
    }
  };

  private execute(command: ToolbarCommand, apply = true): boolean {
    if (this.isSourceMode && command !== 'source') return false;

    const state = this.view.state;
    const dispatch = apply ? this.view.dispatch : undefined;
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
      case 'superscript':
        return commands.toggleSuperscript(state, dispatch, view);
      case 'subscript':
        return commands.toggleSubscript(state, dispatch, view);
      case 'link':
        if (apply) this.openLinkDialog();
        return true;
      case 'clearFormatting':
        return commands.clearFormatting(state, dispatch, view);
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
      case 'taskList':
        return commands.toggleTaskList(state, dispatch, view);
      case 'blockquote':
        return commands.toggleBlockquote(state, dispatch, view);
      case 'image':
        if (apply) void this.pickImage();
        return true;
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
        if (apply) void this.toggleSourceMode();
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
