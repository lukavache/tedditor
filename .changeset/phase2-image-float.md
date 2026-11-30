---

"@tadditor/core": minor
"@tadditor/dom": minor
"tadditor": minor
---

Add image floats.

Images can now float left or right so following text wraps around them. The image toolbar gains
Float L / Float R toggles, `TadditorEditor.setImageFloat()` drives the same state from host code, and
the position survives a round-trip as `data-td-float="left|right"`. Floats are cleared when an image
is wrapped in a caption, because the two layouts conflict.
