# Architecture

## Current state

Phase 0 walking skeleton with the tables and spacing spike merged:

- ProseMirror-based headless core
- Clean HTML parse/serialize
- DOMPurify sanitization at the input boundary
- Schema: paragraphs, headings, blockquote, code block, lists, marks, links, tables
- Commands for formatting, headings, lists, quotes, history, tables and block spacing
- Token-based block spacing serialized as `data-e2-spacing` (ADR-0006)
- Vanilla DOM toolbar and editor lifecycle, with contextual table tools
- Vite playground
- Vitest and Playwright tests

## Layers

```text
Host app (React / Vue / Angular / vanilla / CDN)
        │
        ├── framework wrappers
        │
        └── @edit2/dom  (toolbar, dialogs, lifecycle)
                    │
              @edit2/core
        (schema, commands, plugins, serialize)
                    │
              ProseMirror
```

## Data flow

```text
config ──► createEditor ──► EditorState ──► EditorView
                                      │
toolbar click ──► command ──► transaction ──► new state
                                      │
                              serializeHtml ──► change event
```

## Boundaries

- `@edit2/core` is DOM-dependent for parsing and serialization today. SSR support will provide a
  server-safe serialize/sanitize path in a later phase.
- `@edit2/dom` owns the editor view and UI. Framework wrappers must stay thin.
- Feature packages register schema nodes, commands, toolbar items and UI slots through the
  plugin API.
- The public HTML contract is semantic and sanitized; no vendor classes in content.
- Table structure comes from `prosemirror-tables`; cells contain block nodes so block spacing and
  future blocks work inside tables.
- Block spacing is an attribute plus CSS custom properties. The generated-stylesheet model in
  ADR-0004 remains the plan for arbitrary values and per-breakpoint overrides.

See `docs/adr/` for decision records.
