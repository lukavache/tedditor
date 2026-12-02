# ADR-0001: Use ProseMirror as the editing engine

- **Status:** Accepted
- **Date:** 2026-11-19

## Context

Tedditor needs a production-grade editing engine for CMS and admin panels. The hard parts are
not the toolbar: they are browser contenteditable behavior, IME/composition, selection,
clipboard, undo, input rules, tables and clean HTML output.

The alternatives are:

1. Build a contenteditable engine from scratch.
2. Use ProseMirror.
3. Use Lexical.
4. Build on Tiptap.

## Decision

Use **ProseMirror** as an internal engine. Expose Tedditor's own stable command/config API and
keep ProseMirror available as an escape hatch (`editor.engine`) for advanced users.

## Why

- ProseMirror's schema guarantees clean, valid output instead of browser-generated markup.
- It has mature handling for IME, selection, paste, undo and input rules.
- `prosemirror-tables` provides the foundation for the table UX.
- `y-prosemirror` gives a future collaboration path.
- MIT licensed and framework-agnostic.
- Tiptap would add another abstraction and some extensions are commercial.
- A custom engine would take months before matching ProseMirror's edge-case coverage.

## Consequences

- The team must learn ProseMirror's concepts (schema, transactions, plugins, decorations).
- All features must be expressible as schema extensions, commands or custom node views.
- Arbitrary "anything goes" HTML is intentionally not editable in the WYSIWYG surface.
  Source mode and a sanitized raw-HTML block cover edge cases.
- Email-template layout is not a good fit for the core schema; it gets a separate preset.

## Revisit trigger

Revisit only if a required CMS feature cannot be implemented as a schema extension or custom
node/view after a time-boxed spike. Do not switch engines because of a single missing UI
feature; UI is Tedditor's responsibility.
