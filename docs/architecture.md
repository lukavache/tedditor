# Architecture

## Current state

Phase 0 walking skeleton:

- ProseMirror-based headless core
- Clean HTML parse/serialize
- DOMPurify sanitization at the input boundary
- Basic schema: paragraphs, headings, blockquote, code block, lists, marks and links
- Commands for formatting, headings, lists, quotes and history
- Vanilla DOM toolbar and editor lifecycle
- Vite playground
- Vitest and Playwright smoke tests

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

See `docs/adr/` for decision records.
