---

"@edit2/core": minor
"@edit2/dom": minor
"@edit2/source-code": minor
"@edit2/react": minor
"edit2": minor
---

Add tables, token-based block spacing, a lazy-loaded source mode, a form-associated custom element
and a React wrapper.

Tables: `table`, `table_row`, `table_cell` and `table_header` nodes, row/column add and delete,
merge and split cells, header-row toggle, column resizing, Tab navigation, and formatting inside
cells. The toolbar reveals table tools only when the cursor is inside a table.

Spacing: a `spacing` attribute on paragraphs and headings (`none`, `xs`, `sm`, `md`, `lg`, `xl`),
serialized as `data-e2-spacing` and rendered with CSS custom properties plus a container query.
New public API: `editor.setSpacing()`, `editor.getSpacing()` and `editor.insertTable()`.

Source mode: new `@edit2/source-code` package with a CodeMirror 6 editor, HTML/CSS completion and
hover, CSS validation, HTML tag diagnostics, formatting on entry, `Mod-Enter` apply and `Escape`
exit. `@edit2/dom` loads it with a dynamic import and exposes `editor.toggleSourceMode()`, so the
initial bundle grows by roughly 1 KB gzip.

Custom element: `defineEdit2Element()` registers form-associated `<edit2-editor>`. It reads initial
content from the `value` attribute or its light DOM, exposes `value`, `readOnly` and `getEditor()`,
dispatches `edit2:change` and `edit2:ready`, participates in native form submission/reset and
remounts on appearance attributes without losing content.

React: new `@edit2/react` package with a thin `<Edit2Editor>` wrapper. Props map to element
attributes, `onChange`/`onReady` forward element events, `value` is controllable, and a `ref`
exposes `getEditor()` and `focus()`. The element is registered on import.
