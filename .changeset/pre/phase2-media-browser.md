---

"@tedditor/file-manager": minor
"@tedditor/dom": minor
"tedditor": minor
---

Add a built-in media browser and wire adapter browsing into the image flow.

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
