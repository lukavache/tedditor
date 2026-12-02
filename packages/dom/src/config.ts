import {
  assertPlugin,
  type BreakpointMap,
  type ImageLoading,
  isImageLoading,
  type PluginCleanup,
  type PluginSetupContext,
  resolveBreakpoints,
  type TedditorPlugin,
} from '@tedditor/core';
import type { FileManagerAdapter } from '@tedditor/file-manager';
import type { I18nOptions } from '@tedditor/i18n';
import type { Command } from 'prosemirror-state';
import type { DialogContribution } from './dialogs';
import type { TedditorEditor } from './editor';
import type { MenuItem } from './menu';
import type { DomNodeViewFactory } from './node-views';
import type { SlashMenuItem } from './slash-menu';
import type { StatusBarContribution, StatusBarHandle } from './statusbar';
import { isToolbarItem, type ToolbarCommand, type ToolbarItem, toolbarPresets } from './toolbar';

/** A keymap binding: a built-in toolbar command name or a raw ProseMirror command. */
export type ShortcutBinding = ToolbarCommand | Command;

export type TedditorTheme = 'light' | 'dark' | 'auto' | 'high-contrast';

/** Styling slots that accept extra class names through `classNames`. */
export type TedditorSlot = 'root' | 'toolbar' | 'content' | 'statusBar';

/** A rendered contribution to the source-mode header. */
export type SourceHeaderContribution = (editor: TedditorEditor) => StatusBarHandle;

/** A plugin that can also add toolbar, menu, dialog and status-bar contributions. */
export interface TedditorDomPlugin<Options = Record<string, unknown>>
  extends Omit<TedditorPlugin<Options, TedditorEditor>, 'setup'> {
  /** Items appended to the end of the toolbar. */
  toolbar?: ToolbarItem[];
  /** Items prepended to the start of the toolbar. */
  toolbarStart?: ToolbarItem[];
  /** Items appended to the selection bubble menu. */
  bubbleMenu?: MenuItem[];
  /** Items appended to the selected-image toolbar. */
  imageToolbar?: MenuItem[];
  /** Items appended to the floating table toolbar. */
  tableToolbar?: MenuItem[];
  /** Items appended to the table context menu. */
  tableContextMenu?: MenuItem[];
  /** Commands added to the slash menu. */
  slashMenu?: SlashMenuItem[];
  /** Elements rendered in the source-mode header. */
  sourceHeader?: SourceHeaderContribution[];
  /** Named dialogs openable with `editor.openDialog(name)`. */
  dialogs?: DialogContribution[];
  /** DOM-first custom node views keyed by schema node name. */
  nodeViews?: Record<string, DomNodeViewFactory>;
  /** Status-bar entries rendered under the editor. */
  statusBar?: StatusBarContribution[];
  /** Called once after the editor view is created; return a cleanup for `destroy()`. */
  setup?(context: PluginSetupContext<TedditorEditor>, options: Options): void | PluginCleanup;
}

