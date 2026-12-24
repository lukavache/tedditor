import {
  type AlignmentValue,
  type BoxSpacingState,
  type BreakpointKey,
  type BreakpointMap,
  type CellAlign,
  type CellBorder,
  type CellVAlign,
  type ColorValue,
  commands,
  createEditorState,
  createPluginRegistry,
  createShortcutPlugin,
  type ImageAlignment,
  type ImageAttrsUpdate,
  type ImageFloat,
  type ImageOptions,
  type InsertTableFromCsvOptions,
  type InsertTableOptions,
  isImageAlignment,
  isImageFloat,
  isSafeUrl,
  type LinkAttrs,
  type LinkOptions,
  normalizeImageUrl,
  normalizePastedHtml,
  parseHtml,
  type SelectionInfo,
  type SpacingValue,
  serializeHtml,
  type TableStyleFlag,
  type TableStyleOptions,
  TedditorEmitter,
  type TedditorError,
  type TedditorEventMap,
  type TextColorValue,
  type Unsubscribe,
} from '@tedditor/core';
import {
  assertFileManagerAdapter,
  type BrowseContext,
  type BrowseModalHandle,
  createFilePicker,
  type FileItem,
  type FileManagerAdapter,
  FileManagerError,
  type FilePicker,
  readFileAsDataUrl,
  stripFileExtension,
} from '@tedditor/file-manager';
import { createTranslator, type Translator } from '@tedditor/i18n';
import type { SourceEditor } from '@tedditor/source-code';
import { Fragment, Slice } from 'prosemirror-model';
import {
  type Command,
  type EditorState,
  NodeSelection,
  type Plugin,
  Selection,
  type Transaction,
} from 'prosemirror-state';
import { dropPoint } from 'prosemirror-transform';
import { EditorView } from 'prosemirror-view';
import { createBubbleMenuPlugin } from './bubble-menu';
import {
  type NormalizedTedditorConfig,
  normalizeConfig,
  type TedditorConfig,
  type TedditorSlot,
} from './config';
import { ContentStyleSheet } from './content-stylesheet';
import { DialogRegistry } from './dialogs';
import { createImageDialog, type ImageDialogHandle } from './image-dialog';
import { createImageToolbarPlugin, type ImageTarget } from './image-toolbar';
import { createImageNodeView } from './image-view';
import { createLinkDialog, type LinkDialogHandle } from './link-dialog';
import { wrapNodeView } from './node-views';
import { createPlaceholderPlugin } from './placeholder';
import { createSlashMenuPlugin, defaultSlashItems } from './slash-menu';
import { hasUnsupportedMarkup } from './source-mode';
import { createStatusBar, type StatusBar } from './statusbar';
import { createTableCaptionDialog, type TableCaptionDialogHandle } from './table-caption-dialog';
import { createTableContextMenuPlugin } from './table-context-menu';
import { createTableToolbarPlugin } from './table-toolbar';
import { ResizableTableView } from './table-view';
import { createTaskItemNodeView } from './task-item-view';
import { createToolbar, isCommandActive, type Toolbar, type ToolbarCommand } from './toolbar';

export type TedditorSelectionInfo = SelectionInfo;
export type { NormalizedTedditorConfig, TedditorConfig, TedditorDomPlugin } from './config';

function slotClass(config: NormalizedTedditorConfig, slot: TedditorSlot, base: string): string {
  const extra = config.classNames[slot];
  return extra ? `${base} ${extra}` : base;
}

function applySlotClass(
  element: HTMLElement,
  config: NormalizedTedditorConfig,
  slot: TedditorSlot,
): void {
  const extra = config.classNames[slot];
  if (extra) element.classList.add(...extra.split(/\s+/).filter(Boolean));
}

const BLOCK_TAG = /^\s*<(?:p|h[1-6]|ul|ol|li|blockquote|pre|table|figure|div|hr|section)\b/i;

