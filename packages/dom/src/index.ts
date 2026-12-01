export {
  type NormalizedTedditorConfig,
  normalizeConfig,
  type TedditorConfig,
  type TedditorDomPlugin,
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
  type Toolbar,
  type ToolbarCommand,
  type ToolbarItem,
  type ToolbarSelectItem,
  type ToolbarSelectName,
  toolbarPresets,
} from './toolbar';
