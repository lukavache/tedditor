---

"@edit2/core": minor
"@edit2/dom": minor
"edit2": minor
---

Add image floats.

Images can now float left or right so following text wraps around them. The image toolbar gains
Float L / Float R toggles, `Edit2Editor.setImageFloat()` drives the same state from host code, and
the position survives a round-trip as `data-e2-float="left|right"`. Floats are cleared when an image
is wrapped in a caption, because the two layouts conflict.