export interface TedditorConfig {
  target: Element | string;
  content?: string;
  toolbar?: ToolbarItem[] | keyof typeof toolbarPresets | false;
  theme?: TedditorTheme;
  readOnly?: boolean;
  placeholder?: string;
  autofocus?: boolean;
  /** Accessible name for the editable region. Defaults to a translated "Rich text editor". */
  ariaLabel?: string;
  /** Locale catalog and per-editor message overrides. */
  i18n?: I18nOptions;
  /** Extra class names for editor slots. */
  classNames?: Partial<Record<TedditorSlot, string>>;
  /**
   * Keymap overrides, e.g. `{ 'Mod-b': 'bold', 'Mod-k': 'link' }`. Values are built-in command
   * names or raw ProseMirror commands. Overrides win over the default keymap.
   */
  shortcuts?: Record<string, ShortcutBinding>;
  /** Show the source-mode toggle in the toolbar. Defaults to true. */
  sourceMode?: boolean;
  /** Show a live, sandboxed preview beside the HTML source editor. Defaults to false. */
  sourcePreview?: boolean;
  /** Show a compact formatting menu next to text selections. Defaults to true. */
  bubbleMenu?: boolean;
  /** Show the floating actions toolbar when an image is selected. Defaults to true. */
  imageToolbar?: boolean;
  /** Show the floating actions toolbar while the cursor is inside a table. Defaults to true. */
  tableToolbar?: boolean;
  /** Show a table actions menu on right-click inside a table. Defaults to true. */
  tableContextMenu?: boolean;
  /** Show the plugin-contributed status bar. Defaults to true. */
  statusBar?: boolean;
  /** Show the `/` slash-command menu. Defaults to true. */
  slashMenu?: boolean;
  /** CSP nonce applied to generated spacing styles. */
  cspNonce?: string;
  /** Editor-width thresholds used by responsive spacing. Defaults to 640/768/1024/1280px. */
  breakpoints?: Partial<BreakpointMap>;
  /** Native loading strategy for images inserted through the editor. Defaults to "lazy". */
  imageLoading?: ImageLoading | false;
  /** Upload/browse adapter for images and attachments. Without one, images are inlined as data URLs. */
  fileManager?: FileManagerAdapter;
  /** Core plugins contributing ProseMirror plugins, commands, toolbar and status-bar items. */
  plugins?: TedditorDomPlugin[];
  onChange?: (payload: { html: string; json: Record<string, unknown> }) => void;
  onSelection?: (selection: { from: number; to: number; empty: boolean }) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onReady?: (editor: TedditorEditor) => void;
  onError?: (error: Error & { code?: string; cause?: unknown }) => void;
}

/** Config after defaults are applied and values are validated. */
export interface NormalizedTedditorConfig
  extends Omit<
    TedditorConfig,
    | 'theme'
    | 'toolbar'
    | 'plugins'
    | 'readOnly'
    | 'sourceMode'
    | 'sourcePreview'
    | 'bubbleMenu'
    | 'imageToolbar'
    | 'tableToolbar'
    | 'tableContextMenu'
    | 'statusBar'
    | 'slashMenu'
    | 'classNames'
    | 'shortcuts'
    | 'imageLoading'
    | 'autofocus'
    | 'breakpoints'
  > {
  theme: TedditorTheme;
  toolbar: ToolbarItem[] | null;
  plugins: TedditorDomPlugin[];
  readOnly: boolean;
  sourceMode: boolean;
  sourcePreview: boolean;
  bubbleMenu: boolean;
  imageToolbar: boolean;
  tableToolbar: boolean;
  tableContextMenu: boolean;
  statusBar: boolean;
  slashMenu: boolean;
  classNames: Partial<Record<TedditorSlot, string>>;
  shortcuts: Record<string, ShortcutBinding>;
  imageLoading: ImageLoading | null;
  autofocus: boolean;
  breakpoints: BreakpointMap;
}

