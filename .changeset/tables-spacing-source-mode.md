---

"@edit2/core": minor
"@edit2/dom": minor
"@edit2/file-manager": minor
"@edit2/source-code": minor
"@edit2/react": minor
"edit2": minor
---

Add tables, images with file-manager uploads, token-based block spacing, a lazy-loaded source mode,
a form-associated custom element and a React wrapper.

Tables: `table`, `table_row`, `table_cell` and `table_header` nodes, row/column add and delete,
merge and split cells, header-row toggle, column resizing, Tab navigation, and formatting inside
cells. The toolbar reveals table tools only when the cursor is inside a table.

Spacing: a `spacing` attribute on paragraphs and headings (`none`, `xs`, `sm`, `md`, `lg`, `xl`),
serialized as `data-e2-spacing` and rendered with CSS custom properties plus a container query.
New public API: `editor.setSpacing()`, `editor.getSpacing()` and `editor.insertTable()`.

Source mode: new `@edit2/source-code` package with a CodeMirror 6 editor, HTML/CSS completion and
hover, CSS validation, HTML tag diagnostics, formatting on entry, `Mod-Enter` apply and `Escape`
exit. `@edit2/dom` loads it with a dynamic import and exposes `editor.toggleSourceMode()`, so the
initial bundle grows by roughly 1 KB gzip.

Custom element: `defineEdit2Element()` registers form-associated `<edit2-editor>`. It reads initial
content from the `value` attribute or its light DOM, exposes `value`, `readOnly` and `getEditor()`,
dispatches `edit2:change` and `edit2:ready`, participates in native form submission/reset and
remounts on appearance attributes without losing content.

React: new `@edit2/react` package with a thin `<Edit2Editor>` wrapper. Props map to element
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

File manager: new `@edit2/file-manager` package with the `FileManagerAdapter` contract, runtime
validation, a reusable hidden file picker, a data-URL helper and `createUploadAdapter()` for
multipart endpoints (headers, extra fields, response mapping, progress and `AbortSignal` support).
Uploads emit `edit2:upload-start`, `edit2:upload-progress`, `edit2:upload-success` and
`edit2:upload-error` on the editor root. Progress now includes `uploadId`, so concurrent uploads can
be correlated.

Packaging: every published package exposes separate `import` and `require` type conditions, so
TypeScript resolves the ESM and CJS builds correctly under Node16/NodeNext resolution. Bundles are
checked with `size-limit`, and `publint`/`attw` run in CI.
