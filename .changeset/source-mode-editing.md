---

"@tedditor/dom": minor
"@tedditor/source-code": minor
---

Add an Apply/Cancel topbar and safety checks to source mode.

The source editor now has a header with **Format**, **Cancel** and **Apply** actions.
`Mod-Enter` applies, `Escape` (or Cancel) discards the edits and restores the rich text document
without changing it. Escape first closes an open completion popup.

Applying unsupported markup shows a warning in the header. The check compares the sanitized result
with the raw HTML, so removed elements, attributes and script/style bodies are reported before the
content is replaced. Nothing in the source view is executed; applying still sanitizes.

HTML linting now reports `javascript:` URLs (including numeric-character-reference obfuscation),
inline event handlers, unknown attributes, images without `alt` text and duplicate IDs, alongside
tag balance. Optional end tags are ignored.

The source editor also gains:

- Emmet expansion with Tab, backed by `@emmetio/codemirror6-plugin`.
- Class-name completion from the current document, Tedditor `--td-*` theme-token completion and hover,
  and custom-property completion.
- `@media` completion for the configured breakpoints plus a **Breakpoint** button / `Shift-Alt-b`
  that inserts a block.
- Worker-backed formatting through `formatHtmlAsync()` with a synchronous fallback. Formatting never
  blocks typing in browsers.
- `sourcePreview: true` / `source-preview` for a split, sandboxed live preview that cannot execute
  scripts.
- A `@tedditor/source-code` size-limit entry for the lazy chunk.

`createSourceEditor()` gains a `checkLossy` option, and `SourceEditorOptions.onApply`/`onExit` are
documented as commit/discard actions. `SourceEditorOptions.onChange` is unchanged, so hosts that
preview source edits should refresh their output on discard through the editor's `change` event.