const THEMES: readonly TedditorTheme[] = ['light', 'dark', 'auto', 'high-contrast'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function assertBoolean(name: keyof TedditorConfig, value: unknown): void {
  if (value !== undefined && typeof value !== 'boolean') {
    throw new TypeError(`Tedditor: "${name}" must be a boolean.`);
  }
}

function assertString(name: keyof TedditorConfig, value: unknown): void {
  if (value !== undefined && typeof value !== 'string') {
    throw new TypeError(`Tedditor: "${name}" must be a string.`);
  }
}

function assertCallback(name: keyof TedditorConfig, value: unknown): void {
  if (value !== undefined && typeof value !== 'function') {
    throw new TypeError(`Tedditor: "${name}" must be a function.`);
  }
}

function assertToolbarItems(
  items: readonly unknown[],
  source: string,
): asserts items is ToolbarItem[] {
  for (const item of items) {
    if (!isToolbarItem(item)) {
      throw new TypeError(
        `Tedditor: ${source} contains an unsupported toolbar item "${String(item)}".`,
      );
    }
  }
}

/** Menu slots accept buttons, render callbacks and separators (no selects or bare commands). */
function assertMenuItems(items: readonly unknown[], source: string): asserts items is MenuItem[] {
  for (const item of items) {
    if (item === '|') continue;

    if (typeof item === 'string') {
      throw new TypeError(`Tedditor: ${source} contains an unsupported menu item "${item}".`);
    }

    if (!isToolbarItem(item) || (item as Exclude<ToolbarItem, string>).type === 'select') {
      throw new TypeError(
        `Tedditor: ${source} contains an unsupported menu item "${String(item)}".`,
      );
    }
  }
}

function assertSlashItems(
  items: readonly unknown[],
  source: string,
): asserts items is SlashMenuItem[] {
  for (const item of items) {
    if (!isRecord(item)) {
      throw new TypeError(`Tedditor: ${source} must contain slash-menu objects.`);
    }

    if (typeof item.name !== 'string' || !item.name.trim()) {
      throw new TypeError(`Tedditor: ${source} has a slash item without a name.`);
    }

    if (typeof item.title !== 'string' || !item.title.trim()) {
      throw new TypeError(`Tedditor: ${source} slash item "${item.name}" needs a title.`);
    }

    if (typeof item.run !== 'function') {
      throw new TypeError(`Tedditor: ${source} slash item "${item.name}" needs a run function.`);
    }

    if (item.keywords !== undefined && !Array.isArray(item.keywords)) {
      throw new TypeError(
        `Tedditor: ${source} slash item "${item.name}" keywords must be an array.`,
      );
    }
  }
}

function resolveToolbar(
  toolbar: TedditorConfig['toolbar'],
  plugins: readonly TedditorDomPlugin[],
): ToolbarItem[] | null {
  if (toolbar === false) return null;

  let items: ToolbarItem[];

  if (toolbar === undefined) {
    items = [...toolbarPresets.full];
  } else if (typeof toolbar === 'string') {
    const preset = toolbarPresets[toolbar];
    if (!preset) {
      throw new TypeError(
        `Tedditor: unknown toolbar preset "${toolbar}". Use "full", "minimal", "none" or an array.`,
      );
    }
    items = [...preset];
  } else if (Array.isArray(toolbar)) {
    assertToolbarItems(toolbar, 'the toolbar array');
    items = [...toolbar];
  } else {
    throw new TypeError('Tedditor: "toolbar" must be a preset name, an array or false.');
  }

  const startItems = plugins.flatMap((plugin) => plugin.toolbarStart ?? []);
  const pluginItems = plugins.flatMap((plugin) => plugin.toolbar ?? []);

  if (startItems.length > 0) {
    items = [...startItems, ...(items.length > 0 ? (['|'] as const) : []), ...items];
  }

  if (pluginItems.length > 0) {
    if (items.length > 0 && items[items.length - 1] !== '|') items.push('|');
    items.push(...pluginItems);
  }

  return items;
}

function resolvePlugins(plugins: TedditorConfig['plugins']): TedditorDomPlugin[] {
  if (plugins === undefined) return [];
  if (!Array.isArray(plugins)) {
    throw new TypeError('Tedditor: "plugins" must be an array.');
  }

  const names = new Set<string>();
  const dialogNames = new Set<string>();

  for (const plugin of plugins) {
    assertPlugin(plugin);

    if (plugin.toolbar !== undefined) {
      if (!Array.isArray(plugin.toolbar)) {
        throw new TypeError(`Tedditor: plugin "${plugin.name}" toolbar must be an array.`);
      }
      assertToolbarItems(plugin.toolbar, `plugin "${plugin.name}"`);
    }

    if (plugin.toolbarStart !== undefined) {
      if (!Array.isArray(plugin.toolbarStart)) {
        throw new TypeError(`Tedditor: plugin "${plugin.name}" toolbarStart must be an array.`);
      }
      assertToolbarItems(plugin.toolbarStart, `plugin "${plugin.name}" toolbarStart`);
    }

    for (const slot of [
      'bubbleMenu',
      'imageToolbar',
      'tableToolbar',
      'tableContextMenu',
    ] as const) {
      const items = plugin[slot];
      if (items === undefined) continue;

      if (!Array.isArray(items)) {
        throw new TypeError(`Tedditor: plugin "${plugin.name}" ${slot} must be an array.`);
      }

      assertMenuItems(items, `plugin "${plugin.name}" ${slot}`);
    }

    if (plugin.slashMenu !== undefined) {
      if (!Array.isArray(plugin.slashMenu)) {
        throw new TypeError(`Tedditor: plugin "${plugin.name}" slashMenu must be an array.`);
      }
      assertSlashItems(plugin.slashMenu, `plugin "${plugin.name}"`);
    }

    if (plugin.sourceHeader !== undefined) {
      if (!Array.isArray(plugin.sourceHeader)) {
        throw new TypeError(`Tedditor: plugin "${plugin.name}" sourceHeader must be an array.`);
      }
      for (const contribution of plugin.sourceHeader) {
        if (typeof contribution !== 'function') {
          throw new TypeError(
            `Tedditor: plugin "${plugin.name}" sourceHeader entries must be functions.`,
          );
        }
      }
    }

    if (plugin.dialogs !== undefined) {
      if (!Array.isArray(plugin.dialogs)) {
        throw new TypeError(`Tedditor: plugin "${plugin.name}" dialogs must be an array.`);
      }

      for (const dialog of plugin.dialogs) {
        if (!isRecord(dialog) || typeof dialog.name !== 'string' || !dialog.name.trim()) {
          throw new TypeError(`Tedditor: plugin "${plugin.name}" dialogs need a non-empty name.`);
        }

        if (typeof dialog.create !== 'function') {
          throw new TypeError(
            `Tedditor: plugin "${plugin.name}" dialog "${dialog.name}" needs a create function.`,
          );
        }

        if (dialogNames.has(dialog.name)) {
          throw new TypeError(
            `Tedditor: dialog "${dialog.name}" was registered by more than one plugin.`,
          );
        }
        dialogNames.add(dialog.name);
      }
    }

    if (plugin.nodeViews !== undefined) {
      if (!isRecord(plugin.nodeViews)) {
        throw new TypeError(`Tedditor: plugin "${plugin.name}" nodeViews must be an object.`);
      }

      for (const [nodeName, factory] of Object.entries(plugin.nodeViews)) {
        if (!nodeName.trim() || typeof factory !== 'function') {
          throw new TypeError(
            `Tedditor: plugin "${plugin.name}" nodeViews["${nodeName}"] must be a function.`,
          );
        }
      }
    }

    if (plugin.statusBar !== undefined) {
      if (!Array.isArray(plugin.statusBar)) {
        throw new TypeError(`Tedditor: plugin "${plugin.name}" statusBar must be an array.`);
      }

      for (const contribution of plugin.statusBar) {
        if (typeof contribution !== 'function') {
          throw new TypeError(
            `Tedditor: plugin "${plugin.name}" statusBar entries must be functions.`,
          );
        }
      }
    }

    if (names.has(plugin.name)) {
      throw new TypeError(`Tedditor: plugin "${plugin.name}" was registered more than once.`);
    }
    names.add(plugin.name);
  }

  return [...plugins];
}

const SLOTS: readonly TedditorSlot[] = ['root', 'toolbar', 'content', 'statusBar'];

function resolveClassNames(value: unknown): Partial<Record<TedditorSlot, string>> {
  if (value === undefined) return {};
  if (!isRecord(value)) {
    throw new TypeError('Tedditor: "classNames" must be an object.');
  }

  const result: Partial<Record<TedditorSlot, string>> = {};

  for (const [slot, className] of Object.entries(value)) {
    if (!(SLOTS as readonly string[]).includes(slot)) {
      throw new TypeError(`Tedditor: unknown classNames slot "${slot}". Use ${SLOTS.join(', ')}.`);
    }

    if (typeof className !== 'string') {
      throw new TypeError(`Tedditor: classNames.${slot} must be a string.`);
    }

    if (className.trim()) result[slot as TedditorSlot] = className;
  }

  return result;
}

function resolveShortcuts(value: unknown): Record<string, ShortcutBinding> {
  if (value === undefined) return {};
  if (!isRecord(value)) {
    throw new TypeError('Tedditor: "shortcuts" must be an object.');
  }

  for (const [key, binding] of Object.entries(value)) {
    if (!key.trim()) {
      throw new TypeError('Tedditor: shortcut keys must be non-empty strings.');
    }

    if (typeof binding !== 'string' && typeof binding !== 'function') {
      throw new TypeError(
        `Tedditor: shortcut "${key}" must be a command name or a ProseMirror command.`,
      );
    }

    if (typeof binding === 'string' && !binding.trim()) {
      throw new TypeError(`Tedditor: shortcut "${key}" must name a command.`);
    }
  }

  return value as Record<string, ShortcutBinding>;
}

function resolveI18n(value: unknown): I18nOptions | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    throw new TypeError('Tedditor: "i18n" must be an object.');
  }

  if (value.locale !== undefined && typeof value.locale !== 'string') {
    throw new TypeError('Tedditor: i18n.locale must be a string.');
  }

  if (value.dir !== undefined && value.dir !== 'ltr' && value.dir !== 'rtl') {
    throw new TypeError('Tedditor: i18n.dir must be "ltr" or "rtl".');
  }

  if (value.messages !== undefined) {
    if (!isRecord(value.messages)) {
      throw new TypeError('Tedditor: i18n.messages must be an object of strings.');
    }

    for (const [key, message] of Object.entries(value.messages)) {
      if (typeof message !== 'string') {
        throw new TypeError(`Tedditor: i18n.messages["${key}"] must be a string.`);
      }
    }
  }

  return value as I18nOptions;
}

