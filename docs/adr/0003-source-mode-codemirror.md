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
- `@emmetio/codemirror-plugin` for Emmet.
- A Web Worker for document formatting.
- An optional `@edit2/monaco` adapter behind the same interface.

## Consequences

- Source mode can be lazy-loaded and tree-shaken.
- The feature set is close to Monaco without the full weight.
- Formatting and lint rules need their own tests and size budgets.
- The source editor interface must be abstracted so Monaco can replace it.
