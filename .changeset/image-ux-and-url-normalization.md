---

"@tadditor/core": minor
"@tadditor/dom": minor
"tadditor": minor
---

Improve the image editing and upload experience.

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

The `@tadditor/dom` and `tadditor` bundle-size budgets grow by 2 kB to cover the image UX additions.
