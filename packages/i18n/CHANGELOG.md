# @tedditor/i18n

## 0.1.0-beta.2

### Patch Changes

- 14b1516: Align custom color pickers with toolbar dropdowns, add whole-table corner resizing, and preserve table presentation in the editor. Add `renderHtml()` for displaying saved table borders, dimensions, text colors, and highlights outside the editor.

## 0.1.0-beta.1

### Patch Changes

- faa6356: Announce successful undo and redo actions, list and quote changes, and task checkbox updates. Use each task's text as its checkbox name.
- 654b740: Announce formatting changes to screen readers after applying toolbar styles such as bold, italic, underline, and headings.

## 0.1.0-beta.0

### Minor Changes

- 33d5b0f: Add the Phase 6 extensibility surface.

  Plugins can declare typed options and defaults, run a `setup()` lifecycle hook with cleanup, add
  toolbar start/end items, custom buttons and DOM render slots, contribute to the bubble menu, image
  and table toolbars, table context menu, `/` slash menu, status bar, source-mode header and named
  dialogs, and register DOM-first custom node views. Contributions are validated for duplicate names,
  commands and dialogs. `wordCount()`, `autosave()`, `findReplace()`, `emoji()`, `mentions()` and
  `codeHighlight()` ship as reference plugins. Editors gain `setOptions()`, `getText()`, `setContent()`,
  `insertContent()`, `openDialog()`/`closeDialog()` and a `shortcuts` keymap override.

  Add `@tedditor/i18n` with English catalogs, locale registration, lazy loading, RTL inference and
  `createTranslator()`. The editor routes toolbar, status-bar, source-mode and accessibility strings
  through the configured locale, applies `dir="rtl"` when needed, and ships a high-contrast theme,
  print styles, per-instance `classNames`, reduced-motion and forced-colors rules.

  Dialog focus is trapped and restored, source-mode changes and plugin messages use a polite live
  region, toolbar names satisfy WCAG 2.5.3, and an axe Playwright suite checks the editor shell and an
  open dialog.

### Patch Changes

- 047934b: Document the beta install tag in the published READMEs and ship upstream license notices with
  Tedditor’s standalone browser bundle. Update DOMPurify to the patched 3.5 release.
