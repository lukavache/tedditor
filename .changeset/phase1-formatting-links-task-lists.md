---

"@tadditor/core": minor
"@tadditor/dom": minor
"tadditor": minor
---

Add Phase 1 formatting, link and form features.

Marks: superscript and subscript nodes, a named text-color palette and a named highlight palette,
all serialized as semantic tags or `data-td-color`/`data-td-highlight` attributes with theme-aware
stylesheet tokens.

Blocks: horizontal alignment (`left`, `center`, `right`, `justify`) serialized as `data-td-align`,
and task lists with checked state stored as `data-td-checked`. Task items render a native checkbox
node view and participate in list keyboard handling.

Commands and API: `setAlignment`/`getAlignment`, `setTextColor`/`getTextColor`,
`setHighlight`/`getHighlight`, `setLink`/`removeLink`/`getLink`, `toggleTaskList` and
`clearFormatting`. The editor exposes matching `setColor`, `getColor`, `setHighlight`,
`getHighlight`, `setLink`, `removeLink`, `getLink`, `toggleTaskList`, `clearFormatting`,
`openLinkDialog`, `can`, `isActive` and `chain` methods, typed `on`/`off` events, plugin commands
through `runCommand`, and `run()` refuses edits in read-only mode.

Phase 1 also adds fail-fast config validation (themes, presets, toolbar tokens, callbacks, plugins),
a plugin registry for ProseMirror plugins, named commands and toolbar items, a typed event emitter
(`ready`, `change`, `selection`, `focus`, `blur`, `error`) alongside the `on*` callbacks, and
transaction-batched command chains that are discarded when any command fails.

Toolbar: link, superscript, subscript, task list and clear-formatting buttons, plus alignment,
text-color and highlight selects. Selects can be configured with the `align`, `color` and `highlight`
tokens in a toolbar array or comma-separated `toolbar` attribute.

Links: a non-modal dialog with URL validation, optional text/title fields, new-tab handling with
`rel="noopener noreferrer"`, inline error messages, Escape/outside-click closing and a remove action.
URLs and email addresses typed before a space are autolinked, and Shift+paste inserts plain text.

Chrome: a selection bubble menu for bold, italic, underline and links, a toolbar with one roving tab
stop and arrow/Home/End navigation, and a responsive toolbar that wraps at medium widths and collapses
trailing controls into a More menu below 560px. Both the bubble menu and source mode can be disabled
with the `bubbleMenu` and `sourceMode` config options or the matching element attributes.

Paste: Word and Google Docs inline `font-weight`, `font-style` and `text-decoration` styles now map
to strong, em, underline and strikethrough marks, numeric weights such as `700` are recognised, and
the Google Docs `font-weight: normal` wrapper no longer boldens whole pasted documents. A fixture
suite covers Word, Google Docs, unsafe HTML, tables, lists and Tadditor attributes.

Forms and events: `<tadditor-editor>` gains `required` constraint validation through `ElementInternals`
and re-emits `tadditor:selection`, `tadditor:focus` and `tadditor:blur`. `createEditor()` gains `onSelection`,
`onFocus` and `onBlur` callbacks.

Sanitizer: the allowlist now covers `span`, `sup`, `sub`, `data-td-align`, `data-td-color`,
`data-td-highlight`, `data-td-task-list` and `data-td-checked`.
