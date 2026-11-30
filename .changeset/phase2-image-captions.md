---

"@tadditor/core": minor
"@tadditor/dom": minor
"tadditor": minor
---

Add figure captions for images.

Images can now be wrapped in `<figure>` with an editable `<figcaption>`. The image toolbar gains a
Caption toggle, and `TadditorEditor` exposes `setImageCaption()`, `toggleImageCaption()` and
`getImageCaption()`. Captions stay in the document as real block content, so authors edit them
inline; removing a caption keeps its text as a paragraph after the image.

The schema gains `figure` (block content) and `figcaption` nodes. `parseHtml()` normalizes loose
`<img>` children of a `<figure>` into a paragraph, and the editor applies the same normalization to
pasted HTML, so figures copied from other editors round-trip. `figure` and `figcaption` are allowed
by the sanitizer.
