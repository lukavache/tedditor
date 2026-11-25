export {
  cssCompletions,
  cssDiagnostics,
  cssHover,
  findStyleBlocks,
  type StyleBlock,
} from './language/css';
export {
  formatHtml,
  htmlCompletions,
  htmlDiagnostics,
  htmlHover,
} from './language/html';
export { offsetAt, offsetAtPosition, rangeToOffsets } from './language/offsets';
export { createSourceEditor } from './source-editor';
export { edit2SourceTheme } from './theme';
export type { SourceEditor, SourceEditorOptions, SourceModeOptions } from './types';
