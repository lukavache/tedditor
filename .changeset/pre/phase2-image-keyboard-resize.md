---

"@tedditor/dom": minor
"tedditor": minor
---

Add keyboard image resizing.

With an image selected, Alt+ArrowLeft / Alt+ArrowRight resizes it by 10 px and Shift reduces the step
to 1 px. The aspect ratio is preserved, the result is stored as width/height like pointer resizing,
and the image stays selected for repeated presses. `TedditorEditor.resizeImageBy(delta)` exposes the
same operation to host UI.
