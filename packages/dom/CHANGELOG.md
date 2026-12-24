# @tedditor/dom

## 0.1.0-beta.3

### Patch Changes

- 14b1516: Align custom color pickers with toolbar dropdowns, add whole-table corner resizing, and preserve table presentation in the editor. Add `renderHtml()` for displaying saved table borders, dimensions, text colors, and highlights outside the editor.
- Updated dependencies [14b1516]
  - @tedditor/core@0.1.0-beta.3
  - @tedditor/i18n@0.1.0-beta.2
  - @tedditor/file-manager@0.1.0-beta.3

## 0.1.0-beta.2

### Patch Changes

- faa6356: Announce successful undo and redo actions, list and quote changes, and task checkbox updates. Use each task's text as its checkbox name.
- 654b740: Announce formatting changes to screen readers after applying toolbar styles such as bold, italic, underline, and headings.
- 226a98b: Keep left and right arrow navigation working across dropdowns in the editor toolbar while retaining native dropdown selection keys.
- Updated dependencies [faa6356]
- Updated dependencies [654b740]
  - @tedditor/i18n@0.1.0-beta.1
  - @tedditor/core@0.1.0-beta.2
  - @tedditor/file-manager@0.1.0-beta.2

## 0.1.0-beta.1

### Patch Changes

- 2f8f6de: Make the main editor toolbar easier to scan with distinct icons for lists, links, images, tables, and other common commands. Preserve translated tooltips and accessible command names.
- @tedditor/core@0.1.0-beta.1
  - @tedditor/file-manager@0.1.0-beta.1

## 0.1.0-beta.0

### Minor Changes

- 8066f34: Add custom hex colors for text color and highlight.

  `setColor()` and `setHighlight()` now accept a palette token or a 3, 4, 6 or 8 digit hex color in
  addition to `null`. Parsing normalizes hex values to lowercase and rejects unsupported formats.
  Custom colors are stored as `data-td-color` / `data-td-highlight` and rendered by a scoped stylesheet
  rule emitted only for values in use, so no inline styles appear in the stored HTML.

  The toolbar color and highlight selects now sit next to a native color picker for custom values. The
  select shows the current custom value, and the editor keeps the picker in sync with palette choices.
- a47603e: Improve the image editing and upload experience.
  - Normalize bare image URLs (`example.com/cat.png` becomes `https://example.com/cat.png`) when
    inserting, updating or parsing images. Relative, `data:` and `blob:` sources are preserved and
    unsafe schemes are still rejected.
  - Expand the image dialog with a live URL preview, alt text, title, caption, alignment, text
    wrapping and width controls. Floats stay disabled while a caption is present.
  - Show an upload overlay with progress and a Cancel action inside the image node view, and hide
    resize handles, the size badge and the alt warning while an upload is running.
  - Surface a load-failure state on images that cannot be fetched.
  - Group an upload's preview and final image into one undo/redo step, so a single undo removes the
    uploaded image instead of leaving the temporary preview behind.

  The `@tedditor/dom` and `tedditor` bundle-size budgets grow by 2 kB to cover the image UX additions.
