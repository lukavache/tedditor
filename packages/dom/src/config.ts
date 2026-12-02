import {
  assertPlugin,
  type BreakpointMap,
  type ImageLoading,
  isImageLoading,
  resolveBreakpoints,
  type TedditorPlugin,
} from '@tedditor/core';
import type { FileManagerAdapter } from '@tedditor/file-manager';
import type { TedditorEditor } from './editor';
import { isToolbarItem, type ToolbarItem, toolbarPresets } from './toolbar';

export type TedditorTheme = 'light' | 'dark' | 'auto';

/** A plugin that can also add items to the editor toolbar. */
export interface TedditorDomPlugin extends TedditorPlugin {
  toolbar?: ToolbarItem[];
}

export interface TedditorConfig {
  target: Element | string;
  content?: string;
  toolbar?: ToolbarItem[] | keyof typeof toolbarPresets | false;
  theme?: TedditorTheme;
  readOnly?: boolean;
  placeholder?: string;
  autofocus?: boolean;
  /** Accessible name for the editable region. */
  ariaLabel?: string;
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
  /** CSP nonce applied to generated spacing styles. */
  cspNonce?: string;
  /** Editor-width thresholds used by responsive spacing. Defaults to 640/768/1024/1280px. */
  breakpoints?: Partial<BreakpointMap>;
  /** Native loading strategy for images inserted through the editor. Defaults to "lazy". */
  imageLoading?: ImageLoading | false;
  /** Upload/browse adapter for images and attachments. Without one, images are inlined as data URLs. */
  fileManager?: FileManagerAdapter;
  /** Core plugins contributing ProseMirror plugins, commands and toolbar items. */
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
  imageLoading: ImageLoading | null;
  autofocus: boolean;
  breakpoints: BreakpointMap;
}

const THEMES: readonly TedditorTheme[] = ['light', 'dark', 'auto'];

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

  const pluginItems = plugins.flatMap((plugin) => plugin.toolbar ?? []);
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

  for (const plugin of plugins) {
    assertPlugin(plugin);

    if (plugin.toolbar !== undefined) {
      if (!Array.isArray(plugin.toolbar)) {
        throw new TypeError(`Tedditor: plugin "${plugin.name}" toolbar must be an array.`);
      }
      assertToolbarItems(plugin.toolbar, `plugin "${plugin.name}"`);
    }

    if (names.has(plugin.name)) {
      throw new TypeError(`Tedditor: plugin "${plugin.name}" was registered more than once.`);
    }
    names.add(plugin.name);
  }

  return [...plugins];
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
    throw new TypeError('Tedditor: "theme" must be "light", "dark" or "auto".');
  }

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
    imageLoading: config.imageLoading === false ? null : (config.imageLoading ?? 'lazy'),
    autofocus: config.autofocus ?? false,
    breakpoints,
    plugins,
  };
}
