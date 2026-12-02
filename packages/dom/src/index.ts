export {
  type NormalizedTedditorConfig,
  normalizeConfig,
  type ShortcutBinding,
  type TedditorConfig,
  type TedditorDomPlugin,
  type TedditorSlot,
  type TedditorTheme,
} from './config';
export {
  createEditor,
  TedditorCommandChain,
  TedditorEditor,
  type TedditorSelectionInfo,
} from './editor';
export {
  defineTedditorElement,
  TedditorEditorElement,
  type TedditorElementChangeDetail,
  type TedditorElementEventMap,
  type TedditorElementEventName,
  type TedditorElementReadyDetail,
  type TedditorElementSelectionDetail,
} from './element';
export {
  type AutosaveOptions,
  autosave,
  type WordCountOptions,
  wordCount,
} from './reference-plugins';
export {
  createStatusBar,
  type StatusBar,
  type StatusBarContribution,
  type StatusBarHandle,
} from './statusbar';
export {
  type Toolbar,
  type ToolbarButtonItem,
  type ToolbarCommand,
  type ToolbarItem,
  type ToolbarRenderItem,
  type ToolbarSelectItem,
  type ToolbarSelectName,
  toolbarPresets,
} from './toolbar';