- 23519e7: Add Phase 1 formatting, link and form features.

  Marks: superscript and subscript nodes, a named text-color palette and a named highlight palette,
  all serialized as semantic tags or `data-td-color`/`data-td-highlight` attributes with theme-aware
  stylesheet tokens.

  Blocks: horizontal alignment (`left`, `center`, `right`, `justify`) serialized as `data-td-align`,
  and task lists with checked state stored as `data-td-checked`. Task items render a native checkbox
  node view and participate in list keyboard handling.

  Commands and API: `setAlignment`/`getAlignment`, `setTextColor`/`getTextColor`,
  `setHighlight`/`getHighlight`, `setLink`/`removeLink`/`getLink`, `toggleTaskList` and
  `clearFormatting`. The editor exposes matching `setColor`, `getColor`, `setHighlight`,
  `getHighlight`, `setLink`, `removeLink`, `getLink`, `toggleTaskList`, `clearFormatting`,
  `openLinkDialog`, `can`, `isActive` and `chain` methods, typed `on`/`off` events, plugin commands
  through `runCommand`, and `run()` refuses edits in read-only mode.

  Phase 1 also adds fail-fast config validation (themes, presets, toolbar tokens, callbacks, plugins),
  a plugin registry for ProseMirror plugins, named commands and toolbar items, a typed event emitter
  (`ready`, `change`, `selection`, `focus`, `blur`, `error`) alongside the `on*` callbacks, and
  transaction-batched command chains that are discarded when any command fails.

  Toolbar: link, superscript, subscript, task list and clear-formatting buttons, plus alignment,
  text-color and highlight selects. Selects can be configured with the `align`, `color` and `highlight`
  tokens in a toolbar array or comma-separated `toolbar` attribute.

  Links: a non-modal dialog with URL validation, optional text/title fields, new-tab handling with
  `rel="noopener noreferrer"`, inline error messages, Escape/outside-click closing and a remove action.
  URLs and email addresses typed before a space are autolinked, and Shift+paste inserts plain text.

  Chrome: a selection bubble menu for bold, italic, underline and links, a toolbar with one roving tab
  stop and arrow/Home/End navigation, and a responsive toolbar that wraps at medium widths and collapses
  trailing controls into a More menu below 560px. Both the bubble menu and source mode can be disabled
  with the `bubbleMenu` and `sourceMode` config options or the matching element attributes.

  Paste: Word and Google Docs inline `font-weight`, `font-style` and `text-decoration` styles now map
  to strong, em, underline and strikethrough marks, numeric weights such as `700` are recognised, and
  the Google Docs `font-weight: normal` wrapper no longer boldens whole pasted documents. A fixture
  suite covers Word, Google Docs, unsafe HTML, tables, lists and Tedditor attributes.

  Forms and events: `<tedditor-editor>` gains `required` constraint validation through `ElementInternals`
  and re-emits `tedditor:selection`, `tedditor:focus` and `tedditor:blur`. `createEditor()` gains `onSelection`,
  `onFocus` and `onBlur` callbacks.

  Sanitizer: the allowlist now covers `span`, `sup`, `sub`, `data-td-align`, `data-td-color`,
  `data-td-highlight`, `data-td-task-list` and `data-td-checked`.
- 22217dc: Add figure captions for images.

  Images can now be wrapped in `<figure>` with an editable `<figcaption>`. The image toolbar gains a
  Caption toggle, and `TedditorEditor` exposes `setImageCaption()`, `toggleImageCaption()` and
  `getImageCaption()`. Captions stay in the document as real block content, so authors edit them
  inline; removing a caption keeps its text as a paragraph after the image.

  The schema gains `figure` (block content) and `figcaption` nodes. `parseHtml()` normalizes loose
  `<img>` children of a `<figure>` into a paragraph, and the editor applies the same normalization to
  pasted HTML, so figures copied from other editors round-trip. `figure` and `figcaption` are allowed
  by the sanitizer.
- 641b23c: Add image alignment, alt-text editing and a selection toolbar.

  Images gain an `alignment` attribute (`left`, `center`, `right`) serialized as `data-td-align` on the
  `<img>`, with matching `setImageAlignment()`, `setImageAlt()`, `removeImage()` and
  `replaceImageFile()` APIs. Replacing a file keeps the previous width, alignment, alt text and title.

  Selecting an image now shows a floating toolbar with alignment buttons, alt/title editing, link
  editing, replace and delete. Images without alt text show an "Add alt text" affordance on hover or
  selection, and selecting an image hides the text bubble menu so the two toolbars do not overlap.
  The toolbar can be disabled with `imageToolbar: false` or `image-toolbar="false"`.
- 7b6bd77: Add image floats.

  Images can now float left or right so following text wraps around them. The image toolbar gains
  Float L / Float R toggles, `TedditorEditor.setImageFloat()` drives the same state from host code, and
  the position survives a round-trip as `data-td-float="left|right"`. Floats are cleared when an image
  is wrapped in a caption, because the two layouts conflict.
- 72739dc: Add keyboard image resizing.

  With an image selected, Alt+ArrowLeft / Alt+ArrowRight resizes it by 10 px and Shift reduces the step
  to 1 px. The aspect ratio is preserved, the result is stored as width/height like pointer resizing,
  and the image stays selected for repeated presses. `TedditorEditor.resizeImageBy(delta)` exposes the
  same operation to host UI.
