# @tedditor/source-code

## 0.1.0-beta.0

### Minor Changes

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

### Patch Changes

- 047934b: Document the beta install tag in the published READMEs and ship upstream license notices with
  Tedditor’s standalone browser bundle. Update DOMPurify to the patched 3.5 release.
