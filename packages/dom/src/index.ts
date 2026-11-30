export {
  type NormalizedTadditorConfig,
  normalizeConfig,
  type TadditorConfig,
  type TadditorDomPlugin,
  type TadditorTheme,
} from './config';
export {
  createEditor,
  TadditorCommandChain,
  TadditorEditor,
  type TadditorSelectionInfo,
} from './editor';
export {
  defineTadditorElement,
  TadditorEditorElement,
  type TadditorElementChangeDetail,
  type TadditorElementEventMap,
  type TadditorElementEventName,
  type TadditorElementReadyDetail,
  type TadditorElementSelectionDetail,
} from './element';
export {
  type Toolbar,
  type ToolbarCommand,
  type ToolbarItem,
  type ToolbarSelectItem,
  type ToolbarSelectName,
  toolbarPresets,
} from './toolbar';