- 40a738b: Add a Browse action to the link dialog.

  When the file manager exposes `browse()` or `list()`, the link dialog shows a Browse button that
  opens the host modal or the built-in media browser. Choosing a file fills the URL, derives link text
  from the file name, and keeps the dialog open. Clicks inside the media browser no longer count as
  outside clicks that close the link popover.
- fc93459: Add a built-in media browser and wire adapter browsing into the image flow.

  `createBrowseModal()` renders an accessible, themeable browser backed by `list()` and `upload()`:
  search with debounce, thumbnail grid, uploads with progress, drag-and-drop, cursor pagination,
  single or multiple selection, keyboard focus trapping and an empty/error state with retry. It ships
  with `@tedditor/file-manager/style.css`, which is also appended to the editor stylesheet.

  `list()` may now resolve with `FileItem[]` or `{ items, nextCursor }`; the new `FileListResult`
  type documents both shapes.

  `TedditorEditor` gains `browseFiles()` and `canBrowseFiles()`, and `insertImageItem()` for files
  returned by a browser. `pickImage()` and `replaceImage()` prefer the adapter's `browse()` method,
  then the built-in browser when `list()` exists, and fall back to the native file picker. Browsing
  emits `tedditor:file-browse` with `{ kind, accept, multiple }`.
- 5837da5: Add responsive images and native lazy loading.

  Image nodes now carry optional `srcset`, `sizes` and `loading` attributes that round-trip through
  HTML. `FileItem` gained `srcset`/`sizes`, so a media library can return responsive candidates and the
  editor copies them onto the inserted image.

  Images inserted through the toolbar, drag/drop, paste or `insertImage()` default to
  `loading="lazy"`. Configure the policy with `imageLoading: "lazy" | "eager" | false` or the
  `image-loading` element attribute. Unknown `loading` values are dropped on parse.
- 40a738b: Add upload cancellation and retry.

  `insertImageFile()` and `replaceImageFile()` now pass an `AbortSignal` to the adapter and track
  in-flight uploads by `uploadId`. `cancelUpload(uploadId)` aborts one upload, removes its preview
  or restores the previous image, and emits `tedditor:upload-cancel` instead of an error.
  `retryUpload(uploadId)` retries a failed upload (or replacement) and `getActiveUploads()` lists
  uploads that are still running. Aborting on `destroy()` prevents callbacks from touching a disposed
  view.
- 28ce3bb: Add logical box margin and padding for paragraphs and headings. Values use `px`, `rem`, `em`, `%` or
  zero, serialize as `data-td-margin` / `data-td-padding`, and are validated by new
  `normalizeBoxSpacing` / `formatBoxSpacing` helpers. The toolbar gains a box-model spacing popover
  with linked sides, presets and reset, and each editor emits a scoped style element containing only
  the spacing values in use. A `cspNonce` config option (or `csp-nonce` attribute) marks that
  stylesheet for strict CSP setups.

  Add responsive breakpoint overrides (`data-td-margin-md`, `data-td-padding-lg`, …) driven by
  container queries with a viewport-media-query fallback, configurable with the `breakpoints` option
  (or JSON `breakpoints` attribute). Blocks also accept `data-td-width="full|narrow|wide|<length>"`,
  exposed as `setBlockWidth()` / `getBlockWidth()` and rendered as a capped, centered max-width.