/**
 * Applies defaults and validates the public config. Validation happens before any DOM is touched so
 * typos fail fast with an actionable message.
 */
export function normalizeConfig(config: TedditorConfig): NormalizedTedditorConfig {
  if (!isRecord(config)) {
    throw new TypeError('Tedditor: createEditor() expects a config object.');
  }

  if (config.target === undefined || config.target === null || config.target === '') {
    throw new TypeError('Tedditor: "target" is required (an element or a CSS selector).');
  }

  if (
    typeof config.target !== 'string' &&
    !(typeof Element !== 'undefined' && config.target instanceof Element)
  ) {
    throw new TypeError('Tedditor: "target" must be an Element or a CSS selector.');
  }

  assertString('content', config.content);
  assertString('placeholder', config.placeholder);
  assertString('ariaLabel', config.ariaLabel);
  assertString('cspNonce', config.cspNonce);
  assertBoolean('readOnly', config.readOnly);
  assertBoolean('autofocus', config.autofocus);
  assertBoolean('sourceMode', config.sourceMode);
  assertBoolean('sourcePreview', config.sourcePreview);
  assertBoolean('bubbleMenu', config.bubbleMenu);
  assertBoolean('imageToolbar', config.imageToolbar);
  assertBoolean('tableToolbar', config.tableToolbar);
  assertBoolean('tableContextMenu', config.tableContextMenu);
  assertBoolean('statusBar', config.statusBar);
  assertBoolean('slashMenu', config.slashMenu);

  let breakpoints: BreakpointMap;

  try {
    breakpoints = resolveBreakpoints(config.breakpoints);
  } catch (error) {
    throw new TypeError(`Tedditor: ${(error as Error).message}`);
  }

  if (
    config.imageLoading !== undefined &&
    config.imageLoading !== false &&
    !isImageLoading(config.imageLoading)
  ) {
    throw new TypeError('Tedditor: "imageLoading" must be "lazy", "eager" or false.');
  }

  if (config.theme !== undefined && !THEMES.includes(config.theme)) {
    throw new TypeError('Tedditor: "theme" must be "light", "dark", "auto" or "high-contrast".');
  }

  const classNames = resolveClassNames(config.classNames);
  const shortcuts = resolveShortcuts(config.shortcuts);
  const i18n = resolveI18n(config.i18n);

  for (const callback of [
    'onChange',
    'onSelection',
    'onFocus',
    'onBlur',
    'onReady',
    'onError',
  ] as const) {
    assertCallback(callback, config[callback]);
  }

  const plugins = resolvePlugins(config.plugins);

  return {
    ...config,
    theme: config.theme ?? 'light',
    toolbar: resolveToolbar(config.toolbar, plugins),
    readOnly: config.readOnly ?? false,
    sourceMode: config.sourceMode ?? true,
    sourcePreview: config.sourcePreview ?? false,
    bubbleMenu: config.bubbleMenu ?? true,
    imageToolbar: config.imageToolbar ?? true,
    tableToolbar: config.tableToolbar ?? true,
    tableContextMenu: config.tableContextMenu ?? true,
    statusBar: config.statusBar ?? true,
    slashMenu: config.slashMenu ?? true,
    classNames,
    shortcuts,
    i18n,
    imageLoading: config.imageLoading === false ? null : (config.imageLoading ?? 'lazy'),
    autofocus: config.autofocus ?? false,
    breakpoints,
    plugins,
  };
}
