---

"@tadditor/core": minor
"@tadditor/dom": minor
"@tadditor/file-manager": minor
"@tadditor/source-code": minor
"@tadditor/react": minor
"tadditor": minor
---

Add tables, images with file-manager uploads, token-based block spacing, a lazy-loaded source mode,
a form-associated custom element and a React wrapper.

Tables: `table`, `table_row`, `table_cell` and `table_header` nodes, row/column add and delete,
merge and split cells, header-row toggle, column resizing, Tab navigation, and formatting inside
cells. The toolbar reveals table tools only when the cursor is inside a table.

Spacing: a `spacing` attribute on paragraphs and headings (`none`, `xs`, `sm`, `md`, `lg`, `xl`),
serialized as `data-td-spacing` and rendered with CSS custom properties plus a container query.
New public API: `editor.setSpacing()`, `editor.getSpacing()` and `editor.insertTable()`.

Source mode: new `@tadditor/source-code` package with a CodeMirror 6 editor, HTML/CSS completion and
hover, CSS validation, HTML tag diagnostics, formatting on entry, `Mod-Enter` apply and `Escape`
exit. `@tadditor/dom` loads it with a dynamic import and exposes `editor.toggleSourceMode()`, so the
initial bundle grows by roughly 1 KB gzip.

Custom element: `defineTadditorElement()` registers form-associated `<tadditor-editor>`. It reads initial
content from the `value` attribute or its light DOM, exposes `value`, `readOnly` and `getEditor()`,
dispatches `tadditor:change` and `tadditor:ready`, participates in native form submission/reset and
remounts on appearance attributes without losing content.

React: new `@tadditor/react` package with a thin `<TadditorEditor>` wrapper. Props map to element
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

File manager: new `@tadditor/file-manager` package with the `FileManagerAdapter` contract, runtime
validation, a reusable hidden file picker, a data-URL helper and `createUploadAdapter()` for
multipart endpoints (headers, extra fields, response mapping, progress and `AbortSignal` support).
Uploads emit `tadditor:upload-start`, `tadditor:upload-progress`, `tadditor:upload-success` and
`tadditor:upload-error` on the editor root. Progress now includes `uploadId`, so concurrent uploads can
be correlated.

Packaging: every published package exposes separate `import` and `require` type conditions, so
TypeScript resolves the ESM and CJS builds correctly under Node16/NodeNext resolution. Bundles are
checked with `size-limit`, and `publint`/`attw` run in CI.