- 8631f50: Add the table editing UI and cell styling.

  The toolbar's insert-table button now opens a hover-to-size grid picker. A floating table toolbar
  appears while the cursor is inside a table and exposes row/column insertion and deletion, merge and
  split, header row toggling, even column widths, cell alignment (horizontal and vertical), named cell
  backgrounds, per-cell border emphasis (`none`/`strong`) and table deletion. Configure it with
  `tableToolbar: false` or `table-toolbar="false"`.

  New schema attributes: cells accept `data-td-cell-align`, `data-td-cell-valign`, `data-td-cell-bg`
  and `data-td-cell-border`; tables accept `data-td-bordered`, `data-td-striped` and
  `data-td-compact`. New commands: `setTableCellAlignment`, `setTableCellVerticalAlignment`,
  `setTableCellBackground`, `setTableCellBorder`, `setTableStyle`, `toggleTableStyle`,
  `tableDistributeColumns`, `tableToggleHeaderColumn` and `tableToggleHeaderCell`. The editor exposes
  matching `setTableCellAlignment`, `setTableCellVerticalAlignment`, `setTableCellBackground`,
  `setTableCellBorder`, `setTableStyle`, `toggleTableStyle` and `distributeTableColumns` methods, plus
  the existing `insertTable`.

  Excel, Google Sheets, Word, Google Docs, Notion and hand-written tables are covered by fixture
  tests, including Sheets' HTML origin wrapper, Word's MSO markup and multi-line cells.

  Wide tables scroll horizontally on narrow editors instead of squeezing every column, and the
  floating toolbar becomes a single scrollable strip on small viewports. A 100 × 12 table builds,
  formats and serializes in a few hundred milliseconds in the performance smoke test.

  Tables also support a plain-text `<caption>`, editable from the floating toolbar or through
  `setTableCaption()` / `getTableCaption()` / `openTableCaptionDialog()`.

  Right-clicking inside a table opens a compact actions menu with the structural commands and caption
  editing. Disable it with `tableContextMenu: false` or `table-context-menu="false"`.

  The insert-table picker can also import CSV (plus semicolon- and tab-separated text) as a table.
  `parseCsv()` and `insertTableFromCsv()` are exported from `@tedditor/core`; the editor has a matching
  `insertTableFromCsv()` method. Quoted fields, escaped quotes and embedded newlines are supported.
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
- 1523898: Harden the beta: Word list paste normalization, a public `normalizePastedHtml()` helper, sticky
  mobile toolbar, larger touch targets, sanitizer fuzzing, cross-browser and IME coverage, performance
  benchmarks, a license/SBOM audit, migration guides, and release documentation. Inline `style`
  attributes are still removed; Word and Google Docs bold/italic remain converted to marks.
- 6a01e9a: Add an Apply/Cancel topbar and safety checks to source mode.

  The source editor now has a header with **Format**, **Cancel** and **Apply** actions.
  `Mod-Enter` applies, `Escape` (or Cancel) discards the edits and restores the rich text document
  without changing it. Escape first closes an open completion popup.

  Applying unsupported markup shows a warning in the header. The check compares the sanitized result
  with the raw HTML, so removed elements, attributes and script/style bodies are reported before the
  content is replaced. Nothing in the source view is executed; applying still sanitizes.

  HTML linting now reports `javascript:` URLs (including numeric-character-reference obfuscation),
  inline event handlers, unknown attributes, images without `alt` text and duplicate IDs, alongside
  tag balance. Optional end tags are ignored.

  The source editor also gains:
  - Emmet expansion with Tab, backed by `@emmetio/codemirror6-plugin`.
  - Class-name completion from the current document, Tedditor `--td-*` theme-token completion and hover,
    and custom-property completion.
  - `@media` completion for the configured breakpoints plus a **Breakpoint** button / `Shift-Alt-b`
    that inserts a block.
  - Worker-backed formatting through `formatHtmlAsync()` with a synchronous fallback. Formatting never
    blocks typing in browsers.
  - `sourcePreview: true` / `source-preview` for a split, sandboxed live preview that cannot execute
    scripts.
  - A `@tedditor/source-code` size-limit entry for the lazy chunk.

  `createSourceEditor()` gains a `checkLossy` option, and `SourceEditorOptions.onApply`/`onExit` are
  documented as commit/discard actions. `SourceEditorOptions.onChange` is unchanged, so hosts that
  preview source edits should refresh their output on discard through the editor's `change` event.
