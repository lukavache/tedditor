---

"@tedditor/dom": minor
"tedditor": minor
---

Add a Browse action to the link dialog.

When the file manager exposes `browse()` or `list()`, the link dialog shows a Browse button that
opens the host modal or the built-in media browser. Choosing a file fills the URL, derives link text
from the file name, and keeps the dialog open. Clicks inside the media browser no longer count as
outside clicks that close the link popover.
