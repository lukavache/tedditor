---

"@tadditor/core": minor
"@tadditor/dom": minor
"tadditor": minor
---

Add the table editing UI and cell styling.

The toolbar's insert-table button now opens a hover-to-size grid picker. A floating table toolbar
appears while the cursor is inside a table and exposes row/column insertion and deletion, merge and
split, header row toggling, even column widths, cell alignment (horizontal and vertical), named cell
backgrounds, per-cell border emphasis (`none`/`strong`) and table deletion. Configure it with
`tableToolbar: false` or `table-toolbar="false"`.

New schema attributes: cells accept `data-td-cell-align`, `data-td-cell-valign`, `data-td-cell-bg`
and `data-td-cell-border`; tables accept `data-td-bordered`, `data-td-striped` and
`data-td-compact`. New commands: `setTableCellAlignment`, `setTableCellVerticalAlignment`,
`setTableCellBackground`, `setTableCellBorder`, `setTableStyle`, `toggleTableStyle`,
`tableDistributeColumns`, `tableToggleHeaderColumn` and `tableToggleHeaderCell`. The editor exposes
matching `setTableCellAlignment`, `setTableCellVerticalAlignment`, `setTableCellBackground`,
`setTableCellBorder`, `setTableStyle`, `toggleTableStyle` and `distributeTableColumns` methods, plus
the existing `insertTable`.

Excel, Google Sheets, Word, Google Docs, Notion and hand-written tables are covered by fixture
tests, including Sheets' HTML origin wrapper, Word's MSO markup and multi-line cells.

Wide tables scroll horizontally on narrow editors instead of squeezing every column, and the
floating toolbar becomes a single scrollable strip on small viewports. A 100 × 12 table builds,
formats and serializes in a few hundred milliseconds in the performance smoke test.

Tables also support a plain-text `<caption>`, editable from the floating toolbar or through
`setTableCaption()` / `getTableCaption()` / `openTableCaptionDialog()`.

Right-clicking inside a table opens a compact actions menu with the structural commands and caption
editing. Disable it with `tableContextMenu: false` or `table-context-menu="false"`.

The insert-table picker can also import CSV (plus semicolon- and tab-separated text) as a table.
`parseCsv()` and `insertTableFromCsv()` are exported from `@tadditor/core`; the editor has a matching
`insertTableFromCsv()` method. Quoted fields, escaped quotes and embedded newlines are supported.