- 57f4213: Add tables, images with file-manager uploads, token-based block spacing, a lazy-loaded source mode,
  a form-associated custom element and a React wrapper.

  Tables: `table`, `table_row`, `table_cell` and `table_header` nodes, row/column add and delete,
  merge and split cells, header-row toggle, column resizing, Tab navigation, and formatting inside
  cells. The toolbar reveals table tools only when the cursor is inside a table.

  Spacing: a `spacing` attribute on paragraphs and headings (`none`, `xs`, `sm`, `md`, `lg`, `xl`),
  serialized as `data-td-spacing` and rendered with CSS custom properties plus a container query.
  New public API: `editor.setSpacing()`, `editor.getSpacing()` and `editor.insertTable()`.

  Source mode: new `@tedditor/source-code` package with a CodeMirror 6 editor, HTML/CSS completion and
  hover, CSS validation, HTML tag diagnostics, formatting on entry, `Mod-Enter` apply and `Escape`
  exit. `@tedditor/dom` loads it with a dynamic import and exposes `editor.toggleSourceMode()`, so the
  initial bundle grows by roughly 1 KB gzip.

  Custom element: `defineTedditorElement()` registers form-associated `<tedditor-editor>`. It reads initial
  content from the `value` attribute or its light DOM, exposes `value`, `readOnly` and `getEditor()`,
  dispatches `tedditor:change` and `tedditor:ready`, participates in native form submission/reset and
  remounts on appearance attributes without losing content.

  React: new `@tedditor/react` package with a thin `<TedditorEditor>` wrapper. Props map to element
  attributes, `onChange`/`onReady` forward element events, `value` is controllable, and a `ref`
  exposes `getEditor()` and `focus()`. The element is registered on import.

  Images: an inline `image` node with `src`, `alt`, `title`, `width` and `height`, safe image URL
  handling (including `blob:` previews and image data URLs) and `insertImage()`, `updateImage()` and
  `removeImage()` commands. New editor API: `insertImage()`, `insertImageFile()`, `pickImage()` and
  `setFileManager()`. The toolbar image button, drag-and-drop and paste share one pipeline: a local
  preview with a non-serialized `uploadId`, upload progress, then an attribute update. Without an
  adapter the image is stored as a data URL. The editing view adds a node view with hover/selection
  corner handles, diagonal resize cursors, a live size badge and aspect-ratio resizing committed as
  `width`/`height` attributes. Dragging the image body now moves it deterministically instead of
  duplicating it (Ctrl/Alt copies), and file drops land at the pointer.

  File manager: new `@tedditor/file-manager` package with the `FileManagerAdapter` contract, runtime
  validation, a reusable hidden file picker, a data-URL helper and `createUploadAdapter()` for
  multipart endpoints (headers, extra fields, response mapping, progress and `AbortSignal` support).
  Uploads emit `tedditor:upload-start`, `tedditor:upload-progress`, `tedditor:upload-success` and
  `tedditor:upload-error` on the editor root. Progress now includes `uploadId`, so concurrent uploads can
  be correlated.

  Packaging: every published package exposes separate `import` and `require` type conditions, so
  TypeScript resolves the ESM and CJS builds correctly under Node16/NodeNext resolution. Bundles are
  checked with `size-limit`, and `publint`/`attw` run in CI.
- ecc4342: Add Vue 3 and CDN builds for the framework wrappers.

  `@tedditor/react` now accepts the full `config` object and a `sourcePreview` prop. The custom element
  ignores echoed `value` changes, so controlled React/Vue updates no longer reset the caret.

  `@tedditor/vue` is a new wrapper with `v-model`, `change`/`ready` events, `config`/`fileManager` updates,
  SSR-safe registration and an exposed `getEditor()`/`focus()`/`element` handle. `tedditor` now ships an
  IIFE bundle (`dist/tedditor.global.js`) that registers `<tedditor-editor>` and exposes `window.Tedditor` for
  script-tag usage. A CDN example lives in `examples/cdn/index.html`.

### Patch Changes

- 047934b: Document the beta install tag in the published READMEs and ship upstream license notices with
  Tedditor’s standalone browser bundle. Update DOMPurify to the patched 3.5 release.
- Updated dependencies [047934b]
- Updated dependencies [8066f34]
- Updated dependencies [a47603e]
- Updated dependencies [23519e7]
- Updated dependencies [22217dc]
- Updated dependencies [641b23c]
- Updated dependencies [7b6bd77]
- Updated dependencies [fc93459]
- Updated dependencies [5837da5]
- Updated dependencies [28ce3bb]
- Updated dependencies [8631f50]
- Updated dependencies [33d5b0f]
- Updated dependencies [1523898]
- Updated dependencies [6a01e9a]
- Updated dependencies [57f4213]
  - @tedditor/core@0.1.0-beta.0
  - @tedditor/file-manager@0.1.0-beta.0
  - @tedditor/i18n@0.1.0-beta.0
  - @tedditor/source-code@0.1.0-beta.0