function resolveTarget(target: Element | string): Element {
  if (typeof target !== 'string') return target;

  const element = document.querySelector(target);
  if (!element) {
    throw new Error(`Tedditor: target "${target}" was not found.`);
  }

  return element;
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

function toTedditorError(error: unknown): TedditorError {
  if (error instanceof Error) return error as TedditorError;

  const wrapped = new Error(String(error)) as TedditorError;
  wrapped.code = 'image-upload-failed';
  return wrapped;
}

function isAbortError(error: unknown): boolean {
  if (error instanceof FileManagerError) return error.code === 'upload-aborted';
  return typeof error === 'object' && error !== null && 'name' in error
    ? (error as { name?: unknown }).name === 'AbortError'
    : false;
}

interface FailedUpload {
  file: File;
  /** Set when the failure came from replacing an existing image. */
  replaceAt?: number;
}

export class TedditorEditor {
  readonly view: EditorView;
  readonly root: HTMLElement;
  toolbar: Toolbar | null;
  readonly events = new TedditorEmitter<TedditorEventMap>();
  /** Translator for the configured locale. */
  i18n: Translator;

  private options: NormalizedTedditorConfig;
  private readonly registry: ReturnType<typeof createPluginRegistry>;
  private readonly content: HTMLElement;
  private readonly imagePicker: FilePicker;
  private fileManager: FileManagerAdapter | null;
  private readOnly: boolean;
  private statusBar: StatusBar | null = null;
  private announcer: HTMLElement | null = null;
  private readonly pluginCleanups: Array<() => void> = [];
  private readonly dialogs: DialogRegistry;
  private sourceContainer: HTMLElement | null = null;
  private sourceEditor: SourceEditor | null = null;
  private sourcePending = false;
  private draggedImage: { pos: number } | null = null;
  private linkDialog: LinkDialogHandle | null = null;
  private imageDialog: ImageDialogHandle | null = null;
  private tableCaptionDialog: TableCaptionDialogHandle | null = null;
  private readonly contentStyles: ContentStyleSheet;
  private browseModal: BrowseModalHandle | null = null;
  private readonly uploads = new Map<string, { file: File; controller: AbortController }>();
  private readonly failedUploads = new Map<string, FailedUpload>();
  private shiftPressed = false;
  private destroyed = false;

  constructor(rawConfig: TedditorConfig) {
    const config = normalizeConfig(rawConfig);
    const target = resolveTarget(config.target);
    const initialHtml = config.content ?? target.innerHTML;

    this.options = config;
    this.readOnly = config.readOnly;
    this.i18n = createTranslator(config.i18n);
    if (config.fileManager) assertFileManagerAdapter(config.fileManager);
    this.fileManager = config.fileManager ?? null;
    this.registry = createPluginRegistry(config.plugins);

    this.root = document.createElement('div');
    this.root.className = slotClass(config, 'root', 'td-editor');
    this.root.dataset.theme = config.theme;
    if (this.i18n.dir === 'rtl') this.root.dir = 'rtl';

    const items =
      config.toolbar && config.sourceMode === false
        ? config.toolbar.filter((item) => item !== 'source')
        : config.toolbar;
    this.toolbar = items ? createToolbar(this, items) : null;
    if (this.toolbar) {
      applySlotClass(this.toolbar.element, config, 'toolbar');
      this.root.append(this.toolbar.element);
    }

    this.imagePicker = createFilePicker({ accept: 'image/*' });
    this.root.append(this.imagePicker.element);

    const content = document.createElement('div');
    content.className = slotClass(config, 'content', 'td-content');
    this.content = content;
    this.root.append(content);

    const announcer = document.createElement('div');
    announcer.className = 'td-announcer';
    announcer.setAttribute('role', 'status');
    announcer.setAttribute('aria-live', 'polite');
    announcer.setAttribute('aria-atomic', 'true');
    this.announcer = announcer;
    this.root.append(announcer);

    target.replaceChildren(this.root);
    this.dialogs = new DialogRegistry(
      this,
      this.root,
      config.plugins.flatMap((plugin) => plugin.dialogs ?? []),
    );

    const plugins: Plugin[] = [...this.registry.plugins];
    plugins.push(createPlaceholderPlugin(() => this.options.placeholder ?? ''));
    if (config.bubbleMenu !== false) {
      plugins.push(
        createBubbleMenuPlugin({
          root: this.root,
          editor: this,
          items: config.plugins.flatMap((plugin) => plugin.bubbleMenu ?? []),
          isEnabled: () => !this.readOnly && !this.isSourceMode,
          onCommand: (command) => {
            this.run(command);
          },
        }),
      );
    }
    if (config.imageToolbar !== false) {
      plugins.push(
        createImageToolbarPlugin({
          root: this.root,
          editor: this,
          items: config.plugins.flatMap((plugin) => plugin.imageToolbar ?? []),
          isEnabled: () => !this.readOnly && !this.isSourceMode,
          onAlign: (target, alignment) => this.setImageAlignmentAt(target.pos, alignment),
          onFloat: (target, float) => this.setImageFloatAt(target.pos, float),
          onAlt: (target) => this.openImageDialog(target.pos),
          onCaption: (target) => this.toggleImageCaption(target.pos),
          onLink: (target) => this.openImageLink(target),
          onReplace: (target) => void this.replaceImageAt(target.pos),
          onDelete: (target) => this.removeImageAt(target.pos),
        }),
      );
    }

    if (config.tableToolbar !== false) {
      plugins.push(
        createTableToolbarPlugin({
          root: this.root,
          editor: this,
          items: config.plugins.flatMap((plugin) => plugin.tableToolbar ?? []),
          isEnabled: () => !this.readOnly && !this.isSourceMode,
          onCaption: () => this.openTableCaptionDialog(),
        }),
      );
    }

    if (config.tableContextMenu !== false) {
      plugins.push(
        createTableContextMenuPlugin({
          root: this.root,
          editor: this,
          items: config.plugins.flatMap((plugin) => plugin.tableContextMenu ?? []),
          isEnabled: () => !this.readOnly && !this.isSourceMode,
          onCaption: () => this.openTableCaptionDialog(),
        }),
      );
    }

    plugins.push(
      createSlashMenuPlugin({
        root: this.root,
        editor: this,
        items: [
          ...defaultSlashItems(this),
          ...config.plugins.flatMap((plugin) => plugin.slashMenu ?? []),
        ],
        isEnabled: () => !this.readOnly && !this.isSourceMode && this.options.slashMenu,
      }),
    );

    const shortcuts: Record<string, Command> = {};
    for (const [key, binding] of Object.entries(config.shortcuts)) {
      shortcuts[key] =
        typeof binding === 'string' ? () => this.run(binding as ToolbarCommand) : binding;
    }

    const leadingPlugins: Plugin[] =
      Object.keys(shortcuts).length > 0 ? [createShortcutPlugin(shortcuts)] : [];
    leadingPlugins.push(
      createShortcutPlugin({
        'Mod-z': () => this.run('undo'),
        'Shift-Mod-z': () => this.run('redo'),
        'Mod-y': () => this.run('redo'),
      }),
    );

    this.view = new EditorView(content, {
      state: createEditorState(initialHtml, plugins, leadingPlugins),
      editable: () => !this.readOnly,
      dispatchTransaction: this.dispatchTransaction,
      transformPastedHTML: (html) => normalizePastedHtml(html),
      handleDOMEvents: {
        drop: this.handleDrop,
        paste: this.handlePaste,
        keydown: (_view, event) => {
          this.shiftPressed = event.shiftKey;

          if (
            event.altKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
          ) {
            const step = (event.shiftKey ? 1 : 10) * (event.key === 'ArrowLeft' ? -1 : 1);
            if (this.resizeImageBy(step)) {
              event.preventDefault();
              return true;
            }
          }

          return false;
        },
        keyup: (_view, event) => {
          this.shiftPressed = event.shiftKey;
          return false;
        },
        focus: () => {
          this.events.emit('focus');
          this.options.onFocus?.();
          return false;
        },
        blur: () => {
          this.events.emit('blur');
          this.options.onBlur?.();
          return false;
        },
      },
      nodeViews: {
        table: (node, editorView, getPos) =>
          new ResizableTableView(node, editorView, getPos, this.t('table.resize')),
        image: (node, editorView, getPos) =>
          createImageNodeView(node, editorView, getPos, {
            uploadEvents: this.root,
            onCancelUpload: (uploadId) => {
              this.cancelUpload(uploadId);
            },
            onDragStart: (pos) => {
              this.draggedImage = { pos };
            },
            onDragEnd: () => {
              this.draggedImage = null;
            },
            onRequestAlt: (pos) => {
              this.openImageDialog(pos);
            },
          }),
        task_item: (node, editorView, getPos) =>
          createTaskItemNodeView(node, editorView, getPos, {
            label: (name) => name || this.t('editor.task'),
            onToggle: (checked) =>
              this.announce(this.t(checked ? 'editor.taskChecked' : 'editor.taskUnchecked')),
          }),
        ...Object.fromEntries(
          config.plugins.flatMap((plugin) =>
            Object.entries(plugin.nodeViews ?? {}).map(([name, factory]) => [
              name,
              wrapNodeView(factory, this),
            ]),
          ),
        ),
      },
      attributes: {
        class: 'td-prosemirror ProseMirror',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': config.ariaLabel ?? this.t('editor.ariaLabel'),
      },
    });

    this.contentStyles = new ContentStyleSheet(this.root, config.breakpoints, config.cspNonce);
    this.contentStyles.update(this.view.state.doc);

    if (config.statusBar) {
      const contributions = config.plugins.flatMap((plugin) => plugin.statusBar ?? []);
      this.statusBar = createStatusBar(this, contributions);

      if (this.statusBar) {
        applySlotClass(this.statusBar.element, config, 'statusBar');
        this.content.after(this.statusBar.element);
      }
    }

    this.toolbar?.update();
    this.runPluginSetups();

    if (config.autofocus) {
      requestAnimationFrame(() => this.view.focus());
    }

    config.onReady?.(this);

    // Deferred so listeners attached immediately after createEditor() also receive `ready`.
    queueMicrotask(() => {
      if (!this.destroyed) this.events.emit('ready');
    });
  }

  /** Subscribes to a typed editor event. Returns an unsubscribe function. */
  on<K extends keyof TedditorEventMap>(
    type: K,
    listener: (payload: TedditorEventMap[K]) => void,
  ): Unsubscribe {
    return this.events.on(type, listener);
  }

  off<K extends keyof TedditorEventMap>(
    type: K,
    listener: (payload: TedditorEventMap[K]) => void,
  ): void {
    this.events.off(type, listener);
  }

  /** Translates a message with the editor's locale. */
  t(key: string, vars?: Record<string, string | number>): string {
    return this.i18n.t(key, vars);
  }

  /** Announces a message through the polite live region. */
  announce(message: string): void {
    if (!this.announcer || !message) return;

    this.announcer.textContent = '';
    queueMicrotask(() => {
      if (this.announcer) this.announcer.textContent = message;
    });
  }

  get state(): EditorState {
    return this.view.state;
  }

  get isSourceMode(): boolean {
    return this.sourceEditor !== null;
  }

  /** Editor-width thresholds used by responsive spacing styles. */
  get breakpoints(): BreakpointMap {
    return this.options.breakpoints;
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

  /** Plain text of the document. Blocks are separated by blank lines. */
  getText(): string {
    const { doc } = this.view.state;
    return doc.textBetween(0, doc.content.size, '\n\n', ' ');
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

  /** Documented alias for `setHTML()`, replacing the whole document. */
  setContent(html: string): void {
    this.setHTML(html);
  }

  /** Inserts sanitized HTML at the selection. Returns false for empty input or read-only mode. */
  insertContent(html: string): boolean {
    if (!html.trim() || this.readOnly || this.isSourceMode) return false;

    const doc = parseHtml(html);
    if (doc.childCount === 0) return false;

    const { state, view } = this;
    const { from, to } = state.selection;

    // Inline input such as "<strong>Hi</strong>" should extend the current paragraph rather than
    // forcing ProseMirror to split it around a block node.
    if (
      !BLOCK_TAG.test(html) &&
      doc.childCount === 1 &&
      doc.firstChild?.isTextblock &&
      state.selection.$from.parent.isTextblock
    ) {
      const slice = new Slice(doc.firstChild.content, 0, 0);
      view.dispatch(state.tr.replaceSelection(slice).scrollIntoView());
    } else {
      view.dispatch(state.tr.replaceWith(from, to, doc.content).scrollIntoView());
    }

    view.focus();
    return true;
  }

  setReadOnly(readOnly: boolean): void {
    this.readOnly = readOnly;
    this.view.setProps({ editable: () => !this.readOnly });
    this.sourceEditor?.setReadOnly(readOnly);
    this.view.dispatch(this.view.state.tr);
  }

  /**
   * Applies runtime config changes without recreating the editor. Toolbar, locale, theme, class
   * names and status-bar contributions update in place. `target`, `plugins` and `content` are
   * intentionally immutable: use `setContent()` or create another editor.
   */
  setOptions(
    partial: Partial<Omit<TedditorConfig, 'target' | 'plugins' | 'content' | 'shortcuts'>>,
  ): void {
    if (this.destroyed) return;

    if (!partial || typeof partial !== 'object') {
      throw new TypeError('Tedditor: setOptions() expects an object.');
    }

    for (const key of ['target', 'plugins', 'content', 'shortcuts'] as const) {
      if (key in partial) {
        throw new TypeError(
          key === 'content'
            ? 'Tedditor: setOptions() cannot change "content"; use setContent() instead.'
            : `Tedditor: setOptions() cannot change "${key}"; create a new editor instead.`,
        );
      }
    }

    const previous = this.options;
    const base: TedditorConfig = {
      ...previous,
      toolbar: previous.toolbar ?? false,
      imageLoading: previous.imageLoading ?? false,
      target: this.root,
    };
    const next = normalizeConfig({ ...base, ...partial });
    this.options = next;

    if (next.theme !== previous.theme) this.root.dataset.theme = next.theme;

    if (partial.i18n !== undefined) {
      this.i18n = createTranslator(next.i18n);

      if (this.i18n.dir === 'rtl') {
        this.root.dir = 'rtl';
      } else {
        this.root.removeAttribute('dir');
      }

      this.view.dom.setAttribute('aria-label', next.ariaLabel ?? this.t('editor.ariaLabel'));
      this.rebuildToolbar(next);
      this.rebuildStatusBar(next);
    }

    if (partial.ariaLabel !== undefined) {
      this.view.dom.setAttribute('aria-label', next.ariaLabel ?? this.t('editor.ariaLabel'));
    }

    if (partial.classNames !== undefined) {
      this.replaceSlotClasses(previous, next);
    }

    if (partial.toolbar !== undefined || partial.sourceMode !== undefined) {
      this.rebuildToolbar(next);
    }

    if (partial.statusBar !== undefined) {
      this.rebuildStatusBar(next);
    }

    if (partial.slashMenu !== undefined) {
      // Refresh menu visibility immediately rather than waiting for the next keystroke.
      this.view.dispatch(this.view.state.tr);
    }

    if (partial.fileManager !== undefined) {
      this.setFileManager(next.fileManager ?? null);
    }

    if (partial.readOnly !== undefined) {
      this.setReadOnly(next.readOnly);
    }

    this.toolbar?.update(this.isSourceMode);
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

  /** Sets logical box margin or padding on the selected blocks, or `null` to reset. */
  setBoxSpacing(
    kind: 'margin' | 'padding',
    value: string | null,
    breakpoint: BreakpointKey | null = null,
  ): boolean {
    const { state, view } = this;
    const handled = commands.setBoxSpacing(kind, value, breakpoint)(state, view.dispatch, view);
    view.focus();
    return handled;
  }

  /** Returns the box margin and padding of the block at the cursor. */
  getBoxSpacing(breakpoint: BreakpointKey | null = null): BoxSpacingState {
    return commands.getBoxSpacing(this.view.state, breakpoint);
  }

  /** Sets a named or custom maximum block width, or `null` to reset. */
  setBlockWidth(width: string | null): boolean {
    const { state, view } = this;
    const handled = commands.setBlockWidth(width)(state, view.dispatch, view);
    view.focus();
    return handled;
  }

  getBlockWidth(): string | null {
    return commands.getBlockWidth(this.view.state);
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

  /** Applies a named or hex text color, or removes it when passed `null`. */
  setColor(color: TextColorValue | null): boolean {
    const { state, view } = this;
    const handled = commands.setTextColor(color)(state, view.dispatch, view);
    view.focus();
    return handled;
  }

  getColor(): TextColorValue | null {
    return commands.getTextColor(this.view.state);
  }

  /** Applies a named or hex highlight color, or removes it when passed `null`. */
  setHighlight(color: TextColorValue | null): boolean {
    const { state, view } = this;
    const handled = commands.setHighlight(color)(state, view.dispatch, view);
    view.focus();
    return handled;
  }

  getHighlight(): TextColorValue | null {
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
      onBrowse: this.canBrowseFiles()
        ? async () => {
            const [item] = await this.browseFiles({ kind: 'file', multiple: false });
            if (!item) return null;

            return {
              url: this.fileManager?.resolveUrl?.(item, 'original') ?? item.url,
              text: stripFileExtension(item.name),
            };
          }
        : undefined,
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

  /** Aligns the selected image. `null` restores the default inline flow. */
  setImageAlignment(alignment: ImageAlignment | null): boolean {
    const { state, view } = this;
    const handled = commands.updateImage({ alignment })(state, view.dispatch, view);
    if (handled) view.focus();
    return handled;
  }

  /** Floats the selected image so text wraps around it. `null` restores normal flow. */
  setImageFloat(float: ImageFloat | null): boolean {
    const { state, view } = this;
    const handled = commands.updateImage({ float })(state, view.dispatch, view);
    if (handled) view.focus();
    return handled;
  }

  /**
   * Grows or shrinks the selected image by `delta` pixels while keeping its aspect ratio.
   * Alt+ArrowLeft / Alt+ArrowRight call this with 10 px steps; hold Shift for 1 px.
   */
  resizeImageBy(delta: number): boolean {
    const { selection } = this.view.state;
    if (!(selection instanceof NodeSelection) || selection.node.type.name !== 'image') {
      return false;
    }

    const pos = selection.from;
    const node = this.view.state.doc.nodeAt(pos);
    if (node?.type.name !== 'image') return false;

    const dom = this.view.nodeDOM(pos);
    const img =
      dom instanceof HTMLImageElement
        ? dom
        : dom instanceof HTMLElement
          ? dom.querySelector('img')
          : null;

    const naturalWidth = img?.naturalWidth || 0;
    const naturalHeight = img?.naturalHeight || 0;
    const currentWidth = typeof node.attrs.width === 'number' ? node.attrs.width : naturalWidth;
    const currentHeight = typeof node.attrs.height === 'number' ? node.attrs.height : naturalHeight;
    if (!currentWidth || !currentHeight) return false;

    const minWidth = 24;
    const availableWidth = this.content.clientWidth || currentWidth + Math.abs(delta);
    const nextWidth = Math.round(
      Math.min(Math.max(currentWidth + delta, minWidth), Math.max(minWidth, availableWidth)),
    );
    if (nextWidth === currentWidth) return false;

    const nextHeight = Math.max(1, Math.round(nextWidth * (currentHeight / currentWidth)));
    const changed = this.updateImageAt(pos, { width: nextWidth, height: nextHeight });
    if (changed) this.selectImageAt(pos);
    return changed;
  }

  /** Updates the selected image's alt text. */
  setImageAlt(alt: string | null): boolean {
    const { state, view } = this;
    const handled = commands.updateImage({ alt })(state, view.dispatch, view);
    if (handled) view.focus();
    return handled;
  }

  /** Adds or removes the caption of the selected image, or the image at `pos`. */
  toggleImageCaption(pos?: number): boolean {
    const target = pos ?? this.imagePosAroundSelection();
    if (target == null) return false;

    this.selectImageAt(target);
    const { state, view } = this;
    const handled = commands.toggleImageCaption(state, view.dispatch, view);
    if (handled) view.focus();
    return handled;
  }

  /** Sets the selected image's caption, wrapping it in a figure when needed. */
  setImageCaption(caption: string, pos?: number): boolean {
    const target = pos ?? this.imagePosAroundSelection();
    if (target == null) return false;

    this.selectImageAt(target);
    const { state, view } = this;
    const handled = commands.setImageCaption(caption)(state, view.dispatch, view);
    if (handled) view.focus();
    return handled;
  }

  /** Returns the caption of the selected image, or `null` when it has no figure. */
  getImageCaption(pos?: number): string | null {
    const target = pos ?? this.imagePosAroundSelection() ?? this.view.state.selection.from;
    const $pos = this.view.state.doc.resolve(target);

    for (let depth = $pos.depth; depth > 0; depth -= 1) {
      const node = $pos.node(depth);
      if (node.type.name !== 'figure') continue;

      let caption: string | null = null;
      node.forEach((child) => {
        if (child.type.name === 'figcaption') caption = child.textContent;
      });

      return caption;
    }

    return null;
  }

  /** Removes the selected image. */
  removeImage(): boolean {
    const { state, view } = this;
    const handled = commands.removeImage()(state, view.dispatch, view);
    if (handled) view.focus();
    return handled;
  }

  /** Opens the full image editor for the selected image, or the image at `pos`. */
  openImageDialog(pos?: number): void {
    if (this.readOnly || this.isSourceMode) return;

    const target = pos ?? this.selectedImagePos();
    if (target == null) return;

    const node = this.imageNodeAt(target);
    if (!node) return;

    const caption = this.getImageCaption(target);

    this.imageDialog?.destroy();
    this.selectImageAt(target);

    this.imageDialog = createImageDialog(this.root, {
      initial: {
        src: String(node.attrs.src ?? ''),
        alt: node.attrs.alt == null ? '' : String(node.attrs.alt),
        title: node.attrs.title == null ? '' : String(node.attrs.title),
        caption,
        width: typeof node.attrs.width === 'number' ? node.attrs.width : null,
        alignment: isImageAlignment(node.attrs.alignment) ? node.attrs.alignment : null,
        float: isImageFloat(node.attrs.float) ? node.attrs.float : null,
      },
      onApply: (values) => {
        const current = this.imageNodeAt(target);
        if (!current) return 'This image is no longer in the document.';

        const srcChanged = values.src !== String(current.attrs.src);
        const currentWidth = typeof current.attrs.width === 'number' ? current.attrs.width : null;
        const widthChanged = values.width !== currentWidth;
        const patch: ImageAttrsUpdate = {
          src: values.src,
          alt: values.alt || null,
          title: values.title || null,
          alignment: values.alignment,
          float: values.captionEnabled ? null : values.float,
          ...(srcChanged ? { srcset: null, sizes: null } : {}),
          ...(widthChanged ? { width: values.width, height: null } : {}),
        };
        const changed = this.updateImageAt(target, patch);

        if (!changed) return 'This image could not be updated.';

        if (values.captionEnabled) {
          commands.setImageCaption(values.caption)(this.view.state, this.view.dispatch, this.view);
        } else if (caption != null) {
          commands.toggleImageCaption(this.view.state, this.view.dispatch, this.view);
        }

        this.view.focus();
        return null;
      },
      onDelete: () => {
        this.removeImageAt(target);
      },
      onClose: () => {
        this.imageDialog = null;
      },
    });

    this.imageDialog.open();
  }

  /** Opens the link editor with the selected image as its target. */
  openImageLink(target?: ImageTarget): boolean {
    const pos = target?.pos ?? this.selectedImagePos();
    if (pos == null) return false;

    this.selectImageAt(pos);
    this.openLinkDialog();
    return true;
  }

  /** Opens the image picker and replaces the selected image, keeping its size and alignment. */
  async replaceImage(): Promise<boolean> {
    const target = this.selectedImagePos();
    if (target == null) return false;

    if (this.canBrowseFiles()) {
      const [item] = await this.browseFiles({ kind: 'image', accept: 'image/*' });
      return item ? this.replaceImageWithItem(item, target) : false;
    }

    const files = await this.imagePicker.open();
    const file = files[0];
    return file ? this.replaceImageFile(file, target) : false;
  }

  /**
   * Opens the media browser. Uses the adapter's `browse()` when the host has its own modal, or the
   * built-in browser backed by `list()` and `upload()`. Resolves with the chosen files, or `[]`.
   */
  async browseFiles(context: BrowseContext = {}): Promise<FileItem[]> {
    if (this.destroyed) return [];

    const request: BrowseContext = {
      kind: context.kind ?? 'image',
      accept: context.accept ?? (context.kind === 'file' ? undefined : 'image/*'),
      multiple: context.multiple ?? false,
    };

    this.root.dispatchEvent(
      new CustomEvent<BrowseContext>('tedditor:file-browse', {
        detail: request,
        bubbles: true,
        composed: true,
      }),
    );

    const adapter = this.fileManager;
    if (!adapter) return [];

    if (adapter.browse) {
      try {
        const result = await adapter.browse(request);
        if (!result) return [];
        return Array.isArray(result) ? result : [result];
      } catch (error) {
        this.reportError(toTedditorError(error));
        return [];
      }
    }

    if (!adapter.list) return [];

    const { createBrowseModal } = await import('@tedditor/file-manager');
    if (this.destroyed) return [];

    this.browseModal?.destroy();
    const modal = createBrowseModal({
      ...request,
      adapter,
      root: this.root,
      onError: (error) => this.reportError(toTedditorError(error)),
    });
    this.browseModal = modal;

    try {
      return await modal.open();
    } finally {
      modal.destroy();
      if (this.browseModal === modal) this.browseModal = null;
    }
  }

  /** Returns the current selection as serializable offsets. */
  getSelection(): TedditorSelectionInfo {
    const { from, to, empty } = this.view.state.selection;
    return { from, to, empty };
  }

  insertTable(options?: InsertTableOptions): boolean {
    const { state, view } = this;
    const handled = commands.insertTable(options)(state, view.dispatch, view);
    view.focus();
    return handled;
  }

  /** Inserts a table parsed from CSV, semicolon- or tab-separated text. */
  insertTableFromCsv(csv: string, options?: InsertTableFromCsvOptions): boolean {
    const { state, view } = this;
    const handled = commands.insertTableFromCsv(csv, options)(state, view.dispatch, view);
    view.focus();
    return handled;
  }

  /** Sets horizontal alignment on the selected cells. */
  setTableCellAlignment(alignment: CellAlign | null): boolean {
    return this.runTableCommand(commands.setTableCellAlignment(alignment));
  }

  /** Sets vertical alignment on the selected cells. */
  setTableCellVerticalAlignment(alignment: CellVAlign | null): boolean {
    return this.runTableCommand(commands.setTableCellVerticalAlignment(alignment));
  }

  /** Sets a named background color on the selected cells. */
  setTableCellBackground(color: ColorValue | null): boolean {
    return this.runTableCommand(commands.setTableCellBackground(color));
  }

  /** Sets the border emphasis on the selected cells. */
  setTableCellBorder(border: CellBorder | null): boolean {
    return this.runTableCommand(commands.setTableCellBorder(border));
  }

  /** Applies table presentation flags such as striped rows or compact padding. */
  setTableStyle(options: TableStyleOptions): boolean {
    return this.runTableCommand(commands.setTableStyle(options));
  }

  /** Flips one table presentation flag. */
  toggleTableStyle(flag: TableStyleFlag): boolean {
    return this.runTableCommand(commands.toggleTableStyle(flag));
  }

  /** Makes every column the same width. */
  distributeTableColumns(): boolean {
    return this.runTableCommand(commands.tableDistributeColumns);
  }

  /** Sets or clears the plain-text caption of the table at the cursor. */
  setTableCaption(caption: string | null): boolean {
    return this.runTableCommand(commands.setTableCaption(caption));
  }

  /** Returns the caption of the table at the cursor. */
  getTableCaption(): string | null {
    return commands.getTableCaption(this.state);
  }

  /** Opens the caption editor for the table at the cursor. */
  openTableCaptionDialog(): void {
    if (this.readOnly || this.isSourceMode) return;
    if (!commands.isSelectionInTable(this.state)) return;

    this.tableCaptionDialog?.destroy();
    this.tableCaptionDialog = createTableCaptionDialog(this.root, {
      initialCaption: this.getTableCaption() ?? '',
      onApply: (caption) => {
        this.setTableCaption(caption);
        this.view.focus();
      },
      onClose: () => {
        this.tableCaptionDialog = null;
      },
    });

    this.tableCaptionDialog.open();
  }

  private runTableCommand(command: Command): boolean {
    const { state, view } = this;
    const handled = command(state, view.dispatch, view);
    if (handled) view.focus();
    return handled;
  }

  /** Replaces the image adapter, for example after an async upload client is ready. */
  setFileManager(adapter: FileManagerAdapter | null | false): void {
    if (adapter) assertFileManagerAdapter(adapter);
    this.browseModal?.destroy();
    this.browseModal = null;
    this.fileManager = adapter || null;
  }

  /** Whether the current adapter can list or browse stored files. */
  canBrowseFiles(): boolean {
    return Boolean(this.fileManager?.browse || this.fileManager?.list);
  }

  /** Inserts an image directly, for example from a URL field in the host UI. */
  insertImage(options: ImageOptions): boolean {
    if (this.isSourceMode) return false;

    const { state, view } = this;
    const handled = commands.insertImage({
      ...options,
      loading: options.loading !== undefined ? options.loading : this.options.imageLoading,
    })(state, view.dispatch, view);
    if (handled) view.focus();
    return handled;
  }

  /** Inserts a file returned by the media browser. */
  insertImageItem(item: FileItem): boolean {
    if (this.readOnly || this.isSourceMode) return false;

    const src = normalizeImageUrl(this.fileManager?.resolveUrl?.(item, 'original') ?? item.url);
    if (!src) {
      this.reportError(
        new FileManagerError('unsafe-url', `Tedditor: "${item.name}" has an unsafe image URL.`),
      );
      return false;
    }

    return this.insertImage({
      src,
      alt: item.alt ?? stripFileExtension(item.name),
      width: item.width ?? null,
      height: item.height ?? null,
      srcset: item.srcset ?? null,
      sizes: item.sizes ?? null,
    });
  }

  /** Opens the image picker and inserts the chosen files. */
  async pickImage(): Promise<void> {
    if (this.readOnly || this.isSourceMode) return;

    if (this.canBrowseFiles()) {
      const items = await this.browseFiles({ kind: 'image', accept: 'image/*', multiple: true });
      for (const item of items) this.insertImageItem(item);
      return;
    }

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
        new FileManagerError('upload-failed', `Tedditor: "${file.name}" is not an image.`),
      );
      return false;
    }

    const previewUrl = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null;
    const uploadId = createUploadId();
    const controller = new AbortController();
    let inserted = false;
    let insertTime: number | null = null;

    this.uploads.set(uploadId, { file, controller });
    this.failedUploads.delete(uploadId);

    if (previewUrl) {
      inserted = commands.insertImage({
        src: previewUrl,
        alt: stripFileExtension(file.name),
        loading: this.options.imageLoading,
        uploadId,
      })(
        this.view.state,
        (tr) => {
          // Remember when the preview entered the document so the final image can join the same
          // history event. Otherwise undo removes the finished image but leaves the preview behind.
          insertTime = tr.time;
          this.view.dispatch(tr);
        },
        this.view,
      );
    }

    this.emitUpload('tedditor:upload-start', { file, uploadId });

    try {
      const attrs = await this.uploadImage(file, uploadId, controller.signal);
      if (this.destroyed) return false;

      if (inserted) {
        commands.updateImage(
          { ...attrs, loading: this.options.imageLoading, uploadId: null },
          uploadId,
        )(
          this.view.state,
          (tr) => {
            this.mergeUploadHistory(tr, insertTime);
            this.view.dispatch(tr);
          },
          this.view,
        );
      } else {
        commands.insertImage({ ...attrs, loading: this.options.imageLoading })(
          this.view.state,
          this.view.dispatch,
          this.view,
        );
      }

      this.emitUpload('tedditor:upload-success', { file, uploadId });
      return true;
    } catch (error) {
      if (this.destroyed) return false;

      if (inserted) {
        commands.removeImage(uploadId)(
          this.view.state,
          (tr) => {
            this.mergeUploadHistory(tr, insertTime);
            this.view.dispatch(tr);
          },
          this.view,
        );
      }

      if (isAbortError(error)) {
        this.emitUpload('tedditor:upload-cancel', { file, uploadId });
        return false;
      }

      this.failedUploads.set(uploadId, { file });
      this.reportError(toTedditorError(error));
      this.emitUpload('tedditor:upload-error', { file, uploadId, error });
      return false;
    } finally {
      this.uploads.delete(uploadId);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    }
  }

  /** Aborts an in-flight image upload. Returns false when the id is unknown or already finished. */
  cancelUpload(uploadId: string): boolean {
    const entry = this.uploads.get(uploadId);
    if (!entry) return false;

    entry.controller.abort();
    return true;
  }

  /** Retries the upload that produced `tedditor:upload-error`, or returns false for unknown ids. */
  async retryUpload(uploadId: string): Promise<boolean> {
    const failed = this.failedUploads.get(uploadId);
    if (!failed || this.destroyed) return false;

    this.failedUploads.delete(uploadId);

    if (failed.replaceAt !== undefined && this.imageNodeAt(failed.replaceAt)) {
      return this.replaceImageFile(failed.file, failed.replaceAt);
    }

    return this.insertImageFile(failed.file);
  }

  /** Uploads that have not finished or failed yet. */
  getActiveUploads(): Array<{ uploadId: string; file: File }> {
    return [...this.uploads.entries()].map(([uploadId, entry]) => ({ uploadId, file: entry.file }));
  }

  /**
   * Replaces the image at `pos` with a file, keeping its width, alignment, alt text and title.
   * The old image stays visible until the upload succeeds, then the preview is swapped atomically.
   */
  async replaceImageFile(file: File, pos: number): Promise<boolean> {
    if (this.destroyed || this.readOnly || this.isSourceMode) return false;

    if (!file.type.startsWith('image/')) {
      this.reportError(
        new FileManagerError('upload-failed', `Tedditor: "${file.name}" is not an image.`),
      );
      return false;
    }

    const current = this.imageNodeAt(pos);
    if (!current) return false;

    const previewUrl = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null;
    const uploadId = createUploadId();
    const controller = new AbortController();
    const keep: ImageAttrsUpdate = {
      ...(typeof current.attrs.width === 'number'
        ? { width: current.attrs.width, height: null }
        : {}),
      ...(isImageAlignment(current.attrs.alignment) ? { alignment: current.attrs.alignment } : {}),
      ...(current.attrs.alt ? { alt: String(current.attrs.alt) } : {}),
      ...(current.attrs.title ? { title: String(current.attrs.title) } : {}),
    };
    const previewedAt = previewUrl
      ? this.updateImageAtWithTime(pos, { src: previewUrl, uploadId })
      : null;
    const previewed = previewedAt != null;

    this.uploads.set(uploadId, { file, controller });
    this.failedUploads.delete(uploadId);
    this.emitUpload('tedditor:upload-start', { file, uploadId });

    try {
      const attrs = await this.uploadImage(file, uploadId, controller.signal);
      if (this.destroyed) return false;

      const merged = { ...attrs, ...keep, uploadId: null };

      if (previewed) {
        commands.updateImage(merged, uploadId)(
          this.view.state,
          (tr) => {
            this.mergeUploadHistory(tr, previewedAt);
            this.view.dispatch(tr);
          },
          this.view,
        );
      } else {
        this.updateImageAt(pos, merged);
      }

      this.emitUpload('tedditor:upload-success', { file, uploadId });
      return true;
    } catch (error) {
      if (this.destroyed) return false;

      if (previewed) {
        commands.updateImage({ src: String(current.attrs.src), uploadId: null }, uploadId)(
          this.view.state,
          (tr) => {
            this.mergeUploadHistory(tr, previewedAt);
            this.view.dispatch(tr);
          },
          this.view,
        );
      }

      if (isAbortError(error)) {
        this.emitUpload('tedditor:upload-cancel', { file, uploadId });
        return false;
      }

      this.failedUploads.set(uploadId, { file, replaceAt: pos });
      this.reportError(toTedditorError(error));
      this.emitUpload('tedditor:upload-error', { file, uploadId, error });
      return false;
    } finally {
      this.uploads.delete(uploadId);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    }
  }

  private imageNodeAt(pos: number) {
    const node = this.view.state.doc.nodeAt(pos);
    return node && node.type === this.view.state.schema.nodes.image ? node : null;
  }

  private selectedImagePos(): number | null {
    const { selection } = this.view.state;
    const imageType = this.view.state.schema.nodes.image;

    if (selection instanceof NodeSelection && selection.node.type === imageType) {
      return selection.from;
    }

    const { $from } = selection;
    if ($from.nodeAfter?.type === imageType) return $from.pos;
    if ($from.nodeBefore?.type === imageType) return $from.pos - $from.nodeBefore.nodeSize;

    return null;
  }

  /** Finds the image even when the cursor is inside its caption. */
  private imagePosAroundSelection(): number | null {
    const direct = this.selectedImagePos();
    if (direct != null) return direct;

    const { $from } = this.view.state.selection;

    for (let depth = $from.depth; depth > 0; depth -= 1) {
      const ancestor = $from.node(depth);
      if (ancestor.type.name !== 'figure') continue;

      const start = $from.start(depth);
      let found: number | null = null;

      ancestor.descendants((node, offset) => {
        if (found != null || node.type.name !== 'image') return undefined;
        found = start + offset;
        return false;
      });

      return found;
    }

    return null;
  }

  private selectImageAt(pos: number): void {
    const node = this.imageNodeAt(pos);
    if (!node) return;

    this.view.dispatch(
      this.view.state.tr.setSelection(NodeSelection.create(this.view.state.doc, pos)),
    );
  }

  private updateImageAt(pos: number, attrs: ImageAttrsUpdate): boolean {
    return this.updateImageAtWithTime(pos, attrs) != null;
  }

  private updateImageAtWithTime(pos: number, attrs: ImageAttrsUpdate): number | null {
    const node = this.imageNodeAt(pos);
    if (!node) return null;

    const tr = this.view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs });
    this.view.dispatch(tr);
    return tr.time;
  }

  private setImageAlignmentAt(pos: number, alignment: ImageAlignment): boolean {
    const changed = this.updateImageAt(pos, { alignment });
    if (changed) this.selectImageAt(pos);
    return changed;
  }

  private setImageFloatAt(pos: number, float: ImageFloat | null): boolean {
    const changed = this.updateImageAt(pos, { float });
    if (changed) this.selectImageAt(pos);
    return changed;
  }

  private removeImageAt(pos: number): boolean {
    const node = this.imageNodeAt(pos);
    if (!node) return false;

    this.view.dispatch(this.view.state.tr.delete(pos, pos + node.nodeSize).scrollIntoView());
    this.view.focus();
    return true;
  }

  private replaceImageWithItem(item: FileItem, pos: number): boolean {
    const current = this.imageNodeAt(pos);
    if (!current) return false;

    const src = normalizeImageUrl(this.fileManager?.resolveUrl?.(item, 'original') ?? item.url);
    if (!src) {
      this.reportError(
        new FileManagerError('unsafe-url', `Tedditor: "${item.name}" has an unsafe image URL.`),
      );
      return false;
    }

    const keepSize =
      typeof current.attrs.width === 'number'
        ? { width: current.attrs.width, height: null }
        : typeof item.width === 'number'
          ? { width: item.width, height: item.height ?? null }
          : {};

    const changed = this.updateImageAt(pos, {
      src,
      uploadId: null,
      ...keepSize,
      ...(isImageAlignment(current.attrs.alignment) ? { alignment: current.attrs.alignment } : {}),
      ...(current.attrs.alt ? { alt: String(current.attrs.alt) } : {}),
      ...(current.attrs.title ? { title: String(current.attrs.title) } : {}),
    });

    if (changed) this.selectImageAt(pos);
    return changed;
  }

  private async replaceImageAt(pos: number): Promise<void> {
    if (this.canBrowseFiles()) {
      const [item] = await this.browseFiles({ kind: 'image', accept: 'image/*' });
      if (item) this.replaceImageWithItem(item, pos);
      return;
    }

    const files = await this.imagePicker.open();
    const file = files[0];
    if (file) await this.replaceImageFile(file, pos);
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
      this.exitSourceMode(true);
      return false;
    }

    this.sourcePending = true;
    this.toolbar?.update(this.isSourceMode);

    try {
      const { createSourceEditor, formatHtmlAsync } = await import('@tedditor/source-code');
      if (this.destroyed) return false;

      const container = document.createElement('div');
      container.className = 'td-source';

      const editor = createSourceEditor({
        value: await formatHtmlAsync(this.getHTML()),
        ariaLabel: this.t('source.ariaLabel', {
          name: this.options.ariaLabel ?? this.t('editor.ariaLabel'),
        }),
        readOnly: this.readOnly,
        preview: this.options.sourcePreview,
        breakpoints: this.options.breakpoints,
        onChange: (value) => {
          this.options.onChange?.({ html: value, json: this.getJSON() });
        },
        onApply: () => {
          this.exitSourceMode(true);
        },
        // Escape and Cancel discard the source edits; Apply and Mod-Enter commit them.
        onExit: () => {
          this.exitSourceMode(false);
        },
        checkLossy: hasUnsupportedMarkup,
        renderHeader: (host) => {
          const handles = this.options.plugins
            .flatMap((plugin) => plugin.sourceHeader ?? [])
            .map((contribution) => contribution(this));

          for (const handle of handles) host.append(handle.element);

          return () => {
            for (const handle of handles) handle.destroy?.();
          };
        },
      });

      container.append(editor.element);
      this.content.after(container);

      this.sourceContainer = container;
      this.sourceEditor = editor;
      this.content.hidden = true;
      this.root.classList.add('td-editor--source');

      editor.focus();
      this.announce(this.t('editor.sourceModeOn'));
      return true;
    } finally {
      this.sourcePending = false;
      this.toolbar?.update(this.isSourceMode);
    }
  }

  private exitSourceMode(apply: boolean): void {
    const editor = this.sourceEditor;
    const container = this.sourceContainer;
    const value = apply ? editor?.getValue() : undefined;

    editor?.destroy();
    container?.remove();
    this.sourceEditor = null;
    this.sourceContainer = null;
    this.content.hidden = false;
    this.root.classList.remove('td-editor--source');

    if (value != null) {
      const nextHtml = serializeHtml(parseHtml(value));
      if (nextHtml !== serializeHtml(this.view.state.doc)) this.setHTML(value);
    } else {
      // Source edits were discarded, but hosts may have previewed them through onChange.
      const payload = { html: this.getHTML(), json: this.getJSON() };
      this.events.emit('change', payload);
      this.options.onChange?.(payload);
    }

    this.toolbar?.update(false);
    this.announce(this.t('editor.sourceModeOff'));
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
    if (handled) this.announceCommandResult(command);
    return handled;
  }

  private announceCommandResult(command: ToolbarCommand): void {
    switch (command) {
      case 'bold':
      case 'italic':
      case 'underline':
      case 'strike':
      case 'code':
      case 'superscript':
      case 'subscript':
        this.announce(
          this.t(this.isActive(command) ? 'editor.formattingOn' : 'editor.formattingOff', {
            command: this.t(`command.${command}`),
          }),
        );
        break;
      case 'paragraph':
      case 'h1':
      case 'h2':
      case 'h3':
        this.announce(this.t('editor.blockApplied', { command: this.t(`command.${command}`) }));
        break;
      case 'bulletList':
      case 'orderedList':
      case 'taskList':
      case 'blockquote':
        this.announce(
          this.t(this.isActive(command) ? 'editor.blockApplied' : 'editor.blockRemoved', {
            command: this.t(`command.${command}`),
          }),
        );
        break;
      case 'undo':
      case 'redo':
      case 'clearFormatting':
        this.announce(this.t(`editor.${command}Done`));
        break;
    }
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

  /** Runs a command registered by a plugin. Returns false for unknown commands. */
  runCommand(name: string): boolean {
    if (this.readOnly || this.isSourceMode) return false;

    const command = this.registry.command(name);
    if (!command) return false;

    const handled = command(this.view.state, this.view.dispatch, this.view);
    if (handled) this.focus();
    return handled;
  }

  /** Lists the command names contributed by registered plugins. */
  get pluginCommands(): string[] {
    return this.registry.names();
  }

  /** Lists the dialog names contributed by plugins. */
  get dialogNames(): string[] {
    return this.dialogs.names;
  }

  /** Opens a plugin dialog by name. Returns false for an unknown name. */
  openDialog(name: string): boolean {
    if (this.destroyed) return false;
    return this.dialogs.openDialog(name);
  }

  /** Closes an open plugin dialog, restoring focus to the element that opened it. */
  closeDialog(name: string): boolean {
    return this.dialogs.closeDialog(name);
  }

  /** Reports whether a plugin dialog is currently open. */
  isDialogOpen(name: string): boolean {
    return this.dialogs.isOpen(name);
  }

  /** Starts a command chain that dispatches all successful commands as one batch. */
  chain(): TedditorCommandChain {
    return new TedditorCommandChain(this);
  }

  /** Builds a toolbar for a new config, replacing the old one in place. */
  private rebuildToolbar(config: NormalizedTedditorConfig): void {
    const old = this.toolbar;
    const items =
      config.toolbar && config.sourceMode === false
        ? config.toolbar.filter((item) => item !== 'source')
        : config.toolbar;

    this.toolbar = items ? createToolbar(this, items) : null;

    if (this.toolbar) {
      applySlotClass(this.toolbar.element, config, 'toolbar');
      this.toolbar.update(this.isSourceMode);

      if (old) {
        old.element.before(this.toolbar.element);
        old.destroy();
      } else {
        this.root.prepend(this.toolbar.element);
      }
    } else {
      old?.destroy();
    }
  }

  /** Re-creates status-bar entries, e.g. after a locale or statusBar option change. */
  private rebuildStatusBar(config: NormalizedTedditorConfig): void {
    this.statusBar?.destroy();
    this.statusBar = null;

    if (!config.statusBar) return;

    const contributions = config.plugins.flatMap((plugin) => plugin.statusBar ?? []);
    this.statusBar = createStatusBar(this, contributions);

    if (this.statusBar) {
      applySlotClass(this.statusBar.element, config, 'statusBar');
      this.content.after(this.statusBar.element);
    }
  }

  private replaceSlotClasses(
    before: NormalizedTedditorConfig,
    after: NormalizedTedditorConfig,
  ): void {
    const slots: Array<[HTMLElement | null, TedditorSlot]> = [
      [this.root, 'root'],
      [this.toolbar?.element ?? null, 'toolbar'],
      [this.content, 'content'],
      [this.statusBar?.element ?? null, 'statusBar'],
    ];

    for (const [element, slot] of slots) {
      if (!element) continue;

      for (const name of (before.classNames[slot] ?? '').split(/\s+/)) {
        if (name) element.classList.remove(name);
      }
      for (const name of (after.classNames[slot] ?? '').split(/\s+/)) {
        if (name) element.classList.add(name);
      }
    }
  }

  private runPluginSetups(): void {
    try {
      for (const entry of this.registry.setups) {
        const cleanup = entry.setup(
          { editor: this, root: this.root, plugin: entry.name },
          entry.options,
        );

        if (typeof cleanup === 'function') this.pluginCleanups.push(cleanup);
      }
    } catch (error) {
      this.runPluginCleanups();
      this.destroy();
      throw error;
    }
  }

  private runPluginCleanups(): void {
    while (this.pluginCleanups.length > 0) {
      const cleanup = this.pluginCleanups.pop();
      if (!cleanup) continue;

      try {
        cleanup();
      } catch (error) {
        this.reportError(toTedditorError(error));
      }
    }
  }

  destroy(): void {
    this.destroyed = true;

    this.runPluginCleanups();

    for (const entry of this.uploads.values()) entry.controller.abort();
    this.uploads.clear();
    this.failedUploads.clear();

    this.events.clear();
    this.dialogs.destroy();
    this.linkDialog?.destroy();
    this.linkDialog = null;
    this.imageDialog?.destroy();
    this.imageDialog = null;
    this.tableCaptionDialog?.destroy();
    this.tableCaptionDialog = null;
    this.browseModal?.destroy();
    this.browseModal = null;
    this.sourceEditor?.destroy();
    this.sourceContainer?.remove();
    this.sourceEditor = null;
    this.sourceContainer = null;
    this.statusBar?.destroy();
    this.statusBar = null;
    this.toolbar?.destroy();
    this.contentStyles.destroy();
    this.view.destroy();
    this.root.remove();
  }

  private async uploadImage(
    file: File,
    uploadId: string,
    signal: AbortSignal,
  ): Promise<ImageOptions> {
    const adapter = this.fileManager;

    if (!adapter?.upload) {
      if (signal.aborted) throw new FileManagerError('upload-aborted', 'Upload was aborted.');
      return { src: await readFileAsDataUrl(file) };
    }

    const item = await adapter.upload(file, {
      signal,
      onProgress: (progress) => {
        this.emitUpload('tedditor:upload-progress', {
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
      ...(item.srcset !== undefined ? { srcset: item.srcset } : {}),
      ...(item.sizes !== undefined ? { sizes: item.sizes } : {}),
    };
  }

  /**
   * Joins an upload follow-up transaction to the transaction that first added the preview. ProseMirror
   * groups history events by time and locality, so restoring the preview's timestamp makes the final
   * image (or its removal) part of the same undo/redo step instead of leaving a stale preview behind.
   */
  private mergeUploadHistory(tr: Transaction, time: number | null): void {
    if (time != null) tr.setTime(time);
  }

  private emitUpload(name: string, detail: Record<string, unknown>): void {
    this.root.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  private reportError(error: TedditorError): void {
    this.events.emit('error', error);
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
    this.statusBar?.update();

    if (transaction.docChanged) {
      this.contentStyles.update(state.doc);

      const payload = {
        html: this.getHTML(),
        json: this.getJSON(),
      };
      this.events.emit('change', payload);
      this.options.onChange?.(payload);
    }

    if (!state.selection.eq(previousSelection)) {
      const payload = {
        from: state.selection.from,
        to: state.selection.to,
        empty: state.selection.empty,
      };
      this.events.emit('selection', payload);
      this.options.onSelection?.(payload);
    }
  };

  private execute(command: ToolbarCommand, apply = true): boolean {
    if (this.isSourceMode && command !== 'source') return false;

    return this.executeCommand(command, this.view.state, apply ? this.view.dispatch : undefined);
  }

  /** Runs a built-in command against a supplied state. Used by chain() and toolbar updates. */
  executeCommand(
    command: ToolbarCommand,
    state: EditorState,
    dispatch?: (transaction: Transaction) => void,
  ): boolean {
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
        if (dispatch) this.openLinkDialog();
        return Boolean(dispatch);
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
        if (dispatch) void this.pickImage();
        return Boolean(dispatch);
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
      case 'splitCell':
        return commands.tableSplitCell(state, dispatch, view);
      case 'headerRow':
        return commands.tableToggleHeaderRow(state, dispatch, view);
      case 'headerColumn':
        return commands.tableToggleHeaderColumn(state, dispatch, view);
      case 'distributeColumns':
        return commands.tableDistributeColumns(state, dispatch, view);
      case 'striped':
        return commands.toggleTableStyle('striped')(state, dispatch, view);
      case 'bordered':
        return commands.toggleTableStyle('bordered')(state, dispatch, view);
      case 'compact':
        return commands.toggleTableStyle('compact')(state, dispatch, view);
      case 'deleteTable':
        return commands.tableDelete(state, dispatch, view);
      case 'spacing':
        return false;
      case 'source':
        if (dispatch) void this.toggleSourceMode();
        return Boolean(dispatch);
      case 'undo':
        return commands.undoCommand(state, dispatch, view);
      case 'redo':
        return commands.redoCommand(state, dispatch, view);
    }
  }
}

export function createEditor(config: TedditorConfig): TedditorEditor {
  return new TedditorEditor(config);
}

/**
 * Accumulates commands and dispatches them together when `run()` is called. If any command fails,
 * the whole chain is discarded, matching the behaviour of other editor command APIs.
 */
export class TedditorCommandChain {
  private state: EditorState;
  private readonly transactions: Transaction[] = [];
  private failed = false;
  private focusRequested = false;

  constructor(private readonly editor: TedditorEditor) {
    this.state = editor.state;
  }

  private dispatch = (transaction: Transaction): void => {
    this.state = this.state.apply(transaction);
    this.transactions.push(transaction);
  };

  private apply(command: ToolbarCommand): this {
    if (this.failed) return this;

    if (!this.editor.executeCommand(command, this.state, this.dispatch)) {
      this.failed = true;
    }

    return this;
  }

  private applyCommand(command: Command): this {
    if (this.failed) return this;

    if (!command(this.state, this.dispatch, this.editor.view)) {
      this.failed = true;
    }

    return this;
  }

  toggleBold(): this {
    return this.apply('bold');
  }

  toggleItalic(): this {
    return this.apply('italic');
  }

  toggleUnderline(): this {
    return this.apply('underline');
  }

  toggleStrikethrough(): this {
    return this.apply('strike');
  }

  toggleCode(): this {
    return this.apply('code');
  }

  toggleSuperscript(): this {
    return this.apply('superscript');
  }

  toggleSubscript(): this {
    return this.apply('subscript');
  }

  setParagraph(): this {
    return this.apply('paragraph');
  }

  /** Sets a heading level from 1 to 6. */
  setHeading(level: 1 | 2 | 3 | 4 | 5 | 6): this {
    return this.applyCommand(commands.setHeading(level));
  }

  toggleBulletList(): this {
    return this.apply('bulletList');
  }

  toggleOrderedList(): this {
    return this.apply('orderedList');
  }

  toggleTaskList(): this {
    return this.apply('taskList');
  }

  toggleBlockquote(): this {
    return this.apply('blockquote');
  }

  setAlignment(alignment: AlignmentValue | null): this {
    return this.applyCommand(commands.setAlignment(alignment));
  }

  setSpacing(spacing: SpacingValue | null): this {
    return this.applyCommand(commands.setSpacing(spacing));
  }

  setColor(color: TextColorValue | null): this {
    return this.applyCommand(commands.setTextColor(color));
  }

  setHighlight(color: TextColorValue | null): this {
    return this.applyCommand(commands.setHighlight(color));
  }

  setLink(options: LinkOptions): this {
    return this.applyCommand(commands.setLink(options));
  }

  removeLink(): this {
    return this.applyCommand(commands.removeLink);
  }

  clearFormatting(): this {
    return this.applyCommand(commands.clearFormatting);
  }

  insertTable(options?: InsertTableOptions): this {
    return this.applyCommand(commands.insertTable(options));
  }

  /** Focuses the editor after the chain runs. */
  focus(): this {
    this.focusRequested = true;
    return this;
  }

  /** Reports whether every command so far can run. */
  get can(): boolean {
    return !this.failed;
  }

  /** Dispatches the accumulated transactions. Returns false when nothing changed. */
  run(): boolean {
    if (this.focusRequested) this.editor.focus();

    if (this.failed || this.transactions.length === 0) {
      this.transactions.length = 0;
      return false;
    }

    for (const transaction of this.transactions) {
      this.editor.view.dispatch(transaction);
    }

    this.transactions.length = 0;
    return true;
  }
}
