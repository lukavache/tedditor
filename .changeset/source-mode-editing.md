---

"@edit2/dom": minor
"@edit2/source-code": minor
---

Add an Apply/Cancel topbar and safety checks to source mode.

The source editor now has a header with **Format**, **Cancel** and **Apply** actions.
`Mod-Enter` applies, `Escape` (or Cancel) discards the edits and restores the rich text document
without changing it. Escape first closes an open completion popup.

Applying unsupported markup shows a warning in the header. The check compares the sanitized result
with the raw HTML, so removed elements, attributes and script/style bodies are reported before the
content is replaced. Nothing in the source view is executed; applying still sanitizes.

HTML linting now reports `javascript:` URLs (including numeric-character-reference obfuscation),
inline event handlers, images without `alt` text and duplicate IDs, alongside tag balance. Optional
end tags are ignored.

`createSourceEditor()` gains a `checkLossy` option, and `SourceEditorOptions.onApply`/`onExit` are
documented as commit/discard actions. `SourceEditorOptions.onChange` is unchanged, so hosts that
preview source edits should refresh their output on discard through the editor's `change` event.
