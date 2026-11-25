---

"@edit2/core": minor
"@edit2/dom": minor
"edit2": minor
---

Add tables and token-based block spacing.

Tables: `table`, `table_row`, `table_cell` and `table_header` nodes, row/column add and delete,
merge and split cells, header-row toggle, column resizing, Tab navigation, and formatting inside
cells. The toolbar reveals table tools only when the cursor is inside a table.

Spacing: a `spacing` attribute on paragraphs and headings (`none`, `xs`, `sm`, `md`, `lg`, `xl`),
serialized as `data-e2-spacing` and rendered with CSS custom properties plus a container query.
New public API: `editor.setSpacing()`, `editor.getSpacing()` and `editor.insertTable()`.
