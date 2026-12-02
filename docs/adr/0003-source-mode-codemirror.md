# ADR-0003: CodeMirror 6 for source mode

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

The source view should feel like an IDE: syntax highlighting, completion, linting, formatting,
search, Emmet and CSS breakpoint helpers. Monaco provides this but is large and has a complex
worker setup. It should remain available for teams that want it.

## Decision

Use **CodeMirror 6** as the default source editor, with:

- `@codemirror/lang-html` and `@codemirror/lang-css` for highlighting.
- `vscode-html-languageservice` and `vscode-css-languageservice` for completion, hover and
  diagnostics.
- `@emmetio/codemirror6-plugin` for Emmet.
- A Web Worker for document formatting.
- An optional `@tedditor/monaco` adapter behind the same interface.

## Consequences

- Source mode can be lazy-loaded and tree-shaken.
- The feature set is close to Monaco without the full weight.
- Formatting and lint rules need their own tests and size budgets.
- The source editor interface must be abstracted so Monaco can replace it.

## Phase 0 spike results

- `@tedditor/source-code` exists with `createSourceEditor()`, a `SourceEditor` interface and a
  theme driven by Tedditor CSS variables. `@tedditor/dom` loads it with `import()` only when the user
  first toggles source mode, and exposes `editor.toggleSourceMode()`.
- Entering source mode formats the HTML in a Web Worker and focuses CodeMirror. The formatter is a
  dependency-free function whose source is posted to a Blob worker, so the same code runs in the
  worker and as the synchronous fallback. `Mod-Enter` or the **Apply** button applies the source,
  `Escape` or **Cancel** discards the edits. Applying goes through `parseHtml` + the sanitizer and
  skips the transaction when the result matches the document. Escape closes an open completion
  popup first.
- The source header shows a lossy-markup warning when applying would drop elements, attributes or
  text the sanitizer removes. The check is conservative and runs on a debounce.
- Completion and hover work for HTML tags/attributes, class names used in the document, Tedditor
  `--td-*` theme tokens, custom properties and CSS inside `<style>` blocks. `@media` completion
  lists the configured breakpoints, and `Shift-Alt-b` inserts a breakpoint block. Emmet expands
  with Tab for HTML and CSS.
- `sourcePreview: true` adds a split pane with a sandboxed iframe (`sandbox=""`), so the preview
  cannot run scripts. It updates on a short debounce and can be toggled from the header.
- **The HTML language service has no diagnostics API** (neither 4.x nor 5.x). HTML linting is a
  local scanner pass: tag balance, `javascript:` URLs (including numeric-character-reference
  obfuscation), inline event handlers, unknown attributes, missing `img` alt text and duplicate IDs.
- **Bundle measurement:** initial editor chunk grew by ~1 KB gzip. The lazy source chunk is
  390 kB brotli with its dependencies and is covered by `.size-limit.json`. That is above the target
  for a fully offline editor, so trimming the VS Code data tables or making them an optional
  provider remains a possibility before 1.0.
- Still open: Monaco adapter (optional), search UI polish and deeper formatter parity.
