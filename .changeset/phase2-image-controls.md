---

"@tadditor/core": minor
"@tadditor/dom": minor
"tadditor": minor
---

Add image alignment, alt-text editing and a selection toolbar.

Images gain an `alignment` attribute (`left`, `center`, `right`) serialized as `data-td-align` on the
`<img>`, with matching `setImageAlignment()`, `setImageAlt()`, `removeImage()` and
`replaceImageFile()` APIs. Replacing a file keeps the previous width, alignment, alt text and title.

Selecting an image now shows a floating toolbar with alignment buttons, alt/title editing, link
editing, replace and delete. Images without alt text show an "Add alt text" affordance on hover or
selection, and selecting an image hides the text bubble menu so the two toolbars do not overlap.
The toolbar can be disabled with `imageToolbar: false` or `image-toolbar="false"`.
