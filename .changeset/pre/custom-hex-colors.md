---

"@tedditor/core": minor
"@tedditor/dom": minor
"tedditor": minor
---

Add custom hex colors for text color and highlight.

`setColor()` and `setHighlight()` now accept a palette token or a 3, 4, 6 or 8 digit hex color in
addition to `null`. Parsing normalizes hex values to lowercase and rejects unsupported formats.
Custom colors are stored as `data-td-color` / `data-td-highlight` and rendered by a scoped stylesheet
rule emitted only for values in use, so no inline styles appear in the stored HTML.

The toolbar color and highlight selects now sit next to a native color picker for custom values. The
select shows the current custom value, and the editor keeps the picker in sync with palette choices.
