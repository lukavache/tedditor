# @tedditor/file-manager

## 0.1.0-beta.3

### Patch Changes

- Updated dependencies [14b1516]
  - @tedditor/core@0.1.0-beta.3

## 0.1.0-beta.2

### Patch Changes

- @tedditor/core@0.1.0-beta.2

## 0.1.0-beta.1

### Patch Changes

- @tedditor/core@0.1.0-beta.1

## 0.1.0-beta.0

### Minor Changes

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
- Updated dependencies [047934b]
- Updated dependencies [8066f34]
- Updated dependencies [a47603e]
- Updated dependencies [23519e7]
- Updated dependencies [22217dc]
- Updated dependencies [641b23c]
- Updated dependencies [7b6bd77]
- Updated dependencies [5837da5]
- Updated dependencies [28ce3bb]
- Updated dependencies [8631f50]
- Updated dependencies [33d5b0f]
- Updated dependencies [1523898]
- Updated dependencies [57f4213]
  - @tedditor/core@0.1.0-beta.0
